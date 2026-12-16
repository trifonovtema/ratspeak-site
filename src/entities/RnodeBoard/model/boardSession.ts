import { bytesEqual } from "@/shared/lib/bytes.ts";
import {
  ESPRESSIF_USB_VENDOR_ID,
  reopenPort,
  type SerialApi,
  type SerialLink,
  type SerialPortLike,
} from "@/shared/lib/serial";
import { sleep } from "@/shared/lib/sleep.ts";

import {
  detectBoard,
  readBoardSettings,
  readRunningFirmwareHash,
  readStoredFirmwareHash,
  resetBoard,
  sendFirmwareHash,
  sendSettingFrames,
  syncBoard,
  writeForkSettings,
} from "./boardLink.ts";
import { forkFieldOfKey } from "./forkSettings.ts";
import { CMD_FORK_SETTINGS } from "./protocol.ts";
import {
  differingSettings,
  expectedBoardSettings,
  planBoardSettings,
  type BoardSettings,
  type BoardSettingsChange,
} from "./boardSettings.ts";

/**
 * Port picker filter: the Heltec V4 is on USB through the ESP32-S3 itself
 * (no USB-UART chip), so it shows Espressif's vendor ID.
 */
export const BOARD_PORT_FILTERS = [{ usbVendorId: ESPRESSIF_USB_VENDOR_ID }];

export type BoardErrorCode =
  /** The port did not come back and the user picked none. */
  | "port-lost"
  /** The port is open but the firmware never answered DETECT. */
  | "board-silent"
  /** The board runs other firmware than the one just written. */
  | "firmware-mismatch"
  /** The stored hash read back differs from the one sent. */
  | "hash-not-kept"
  /** The board refused a CMD_FORK_SETTINGS WRITE and saved none of it. */
  | "settings-refused";

export class BoardError extends Error {
  readonly code: BoardErrorCode;
  constructor(code: BoardErrorCode, message: string = code) {
    super(message);
    this.name = "BoardError";
    this.code = code;
  }
}

export interface BoardSessionOptions {
  serial: SerialApi | null;
  port: SerialPortLike;
  timeScale: number;
  /**
   * Called when the board's port does not come back on its own after a
   * restart: resolves with a port the user picked again, or null.
   */
  askForPort: () => Promise<SerialPortLike | null>;
}

/**
 * A conversation with one board over USB that survives its restarts: the
 * ESP32-S3 drops off USB when it restarts, and the port has to be found
 * again (rnode_kiss.py's open_port(), waiting for the device to return).
 */
export class BoardSession {
  private current: SerialLink | null = null;
  private port: SerialPortLike;
  private readonly options: BoardSessionOptions;

  constructor(options: BoardSessionOptions) {
    this.options = options;
    this.port = options.port;
  }

  get timeScale() {
    return this.options.timeScale;
  }

  /** The board's port now: after a restart it may be a new object. */
  get currentPort(): SerialPortLike {
    return this.port;
  }

  get link(): SerialLink {
    if (!this.current) throw new BoardError("port-lost", "not connected");
    return this.current;
  }

  private scaled(ms: number) {
    return Math.max(1, Math.round(ms * this.options.timeScale));
  }

  /** Opens the port (waiting up to 30 s for it) and waits for DETECT. */
  async connect(): Promise<SerialLink> {
    await this.close();
    let link = await reopenPort(this.options.serial, this.port, {
      timeoutMs: this.scaled(30_000),
      intervalMs: this.scaled(500),
    });
    if (!link) {
      const picked = await this.options.askForPort();
      if (!picked) throw new BoardError("port-lost");
      this.port = picked;
      link = await reopenPort(this.options.serial, picked, {
        timeoutMs: this.scaled(5_000),
        intervalMs: this.scaled(500),
      });
      if (!link) throw new BoardError("port-lost");
    }
    this.current = link;
    this.port = link.port;
    const detected = await detectBoard(link, {
      timeScale: this.options.timeScale,
    });
    if (!detected) throw new BoardError("board-silent");
    return link;
  }

  /**
   * Waits up to `ms` (scaled) for the board to drop off USB, as it does
   * when it restarts. True once the link is lost.
   */
  async waitForDrop(ms: number): Promise<boolean> {
    const link = this.link;
    if (!link.lost) await Promise.race([link.ended, sleep(this.scaled(ms))]);
    return link.lost;
  }

  /** Soft-restarts the board and connects again once it answers. */
  async restart(): Promise<SerialLink> {
    if (this.current && !this.current.lost) {
      await resetBoard(this.current);
      await sleep(this.scaled(1500));
    }
    return this.connect();
  }

  async close() {
    const link = this.current;
    this.current = null;
    await link?.close();
  }
}

export interface StoreHashResult {
  /** False when the board reported running other firmware (it stays hw=0). */
  runningMatches: boolean | null;
}

