import { bytesEqual } from "../bytes.ts";
import { encodeKissFrame, KissDecoder, type KissFrame } from "../kiss.ts";
import { md5 } from "../md5.ts";
import type {
  SerialApi,
  SerialPortInfoLike,
  SerialPortLike,
} from "../serial/index.ts";

/*
 * A simulated Heltec V4 running the URNS firmware, behind a simulated Web
 * Serial port. Unit tests and the Playwright e2e build (VITE_DEVICE_MOCK)
 * drive the real flashing code against it. It answers the KISS commands the
 * site sends the way RNode_Firmware.ino does, restarts on CMD_RESET and on
 * storing a firmware hash, and drops off USB while it restarts, like the
 * ESP32-S3's own USB.
 */

export interface FakeBoardScenario {
  /** false: the browser has no Web Serial at all. */
  webSerial?: boolean;
  /** The device-info block (product, model, checksum, lock) is valid. */
  provisioned?: boolean;
  /** The lock byte is set but the block is invalid: only an erase helps. */
  damagedDeviceInfo?: boolean;
  /** The stored firmware hash matches the running firmware. */
  firmwareHashStored?: boolean;
  /** Ratspeak holds the board over Bluetooth: USB commands are ignored. */
  bluetoothHostConnected?: boolean;
  /** What the ROM bootloader reports. */
  chip?: string;
  /** The ROM bootloader never answers (BOOT/RST needed). */
  bootloaderUnreachable?: boolean;
  /** The cable goes at this fraction of the writing. */
  disconnectWhileWritingAt?: number;
  /** The port picker is closed without choosing. */
  cancelPortPicker?: boolean;
  /** The first this many ROM_READ replies are cut short (a garbled frame). */
  shortRomReads?: number;
  /** The browser refuses to show the port picker with this DOMException name (e.g. SecurityError). */
  portPickerError?: string;
  /** The board comes back on USB as a new port object after a restart. */
  reenumerate?: boolean;
  /** RADIO_STATE never reports the radio on. */
  radioFails?: boolean;
  /** Milliseconds from restart to answering DETECT. */
  bootMs?: number;
  /**
   * Milliseconds until the board is back on USB after a restart; by default
   * half the boot time. Longer than the site waits: it asks for the port.
   */
  usbReturnMs?: number;
}

const CMD = {
  FREQUENCY: 0x01,
  BANDWIDTH: 0x02,
  TXPOWER: 0x03,
  SF: 0x04,
  CR: 0x05,
  RADIO_STATE: 0x06,
  DETECT: 0x08,
  ROM_READ: 0x51,
  ROM_WRITE: 0x52,
  CONF_SAVE: 0x53,
  RESET: 0x55,
  FW_HASH: 0x58,
  HASHES: 0x60,
  ERROR: 0x90,
} as const;

const EEPROM_RESERVED = 200;
const ADDR_CHKSUM = 0x0b;
const ADDR_INFO_LOCK = 0x9b;
const INFO_LOCK_BYTE = 0x73;
const ERROR_EEPROM_LOCKED = 0x03;
export const FAKE_OLD_FIRMWARE_HASH = new Uint8Array(32).fill(0x11);
const FAKE_VID = 0x303a;
const FAKE_PID = 0x1001;

const lostError = () =>
  new DOMException("The device has been lost.", "NetworkError");

export class FakeSerialPort implements SerialPortLike {
  readable: ReadableStream<Uint8Array> | null = null;
  writable: WritableStream<Uint8Array> | null = null;
  lost = false;
  private controller: ReadableStreamDefaultController<Uint8Array> | null = null;

  private readonly board: FakeBoard;

  constructor(board: FakeBoard) {
    this.board = board;
  }

  getInfo(): SerialPortInfoLike {
    return { usbVendorId: FAKE_VID, usbProductId: FAKE_PID };
  }

  get isOpen() {
    return this.readable !== null;
  }

  open(): Promise<void> {
    if (this.lost || this.board.port !== this) {
      return Promise.reject(
        new DOMException("Failed to open serial port.", "NetworkError"),
      );
    }
    if (this.isOpen) {
      return Promise.reject(
        new DOMException("The port is already open.", "InvalidStateError"),
      );
    }
    this.readable = new ReadableStream<Uint8Array>({
      start: (controller) => {
        this.controller = controller;
      },
    });
    this.writable = new WritableStream<Uint8Array>({
      write: (chunk) => {
        if (this.lost) throw lostError();
        this.board.receive(chunk);
      },
    });
    return Promise.resolve();
  }

