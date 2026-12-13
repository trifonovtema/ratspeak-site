import { KissDecoder, type KissFrame } from "../kiss.ts";
import type { SerialPortLike } from "./types.ts";

type Waiter = {
  match: (frame: KissFrame) => boolean;
  resolve: (frame: KissFrame | null) => void;
};

/**
 * An open serial port that collects the KISS frames the board sends.
 *
 * DTR and RTS stay as the port opens them: clearing them restarts an
 * ESP32-S3, which is why the fork's Python tools never touch them either
 * (rnode_kiss.py). Web Serial's open() leaves the signals alone.
 */
export class SerialLink {
  private readonly decoder = new KissDecoder();
  private frames: KissFrame[] = [];
  private waiters: Waiter[] = [];
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private readLoop: Promise<void> = Promise.resolve();
  private closed = false;
  /** The port went away (unplugged, or the board restarted its USB). */
  lost = false;

  readonly port: SerialPortLike;

  private constructor(port: SerialPortLike) {
    this.port = port;
  }

  static async open(
    port: SerialPortLike,
    baudRate = 115200,
  ): Promise<SerialLink> {
    await port.open({ baudRate });
    const link = new SerialLink(port);
    link.start();
    return link;
  }

  private start() {
    if (!this.port.readable) throw new Error("serial port is not readable");
    const reader = this.port.readable.getReader();
    this.reader = reader;
    this.readLoop = (async () => {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) this.receive(value);
        }
      } catch {
        if (!this.closed) this.lost = true;
      } finally {
        reader.releaseLock();
        this.reader = null;
        // Nothing more will arrive: wake everyone still waiting.
        for (const waiter of this.waiters) waiter.resolve(null);
        this.waiters = [];
      }
    })();
  }

  private receive(chunk: Uint8Array) {
    for (const frame of this.decoder.feed(chunk)) {
      const index = this.waiters.findIndex((w) => w.match(frame));
      if (index >= 0) {
        const [waiter] = this.waiters.splice(index, 1);
        waiter.resolve(frame);
      } else {
        this.frames.push(frame);
        // A board printing #DBG lines for hours must not grow this forever.
        if (this.frames.length > 256) this.frames.shift();
      }
    }
  }

  /** Settles when reading stops: closed by us, or the port went away (then `lost`). */
  get ended(): Promise<void> {
    return this.readLoop;
  }

  /** Forget frames received so far (pyserial's reset_input_buffer). */
  clear() {
    this.frames = [];
  }

  async write(data: Uint8Array): Promise<void> {
    if (!this.port.writable) throw new Error("serial port is not writable");
    const writer = this.port.writable.getWriter();
    try {
      await writer.write(data);
    } finally {
      writer.releaseLock();
    }
  }

  /** The first frame that matches, received earlier or within the timeout. */
  waitForFrame(
    match: (frame: KissFrame) => boolean,
    timeoutMs: number,
  ): Promise<KissFrame | null> {
    const index = this.frames.findIndex(match);
    if (index >= 0) {
      const [frame] = this.frames.splice(index, 1);
      return Promise.resolve(frame);
    }
    if (!this.reader) return Promise.resolve(null);
    return new Promise((resolve) => {
      const waiter: Waiter = {
        match,
        resolve: (frame) => {
          clearTimeout(timer);
          resolve(frame);
        },
      };
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== waiter);
        resolve(null);
      }, timeoutMs);
      this.waiters.push(waiter);
    });
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    try {
      await this.reader?.cancel();
    } catch {
      // Already gone with the device.
    }
    await this.readLoop;
    try {
      await this.port.close();
    } catch {
      // A lost port cannot be closed; nothing to release.
    }
  }
}