/**
 * rnode_kiss.py store_hash(), then a restart so the board boots with the
 * checks passing. With `requireRunning`, refuses to store a hash for
 * firmware the board does not run (right after flashing that means the
 * write did not take).
 */
export const storeFirmwareHash = async (
  session: BoardSession,
  digest: Uint8Array,
  { requireRunning = false }: { requireRunning?: boolean } = {},
): Promise<StoreHashResult> => {
  const options = { timeScale: session.timeScale };
  const reported = await readRunningFirmwareHash(session.link, options);
  // All zeros: the board has not hashed its image yet (it does so only when
  // it boots with valid device info), so it says nothing either way.
  const running = reported?.some((byte) => byte !== 0) ? reported : null;
  const runningMatches = running ? bytesEqual(running, digest) : null;
  if (requireRunning && runningMatches === false) {
    throw new BoardError("firmware-mismatch");
  }
  await sendFirmwareHash(session.link, digest);
  // A board whose check failed restarts by itself right after storing it.
  await sleep(Math.max(1, Math.round(2000 * session.timeScale)));
  const link = await session.restart();
  const stored = await readStoredFirmwareHash(link, options);
  if (!stored || !bytesEqual(stored, digest)) {
    throw new BoardError("hash-not-kept");
  }
  return { runningMatches };
};

export interface ApplySettingsResult {
  /** The settings read back from the board afterwards. */
  settings: BoardSettings;
  /** The settings the board did not keep; empty when all were saved. */
  notKept: Array<keyof BoardSettings>;
  /** How many times the board restarted on the way. */
  restarts: number;
}

/**
 * How long the board may take over the frames sent so far: eeprom_update()
 * commits every changed byte to flash on its own (an SSID and a password
 * are up to 66 commits) and a new WiFi mode restarts WiFi
 * (wifi_remote_init()) before the next frame is read.
 */
const SETTLE_MS = 8_000;
/** ForkSettings.h FS_ST_* in words, for the error's details. */
const FORK_WRITE_STATUS: Partial<Record<number, string>> = {
  1: "bad value",
  2: "not on this board",
  3: "not available now",
  4: "cut-off frame",
};

/** How long a board takes to drop off USB after a setting that restarts it. */
const RESTART_DROP_MS = 5_000;

/**
 * Sends what differs between `current` and `change`, then reads the
 * settings back. The settings that restart the board go last, one at a
 * time, with a reconnect after each (it drops off USB while it restarts).
 */
export const applyBoardSettings = async (
  session: BoardSession,
  current: BoardSettings,
  change: BoardSettingsChange,
): Promise<ApplySettingsResult> => {
  const options = { timeScale: session.timeScale };
  const plan = planBoardSettings(current, change);
  /**
   * The fork WRITE answers: a refusal stops here (the board saved none of
   * it) instead of showing up later as settings not kept. True when the
   * board said it restarts.
   */
  const fork = async (payload: Uint8Array) => {
    const reply = await writeForkSettings(session.link, payload, options);
    if (!reply)
      throw new BoardError("board-silent", "no reply to the settings write");
    if (!reply.saved)
      throw new BoardError(
        "settings-refused",
        `refused ${forkFieldOfKey(reply.key) ?? "an unknown setting"} (key 0x${reply.key.toString(16).padStart(2, "0")}, ${FORK_WRITE_STATUS[reply.status] ?? `status ${reply.status}`})`,
      );
    return reply.restarts;
  };
  if (plan.live.length > 0) {
    for (const [command, payload] of plan.live)
      if (command === CMD_FORK_SETTINGS) await fork(payload);
      else await sendSettingFrames(session.link, [[command, payload]], options);
    // A restart must not cut the board off in the middle of storing them.
    const settled = await syncBoard(session.link, {
      ...options,
      timeoutMs: SETTLE_MS,
    });
    if (!settled)
      throw new BoardError("board-silent", "no answer after the settings");
  }
  let restarts = 0;
  for (const frame of plan.restarting) {
    const [command, payload] = frame;
    // planBoardSettings() expected a restart; the board knows for sure.
    if (command === CMD_FORK_SETTINGS) {
      if (!(await fork(payload))) continue;
    } else await sendSettingFrames(session.link, [frame], options);
    // drot_conf_save() does not restart for a first rotation of 0 (it
    // counts a never-set rotation as 0), and the screen keeps the board's
    // default until it does: then restart it here.
    if (await session.waitForDrop(RESTART_DROP_MS)) await session.connect();
    else await session.restart();
    restarts += 1;
  }
  const settings = await readBoardSettings(session.link, {
    ...options,
    timeoutMs: SETTLE_MS,
  });
  if (!settings) throw new BoardError("board-silent", "no settings reply");
  return {
    settings,
    notKept: differingSettings(
      expectedBoardSettings(current, change),
      settings,
    ),
    restarts,
  };
};
