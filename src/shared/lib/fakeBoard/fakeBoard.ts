import { bytesEqual, readUint32BE, uint32BE } from "../bytes.ts";
import { encodeKissFrame, KissDecoder, type KissFrame } from "../kiss.ts";
import { md5 } from "../md5.ts";
import {
  DEFAULT_FORK_SETTINGS,
  forkReadReply,
  forkWrite,
  type FakeForkSettings,
} from "./fakeForkSettings.ts";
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
  /** No firmware (a new or erased board): it never answers until flashed. */
  blank?: boolean;
  /** The version the running firmware reports (default "1.85"). */
  firmwareVersion?: string;
  /**
   * What it answers to CMD_FORK_VERSION (default "1.85-tema.1", an older
   * build of ours than the e2e release); null: upstream firmware, silent.
   */
  forkVersion?: string | null;
  /** BOARD_MODEL the firmware reports (default 0x3F, Heltec V4). */
  boardModel?: number;
  /** The radio settings in use at the start. */
  radio?: FakeRadio;
  /** The cable is pulled when the board is asked DETECT (in the middle of Connect). */
  unplugOnDetect?: boolean;
  /** Settings frames are taken but not stored (firmware without them). */
  ignoresSettings?: boolean;
  /** No CMD_BT_PIN frame when pairing starts (the PIN only on the screen). */
  silentPin?: boolean;
  /**
   * The menu-only settings (CMD_FORK_SETTINGS, rnode-urns ForkSettings.h)
   * at the start; false: firmware before 1.86-tema.2, silent to it.
   * Default: the firmware's defaults with URNS on, GNSS every 5 min, UTC+3
   * (fakeForkSettings.ts).
   */
  forkSettings?: Partial<FakeForkSettings> | false;
}

export type { FakeForkSettings };

const CMD = {
  FREQUENCY: 0x01,
  BANDWIDTH: 0x02,
  TXPOWER: 0x03,
  SF: 0x04,
  CR: 0x05,
  RADIO_STATE: 0x06,
  DETECT: 0x08,
  LEAVE: 0x0a,
  BOARD: 0x47,
  PLATFORM: 0x48,
  FW_VERSION: 0x50,
  FORK_VERSION: 0xef,
  FORK_SETTINGS: 0xee,
  LOG: 0x80,
  ROM_READ: 0x51,
  ROM_WRITE: 0x52,
  CONF_SAVE: 0x53,
  RESET: 0x55,
  FW_HASH: 0x58,
  HASHES: 0x60,
  ERROR: 0x90,
  DISP_INT: 0x45,
  BT_CTRL: 0x46,
  BT_PIN: 0x62,
  DISP_BLNK: 0x64,
  DISP_ROT: 0x67,
  DIS_IA: 0x69,
  WIFI_MODE: 0x6a,
  WIFI_SSID: 0x6b,
  WIFI_PSK: 0x6c,
  CFG_READ: 0x6d,
  WIFI_CHN: 0x6e,
  BT_UNPAIR: 0x70,
  WIFI_IP: 0x84,
  WIFI_NM: 0x85,
  WIFI_GW: 0x8c,
  WIFI_DNS: 0x8d,
} as const;

/** ROM.h addresses of the board settings in the info area. */
const ADDR_CONF = {
  BT: 0xb0,
  DINT: 0xb2,
  DBLK: 0xb4,
  BSET: 0xb7,
  DROT: 0xb8,
  DIA: 0xb9,
  WIFI: 0xba,
  WCHN: 0xbb,
} as const;
const CONFIG_SIZE = 256;
const ADDR_CONF_SSID = 0x00;
const ADDR_CONF_PSK = 0x21;
/** The static IPv4 address, netmask, gateway and DNS server (4 bytes each). */
const ADDR_CONF_ADDRESSES: Record<number, number> = {
  0x84: 0x42,
  0x85: 0x46,
  0x8c: 0x52,
  0x8d: 0x56,
};
/** The PIN the fake board shows when pairing starts. */
export const FAKE_BT_PIN = 42_017;

const EEPROM_RESERVED = 200;
const ADDR_CHKSUM = 0x0b;
const ADDR_INFO_LOCK = 0x9b;
const INFO_LOCK_BYTE = 0x73;
const ERROR_EEPROM_LOCKED = 0x03;
export const FAKE_OLD_FIRMWARE_HASH = new Uint8Array(32).fill(0x11);
const FAKE_VID = 0x303a;
const FAKE_PID = 0x1001;