  close(): Promise<void> {
    if (this.lost) return Promise.resolve();
    try {
      this.controller?.close();
    } catch {
      // Already closed by a cancelled reader.
    }
    this.readable = null;
    this.writable = null;
    this.controller = null;
    return Promise.resolve();
  }

  /** Bytes from the board to the host. */
  emit(data: Uint8Array) {
    if (!this.controller || this.lost) return;
    try {
      this.controller.enqueue(data);
    } catch {
      // The reader went away.
    }
  }

  /** USB disconnect: readers fail, the object is useless from now on. */
  lose() {
    this.lost = true;
    try {
      this.controller?.error(lostError());
    } catch {
      // Not open.
    }
    this.readable = null;
    this.writable = null;
    this.controller = null;
  }
}

export interface FakeRadio {
  frequency?: number;
  bandwidth?: number;
  txPower?: number;
  spreadingFactor?: number;
  codingRate?: number;
}

export class FakeBoard {
  readonly scenario: FakeBoardScenario;
  port: FakeSerialPort;
  readonly ports: FakeSerialPort[] = [];
  /** EEPROM info area, 0x00-0xC7 (EEPROM_RESERVED bytes). */
  eeprom = new Uint8Array(EEPROM_RESERVED).fill(0xff);
  runningHash = FAKE_OLD_FIRMWARE_HASH;
  targetHash = new Uint8Array(32);
  radio: FakeRadio = {};
  savedRadio: FakeRadio | null = null;
  /** How many times erase-flash ran. */
  erasedCount = 0;
  private shortRomReadsLeft: number;
  bootCount = 0;
  /** Every KISS frame the host sent, for assertions. */
  readonly received: KissFrame[] = [];
  private booted = true;
  private readonly decoder = new KissDecoder();

  constructor(scenario: FakeBoardScenario = {}) {
    this.scenario = {
      provisioned: true,
      firmwareHashStored: true,
      chip: "ESP32-S3",
      reenumerate: true,
      bootMs: 300,
      ...scenario,
    };
    this.shortRomReadsLeft = this.scenario.shortRomReads ?? 0;
    if (this.scenario.provisioned) this.provision();
    if (this.scenario.damagedDeviceInfo) {
      this.eeprom[ADDR_INFO_LOCK] = INFO_LOCK_BYTE;
    }
    if (this.scenario.firmwareHashStored) this.targetHash = this.runningHash;
    this.port = this.newPort();
  }

  /** The board shows up on USB again now (as if re-plugged). */
  plugBackIn(): FakeSerialPort {
    clearTimeout(this.usbReturnTimer);
    return this.port.lost ? this.newPort() : this.port;
  }

  private usbReturnTimer: ReturnType<typeof setTimeout> | undefined;

  private newPort() {
    const port = new FakeSerialPort(this);
    this.ports.push(port);
    this.port = port;
    return port;
  }

  /** A valid device-info block, as `rnodeconf -r --product c3 --model c8`. */
  private provision() {
    const info = new Uint8Array([0xc3, 0xc8, 0x01, 0, 0, 0, 1, 0x65, 0, 0, 0]);
    this.eeprom.set(info, 0);
    this.eeprom.set(md5(info), ADDR_CHKSUM);
    this.eeprom[ADDR_INFO_LOCK] = INFO_LOCK_BYTE;
  }

  get locked() {
    return this.eeprom[ADDR_INFO_LOCK] === INFO_LOCK_BYTE;
  }

  get deviceInfoValid() {
    const checksum = md5(this.eeprom.subarray(0, ADDR_CHKSUM));
    return (
      this.locked &&
      this.eeprom[0] === 0xc3 &&
      this.eeprom[1] === 0xc8 &&
      this.eeprom[2] !== 0x00 &&
      this.eeprom[2] !== 0xff &&
      bytesEqual(checksum, this.eeprom.subarray(ADDR_CHKSUM, ADDR_CHKSUM + 16))
    );
  }

  /** The firmware's boot checks: hw_ready in validate_status(). */
  get hwReady() {
    return (
      this.deviceInfoValid && bytesEqual(this.targetHash, this.runningHash)
    );
  }