const readUint32 = (payload: Uint8Array) =>
  payload.length >= 4 ? readUint32BE(payload) : 0;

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
  /** The WiFi config area (CMD_CFG_READ): SSID, password, addresses. */
  config = new Uint8Array(CONFIG_SIZE).fill(0xff);
  /** How many times the phones were forgotten (CMD_BT_UNPAIR). */
  unpairCount = 0;
  /** How many times WiFi was started on the stored settings (CMD_WIFI_MODE). */
  wifiStarts = 0;
  runningHash = FAKE_OLD_FIRMWARE_HASH;
  targetHash = new Uint8Array(32);
  radio: FakeRadio;
  /** Runs RNode firmware (false: blank, answers nothing over USB). */
  hasFirmware: boolean;
  firmwareVersion: string;
  /** What the fake esptool writes: the version of the release. */
  readonly flashedVersion = "1.86";
  /** Our build of it, as the e2e release's manifest says. */
  readonly flashedForkVersion = "1.86-tema.2";
  forkVersion: string | null;
  /** The menu-only settings; null: firmware without CMD_FORK_SETTINGS. */
  forkSettings: FakeForkSettings | null;
  savedRadio: FakeRadio | null = null;
  /** The board's clock, UTC ms; null until set (NTP or GNSS). */
  clock: number | null = null;
  /** How many times erase-flash ran. */
  erasedCount = 0;
  private shortRomReadsLeft: number;
  bootCount = 0;
  /** A host said hello with DETECT and has not said CMD_LEAVE since (rns_link_state). */
  hostLinked = false;
  /** How many times the site opened the port picker. */
  pickerCount = 0;
  /** The commands of the KISS frames received before esptool took the port (last flash). */
  commandsBeforeWrite: number[] | null = null;
  /** Every KISS frame the host sent, for assertions. */
  readonly received: KissFrame[] = [];
  private booted = true;
  /**
   * device_validate_partitions() ran at the last boot: the firmware hashes
   * its own image only in device_init(), which needs valid device info.
   * Until then it reports a running hash of zeros.
   */
  private runningHashKnown = false;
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
    this.radio = { ...this.scenario.radio };
    this.hasFirmware = !this.scenario.blank;
    this.firmwareVersion = this.scenario.firmwareVersion ?? "1.85";
    this.forkVersion =
      this.scenario.forkVersion === undefined
        ? "1.85-tema.1"
        : this.scenario.forkVersion;
    this.forkSettings =
      this.scenario.forkSettings === false || this.forkVersion === null
        ? null
        : { ...DEFAULT_FORK_SETTINGS, ...this.scenario.forkSettings };
    if (this.scenario.provisioned) this.provision();
    if (this.scenario.damagedDeviceInfo) {
      this.eeprom[ADDR_INFO_LOCK] = INFO_LOCK_BYTE;
    }
    if (this.scenario.firmwareHashStored) this.targetHash = this.runningHash;
    this.runningHashKnown = this.deviceInfoValid;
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
    this.hostLinked = false;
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
      this.runningHashKnown = this.deviceInfoValid;
    }, bootMs);
  }

  /** esptool's erase-flash: EEPROM, stored hash and settings are gone. */
  eraseFlash() {
    this.erasedCount += 1;
    this.eeprom = new Uint8Array(EEPROM_RESERVED).fill(0xff);
    this.config = new Uint8Array(CONFIG_SIZE).fill(0xff);
    this.targetHash = new Uint8Array(32);
    this.savedRadio = null;
  }

  defaultForkSettings(): FakeForkSettings {
    return { ...DEFAULT_FORK_SETTINGS };
  }

  /** ForkSettings.h: READ, WRITE, ACTION and STATUS (fakeForkSettings.ts). */
  private handleForkSettings(payload: Uint8Array) {
    const fork = this.forkSettings;
    if (!fork) return;
    const op = payload[0];
    if (op === 0x00) this.reply(CMD.FORK_SETTINGS, forkReadReply(fork));
    else if (op === 0x01) {
      const { reply, restart } = forkWrite(fork, payload);
      this.reply(CMD.FORK_SETTINGS, reply);
      if (restart) setTimeout(() => this.restart(), 20);
    } else if (op === 0x02 && payload.length >= 2) {
      this.reply(CMD.FORK_SETTINGS, [
        0x02,
        payload[1],
        this.forkAction(payload[1]),
      ]);
    } else if (op === 0x03) this.reply(CMD.FORK_SETTINGS, this.forkStatus());
  }

  /** fs_action(): the result code (TimeSync.h's reasons, 0xFF: no such action). */
  private forkAction(action: number): number {
    if (action === 0x01) {
      // time_sync_ntp(): needs WiFi joined to a network.
      if (this.eeprom[ADDR_CONF.WIFI] !== 0x01) return 0x02;
      this.clock = Date.now();
      return 0x00;
    }
    if (action === 0x02) {
      // time_sync_gps(): the fake receiver never has a fix.
      return this.forkSettings?.gnss ? 0x03 : 0x02;
    }
    if (action === 0x03) {
      // The radio menu's Clear Settings: stopped, nothing stored.
      this.radio = {};
      this.savedRadio = null;
      return 0x00;
    }
    return 0xff;
  }

  /** fs_status(): what the menu only shows. */
  private forkStatus(): number[] {
    const out = [0x03];
    const tlv = (key: number, value: number[]) =>
      out.push(key, value.length, ...value);
    tlv(0x01, [...uint32BE(3725)]);
    tlv(0x03, [87]);
    tlv(0x04, [...uint32BE(118_000)]);
    tlv(0x05, [...uint32BE(7_900_000)]);
    if (this.forkSettings?.gnss) {
      tlv(0x06, [0]);
      tlv(0x07, [3]);
    }
    if (this.forkSettings?.urns) tlv(0x09, [0, 12]);
    if (this.clock !== null)
      tlv(0x0a, [...uint32BE(Math.floor(this.clock / 1000))]);
    return out;
  }

  receive(chunk: Uint8Array) {
    for (const frame of this.decoder.feed(chunk)) {
      this.received.push(frame);
      // A Bluetooth host owns the board: USB input is ignored (README).
      if (
        !this.booted ||
        !this.hasFirmware ||
        this.scenario.bluetoothHostConnected
      )
        continue;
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
        if (first === 0x73 && this.scenario.unplugOnDetect) {
          this.port.lose();
          break;
        }
        if (first === 0x73) {
          this.hostLinked = true;
          this.reply(CMD.DETECT, [0x46]);
        }
        break;
      case CMD.FORK_VERSION:
        // Upstream firmware has no such command and stays silent. Ours
        // answers once per payload byte, with a log line in between as a
        // real board may send one.
        if (this.forkVersion === null) break;
        for (let byte = 0; byte < payload.length; byte += 1) {
          this.reply(CMD.LOG, new TextEncoder().encode("[urns] tick"));
          this.reply(
            CMD.FORK_VERSION,
            new TextEncoder().encode(this.forkVersion),
          );
        }
        break;
      case CMD.FORK_SETTINGS:
        this.handleForkSettings(payload);
        break;
      case CMD.LEAVE:
        if (first === 0xff) this.hostLinked = false;
        break;
      case CMD.HASHES:
        if (first === 0x01) this.reply(CMD.HASHES, [1, ...this.targetHash]);
        if (first === 0x02) {
          const hash = this.runningHashKnown
            ? this.runningHash
            : new Uint8Array(32);
          this.reply(CMD.HASHES, [2, ...hash]);
        }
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
      case CMD.FW_VERSION: {
        const [major, minor] = this.firmwareVersion.split(".").map(Number);
        this.reply(CMD.FW_VERSION, [major, minor, ...uint32BE(1234)]);
        break;
      }
      case CMD.BOARD:
        this.reply(CMD.BOARD, [this.scenario.boardModel ?? 0x3f]);
        break;
      case CMD.PLATFORM:
        this.reply(CMD.PLATFORM, [0x80]);
        break;
      // Like the firmware: a zero value (0xFF for one byte) asks, anything
      // else sets; both answer with the value in use.
      case CMD.FREQUENCY: {
        const value = readUint32(payload);
        if (value !== 0) this.radio.frequency = value;
        this.reply(CMD.FREQUENCY, uint32BE(this.radio.frequency ?? 0));
        break;
      }
      case CMD.BANDWIDTH: {
        const value = readUint32(payload);
        if (value !== 0) this.radio.bandwidth = value;
        this.reply(CMD.BANDWIDTH, uint32BE(this.radio.bandwidth ?? 0));
        break;
      }
      case CMD.TXPOWER:
        if (first !== 0xff) this.radio.txPower = first;
        this.reply(CMD.TXPOWER, [this.radio.txPower ?? 0]);
        break;
      case CMD.SF:
        if (first !== 0xff) this.radio.spreadingFactor = first;
        this.reply(CMD.SF, [this.radio.spreadingFactor ?? 0]);
        break;
      case CMD.CR:
        if (first !== 0xff) this.radio.codingRate = first;
        this.reply(CMD.CR, [this.radio.codingRate ?? 0]);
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
      case CMD.CFG_READ:
        this.reply(CMD.CFG_READ, this.config);
        break;
      default:
        if (!this.scenario.ignoresSettings)
          this.handleSetting(command, payload);
        break;
    }
  }
  /** The setting commands, as RNode_Firmware.ino stores them (ROM.h addresses). */
  private handleSetting(command: number, payload: Uint8Array) {
    const first = payload[0];
    const rom = this.eeprom;
    switch (command) {
      case CMD.DISP_INT:
        rom[ADDR_CONF.DINT] = first;
        break;
      case CMD.DISP_BLNK:
        rom[ADDR_CONF.BSET] = 0x73;
        rom[ADDR_CONF.DBLK] = first;
        break;
      case CMD.DISP_ROT:
        if (first <= 3) {
          const stored = rom[ADDR_CONF.DROT] > 3 ? 0 : rom[ADDR_CONF.DROT];
          rom[ADDR_CONF.DROT] = first;
          if (stored !== first) this.restart();
        }
        break;
      case CMD.DIS_IA:
        rom[ADDR_CONF.DIA] = first === 0x00 ? 0x00 : 0x01;
        this.restart();
        break;
      case CMD.BT_CTRL:
        if (first === 0x00) rom[ADDR_CONF.BT] = 0x00;
        if (first === 0x01 || first === 0x02) rom[ADDR_CONF.BT] = 0x73;
        if (first === 0x02 && !this.scenario.silentPin)
          this.reply(CMD.BT_PIN, uint32BE(FAKE_BT_PIN));
        break;
      case CMD.BT_UNPAIR:
        if (first === 0x01) this.unpairCount += 1;
        break;
      case CMD.WIFI_MODE:
        if (first <= 2) {
          rom[ADDR_CONF.WIFI] = first;
          this.wifiStarts += 1;
        }
        break;
      case CMD.WIFI_CHN:
        if (first > 0 && first < 14) rom[ADDR_CONF.WCHN] = first;
        break;
      case CMD.WIFI_SSID:
        storeText(this.config, ADDR_CONF_SSID, payload);
        break;
      case CMD.WIFI_PSK:
        storeText(this.config, ADDR_CONF_PSK, payload);
        break;
      case CMD.WIFI_IP:
      case CMD.WIFI_NM:
      case CMD.WIFI_GW:
      case CMD.WIFI_DNS:
        if (payload.length === 4)
          this.config.set(payload, ADDR_CONF_ADDRESSES[command]);
        break;
      default:
        break;
    }
  }
}

/** A zero-terminated string into a 32-byte field, zero-filled like the firmware. */
const storeText = (area: Uint8Array, start: number, payload: Uint8Array) => {
  const end = payload.indexOf(0x00);
  if (end < 0) return;
  for (let i = 0; i < 33; i += 1) {
    area[start + i] = i < end && i < 32 ? payload[i] : 0x00;
  }
};

export const createFakeSerialApi = (board: FakeBoard): SerialApi => ({
  requestPort: () => {
    board.pickerCount += 1;
    if (board.scenario.portPickerError) {
      return Promise.reject(
        new DOMException(
          "The port picker was refused.",
          board.scenario.portPickerError,
        ),
      );
    }
    if (board.scenario.cancelPortPicker) {
      return Promise.reject(
        new DOMException("No port selected by the user.", "NotFoundError"),
      );
    }
    // Picking the board after it went missing finds it again, as if it had
    // just been plugged back in.
    return Promise.resolve(board.plugBackIn());
  },
  getPorts: () => Promise.resolve(board.ports.filter((port) => !port.lost)),
});