  /** Restart, dropping off USB like the ESP32-S3 does. */
  restart() {
    this.bootCount += 1;
    this.booted = false;
    const bootMs = this.scenario.bootMs ?? 300;
    if (this.scenario.reenumerate) {
      this.port.lose();
      this.usbReturnTimer = setTimeout(
        () => this.newPort(),
        this.scenario.usbReturnMs ?? Math.min(150, bootMs / 2),
      );
    }
    setTimeout(() => {
      this.booted = true;
    }, bootMs);
  }

  /** esptool's erase-flash: EEPROM, stored hash and settings are gone. */
  eraseFlash() {
    this.erasedCount += 1;
    this.eeprom = new Uint8Array(EEPROM_RESERVED).fill(0xff);
    this.targetHash = new Uint8Array(32);
    this.savedRadio = null;
  }

  receive(chunk: Uint8Array) {
    for (const frame of this.decoder.feed(chunk)) {
      this.received.push(frame);
      // A Bluetooth host owns the board: USB input is ignored (README).
      if (!this.booted || this.scenario.bluetoothHostConnected) continue;
      this.handle(frame);
    }
  }

  private reply(command: number, payload: number[] | Uint8Array) {
    const port = this.port;
    setTimeout(() => port.emit(encodeKissFrame(command, payload)), 1);
  }

  private handle({ command, payload }: KissFrame) {
    const first = payload[0];
    switch (command) {
      case CMD.DETECT:
        if (first === 0x73) this.reply(CMD.DETECT, [0x46]);
        break;
      case CMD.HASHES:
        if (first === 0x01) this.reply(CMD.HASHES, [1, ...this.targetHash]);
        if (first === 0x02) this.reply(CMD.HASHES, [2, ...this.runningHash]);
        break;
      case CMD.FW_HASH:
        if (payload.length === 32) {
          const firmwareWasValid =
            !this.deviceInfoValid ||
            bytesEqual(this.targetHash, this.runningHash);
          this.targetHash = payload.slice();
          // device_save_firmware_hash(): hard_reset() when the check failed.
          if (!firmwareWasValid) this.restart();
        }
        break;
      case CMD.ROM_READ:
        if (this.shortRomReadsLeft > 0) {
          this.shortRomReadsLeft -= 1;
          this.reply(CMD.ROM_READ, this.eeprom.slice(0, 40));
        } else {
          this.reply(CMD.ROM_READ, this.eeprom);
        }
        break;
      case CMD.ROM_WRITE:
        if (payload.length === 2) {
          if (this.locked) this.reply(CMD.ERROR, [ERROR_EEPROM_LOCKED]);
          else this.eeprom[payload[0]] = payload[1];
        }
        break;
      case CMD.FREQUENCY:
        this.radio.frequency = new DataView(
          payload.buffer,
          payload.byteOffset,
        ).getUint32(0);
        break;
      case CMD.BANDWIDTH:
        this.radio.bandwidth = new DataView(
          payload.buffer,
          payload.byteOffset,
        ).getUint32(0);
        break;
      case CMD.TXPOWER:
        this.radio.txPower = first;
        break;
      case CMD.SF:
        this.radio.spreadingFactor = first;
        break;
      case CMD.CR:
        this.radio.codingRate = first;
        break;
      case CMD.RADIO_STATE: {
        const on = first === 0x01 && this.hwReady && !this.scenario.radioFails;
        this.reply(CMD.RADIO_STATE, [on ? 0x01 : 0x00]);
        break;
      }
      case CMD.CONF_SAVE:
        if (this.hwReady) this.savedRadio = { ...this.radio };
        break;
      case CMD.RESET:
        if (first === 0xf8) this.restart();
        break;
      default:
        break;
    }
  }
}

export const createFakeSerialApi = (board: FakeBoard): SerialApi => ({
  requestPort: () =>
    board.scenario.portPickerError
      ? Promise.reject(
          new DOMException(
            "The port picker was refused.",
            board.scenario.portPickerError,
          ),
        )
      : board.scenario.cancelPortPicker
        ? Promise.reject(
            new DOMException("No port selected by the user.", "NotFoundError"),
          )
        : // Picking the board after it went missing finds it again, as if
          // it had just been plugged back in.
          Promise.resolve(board.plugBackIn()),
  getPorts: () => Promise.resolve(board.ports.filter((port) => !port.lost)),
});
