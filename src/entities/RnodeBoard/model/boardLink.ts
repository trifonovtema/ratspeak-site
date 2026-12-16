import { readUint32BE } from "@/shared/lib/bytes.ts";
import { formatRnodeVersion, isVersionText } from "@/shared/lib/forkVersion.ts";
import { encodeKissFrame, type KissFrame } from "@/shared/lib/kiss.ts";
import type { SerialLink } from "@/shared/lib/serial";
import { sleep } from "@/shared/lib/sleep.ts";

import {
  EEPROM_RESERVED,
  parseDeviceInfo,
  type DeviceInfo,
} from "./deviceInfo.ts";
import {
  parseBoardSettings,
  SETTINGS_CONFIG_MIN,
  SETTINGS_ROM_MIN,
  type BoardSettings,
  type SettingFrame,
} from "./boardSettings.ts";
import {
  FORK_ACTIONS,
  parseBoardStatus,
  parseForkSettings,
  type BoardStatus,
  type ForkAction,
  type ForkSettings,
} from "./forkSettings.ts";
import {
  BT_PAIR,
  BT_UNPAIR_ALL,
  CMD_BANDWIDTH,
  CMD_BOARD,
  CMD_BT_CTRL,
  CMD_BT_PIN,
  CMD_BT_UNPAIR,
  CMD_CFG_READ,
  CMD_CONF_SAVE,
  CMD_CR,
  CMD_DETECT,
  CMD_FREQUENCY,
  CMD_FORK_SETTINGS,
  CMD_FORK_VERSION,
  CMD_FW_VERSION,
  CMD_LEAVE,
  CMD_PLATFORM,
  CMD_SF,
  CMD_TXPOWER,
  CMD_ERROR,
  CMD_FW_HASH,
  CMD_HASHES,
  CMD_RADIO_STATE,
  CMD_RESET,
  CMD_ROM_READ,
  CMD_ROM_WRITE,
  DETECT_REQ,
  DETECT_RESP,
  ERROR_EEPROM_LOCKED,
  HASH_RUNNING,
  HASH_TARGET,
  LEAVE_BYTE,
  QUERY_BYTE,
  RADIO_ON,
  RESET_BYTE,
  FORK_SETTINGS_ACTION,
  FORK_SETTINGS_READ,
  FORK_SETTINGS_STATUS,
  FORK_SETTINGS_WRITE,
} from "./protocol.ts";
import {
  invalidRadioSettings,
  radioSettingFrames,
  type RadioSettings,
} from "./radio.ts";

/*
 * RNode operations over an open USB link, ported from the firmware fork's
 * ratspeak/tools/rnode_kiss.py. Waits are in real milliseconds times
 * `timeScale` (1 for a real board).
 */

export interface LinkOptions {
  timeScale?: number;
}

const scaled = (ms: number, { timeScale = 1 }: LinkOptions) =>
  Math.max(1, Math.round(ms * timeScale));

const send = (
  link: SerialLink,
  command: number,
  payload: number[] | Uint8Array = [],
) => link.write(encodeKissFrame(command, payload));

/**
 * Send one frame and wait for a reply with the same command (log lines and
 * stats frames in between are skipped).
 */
const request = async (
  link: SerialLink,
  command: number,
  payload: number[] | Uint8Array,
  match: (frame: KissFrame) => boolean,
  options: LinkOptions,
  timeoutMs = 3000,
): Promise<KissFrame | null> => {
  link.clear();
  await send(link, command, payload);
  return link.waitForFrame(
    (frame) => frame.command === command && match(frame),
    scaled(timeoutMs, options),
  );
};

/**
 * Sends DETECT once a second until the firmware answers (rnode_kiss.py
 * wait_detect()). URNS takes a while to start, so the default allows 90 s.
 * No answer also means a Bluetooth host owns the board: it ignores USB then.
 */
export const detectBoard = async (
  link: SerialLink,
  options: LinkOptions & { timeoutMs?: number } = {},
): Promise<boolean> => {
  const deadline = Date.now() + scaled(options.timeoutMs ?? 90_000, options);
  while (Date.now() < deadline) {
    await send(link, CMD_DETECT, [DETECT_REQ]);
    const reply = await link.waitForFrame(
      (frame) =>
        frame.command === CMD_DETECT &&
        frame.payload.length === 1 &&
        frame.payload[0] === DETECT_RESP,
      scaled(1000, options),
    );
    if (reply) return true;
    if (link.lost) return false;
  }
  return false;
};

/**
 * One DETECT round trip. The firmware handles USB frames in order, so its
 * answer means it has also worked through every frame sent before.
 */
export const syncBoard = async (
  link: SerialLink,
  options: LinkOptions & { timeoutMs?: number } = {},
): Promise<boolean> => {
  const reply = await request(
    link,
    CMD_DETECT,
    [DETECT_REQ],
    (frame) => frame.payload.length === 1 && frame.payload[0] === DETECT_RESP,
    options,
    options.timeoutMs,
  );
  return reply !== null;
};

/**
 * Tells the firmware the host is gone. DETECT marks a host as connected
 * (rns_link_state) and only CMD_LEAVE clears it, as Ratspeak does when it
 * detaches. Best effort: a board that went away needs no goodbye.
 */
export const leaveBoard = async (link: SerialLink): Promise<void> => {
  if (link.lost) return;
  try {
    await send(link, CMD_LEAVE, [LEAVE_BYTE]);
  } catch {
    // Port already gone.
  }
};

const readHash = async (
  link: SerialLink,
  which: number,
  options: LinkOptions,
): Promise<Uint8Array | null> => {
  const reply = await request(
    link,
    CMD_HASHES,
    [which],
    (frame) => frame.payload.length === 33 && frame.payload[0] === which,
    options,
  );
  return reply ? reply.payload.slice(1) : null;
};

const readBytes = async (
  link: SerialLink,
  command: number,
  payload: number[],
  minLength: number,
  options: LinkOptions,
  timeoutMs?: number,
): Promise<Uint8Array | null> => {
  const reply = await request(
    link,
    command,
    payload,
    (frame) => frame.payload.length >= minLength,
    options,
    timeoutMs,
  );
  return reply ? reply.payload : null;
};

/**
 * The firmware version (kiss_indicate_version(): major, minor, then a
 * 4-byte build number over USB on this fork).
 */
export const readFirmwareVersion = async (
  link: SerialLink,
  options: LinkOptions = {},
): Promise<{ version: string; build: number | null } | null> => {
  const bytes = await readBytes(link, CMD_FW_VERSION, [0x00], 2, options);
  if (!bytes) return null;
  return {
    version: formatRnodeVersion(bytes[0], bytes[1]),
    build: bytes.length >= 6 ? readUint32BE(bytes, 2) : null,
  };
};

const ascii = new TextDecoder("ascii");

/**
 * Our build of the firmware, e.g. "1.86-tema.1" (CMD_FORK_VERSION with
 * exactly one 0x00: every payload byte gets a reply). Upstream firmware
 * and our builds before tema.1 ignore the query: null after about a
 * second. Any 1-32 printable characters are taken as they are.
 */
export const readForkVersion = async (
  link: SerialLink,
  options: LinkOptions = {},
): Promise<string | null> => {
  const reply = await request(
    link,
    CMD_FORK_VERSION,
    [0x00],
    (frame) => isVersionText(ascii.decode(frame.payload)),
    options,
    1000,
  );
  return reply ? ascii.decode(reply.payload) : null;
};

const readOneByte = async (
  link: SerialLink,
  command: number,
  options: LinkOptions,
): Promise<number | null> => {
  const bytes = await readBytes(link, command, [0x00], 1, options);
  return bytes ? bytes[0] : null;
};

/** BOARD_MODEL (Boards.h). */
export const readBoardModel = (link: SerialLink, options: LinkOptions = {}) =>
  readOneByte(link, CMD_BOARD, options);

/** PLATFORM (0x80 for ESP32). */
export const readPlatform = (link: SerialLink, options: LinkOptions = {}) =>
  readOneByte(link, CMD_PLATFORM, options);

/**
 * The radio settings in use, by the firmware's queries (a zero frequency
 * or bandwidth, 0xFF for the rest): nothing is changed. Null when any
 * query goes unanswered.
 */
export const readRadioSettings = async (
  link: SerialLink,
  options: LinkOptions = {},
): Promise<RadioSettings | null> => {
  const frequency = await readBytes(
    link,
    CMD_FREQUENCY,
    [0, 0, 0, 0],
    4,
    options,
  );
  const bandwidth = await readBytes(
    link,
    CMD_BANDWIDTH,
    [0, 0, 0, 0],
    4,
    options,
  );
  const txPower = await readBytes(link, CMD_TXPOWER, [QUERY_BYTE], 1, options);
  const sf = await readBytes(link, CMD_SF, [QUERY_BYTE], 1, options);
  const cr = await readBytes(link, CMD_CR, [QUERY_BYTE], 1, options);
  if (!frequency || !bandwidth || !txPower || !sf || !cr) return null;
  return {
    frequencyHz: readUint32BE(frequency),
    bandwidthHz: readUint32BE(bandwidth),
    txPowerDbm: new Int8Array(txPower.buffer, txPower.byteOffset, 1)[0],
    spreadingFactor: sf[0],
    codingRate: cr[0],
  };
};

/** SHA-256 of the firmware the board runs, as it computes it at boot. */
export const readRunningFirmwareHash = (
  link: SerialLink,
  options: LinkOptions = {},
) => readHash(link, HASH_RUNNING, options);

/** The firmware hash stored in the board's EEPROM. */
export const readStoredFirmwareHash = (
  link: SerialLink,
  options: LinkOptions = {},
) => readHash(link, HASH_TARGET, options);

/**
 * Stores the firmware hash (CMD_FW_HASH). A board whose check failed
 * restarts right after storing it, so the caller reopens the port and reads
 * the stored hash back (rnode_kiss.py store_hash()).
 */
export const sendFirmwareHash = (link: SerialLink, digest: Uint8Array) =>
  send(link, CMD_FW_HASH, digest);

/**
 * The device-info block, or null when the board gives no whole answer.
 * Only a reply covering the whole reserved EEPROM area counts; a short one
 * (a frame cut off on the way) is asked again once, then taken as no
 * answer. Reading a short reply as "no device info" would make the site
 * write device info to a board that has it and is locked.
 */
export const readDeviceInfo = async (
  link: SerialLink,
  options: LinkOptions = {},
): Promise<DeviceInfo | null> => {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const reply = await request(
      link,
      CMD_ROM_READ,
      [0x00],
      () => true,
      options,
    );
    if (reply && reply.payload.length >= EEPROM_RESERVED)
      return parseDeviceInfo(reply.payload);
    if (!reply || link.lost) return null;
  }
  return null;
};

export class EepromLockedError extends Error {
  constructor() {
    super("the board's EEPROM info block is locked");
    this.name = "EepromLockedError";
  }
}

/** EEPROM writes one byte per frame, like rnodeconf write_eeprom(). */
export const writeEeprom = async (
  link: SerialLink,
  writes: Array<[address: number, value: number]>,
  options: LinkOptions = {},
): Promise<void> => {
  link.clear();
  for (const [address, value] of writes) {
    await send(link, CMD_ROM_WRITE, [address, value]);
    // rnodeconf waits 6 ms: every byte is committed to flash on the board.
    await sleep(scaled(20, options));
  }
  const locked = await link.waitForFrame(
    (frame) =>
      frame.command === CMD_ERROR && frame.payload[0] === ERROR_EEPROM_LOCKED,
    scaled(300, options),
  );
  if (locked) throw new EepromLockedError();
};

export type RadioResult = "saved" | "radio-off";

/**
 * rnode_kiss.py set_radio(): send the settings, switch the radio on, and
 * save them only if it started (CONF_SAVE saves nothing with the radio off,
 * which needs hw=1); then restart so TNC mode runs on them.
 */
export const applyRadioSettings = async (
  link: SerialLink,
  settings: RadioSettings,
  options: LinkOptions = {},
): Promise<RadioResult> => {
  const invalid = invalidRadioSettings(settings);
  if (invalid.length > 0) {
    throw new RangeError(`radio settings out of range: ${invalid.join(", ")}`);
  }
  for (const [command, payload] of radioSettingFrames(settings)) {
    await send(link, command, payload);
    await sleep(scaled(300, options));
  }
  const state = await request(
    link,
    CMD_RADIO_STATE,
    [RADIO_ON],
    () => true,
    options,
  );
  if (state?.payload[0] !== RADIO_ON) return "radio-off";
  await send(link, CMD_CONF_SAVE, [0x00]);
  await sleep(scaled(500, options));
  await resetBoard(link);
  return "saved";
};

/** Soft restart (CMD_RESET). The board drops off USB for a moment. */
export const resetBoard = (link: SerialLink) =>
  send(link, CMD_RESET, [RESET_BYTE]);

/**
 * The board's settings (Display, Bluetooth, WiFi, interference avoidance)
 * from its two EEPROM dumps. Null when either goes unanswered (within
 * `timeoutMs` each, 3 s by default) or comes back too short to hold them.
 */
export const readBoardSettings = async (
  link: SerialLink,
  options: LinkOptions & { timeoutMs?: number } = {},
): Promise<BoardSettings | null> => {
  const rom = await readBytes(
    link,
    CMD_ROM_READ,
    [0x00],
    SETTINGS_ROM_MIN,
    options,
    options.timeoutMs,
  );
  if (!rom) return null;
  const config = await readBytes(
    link,
    CMD_CFG_READ,
    [0x00],
    SETTINGS_CONFIG_MIN,
    options,
    options.timeoutMs,
  );
  if (!config) return null;
  return parseBoardSettings(rom, config, await readForkSettings(link, options));
};

/**
 * The settings only the board's menu sets on older firmware
 * (CMD_FORK_SETTINGS READ, rnode-urns ForkSettings.h). Firmware before
 * 1.86-tema.2 ignores the query: null after about a second, and the form
 * shows those settings as unavailable.
 */
export const readForkSettings = async (
  link: SerialLink,
  options: LinkOptions = {},
): Promise<ForkSettings | null> => {
  const reply = await request(
    link,
    CMD_FORK_SETTINGS,
    [FORK_SETTINGS_READ],
    (frame) => parseForkSettings(frame.payload) !== null,
    options,
    1000,
  );
  return reply ? parseForkSettings(reply.payload) : null;
};

/** What the board's menu only shows (CMD_FORK_SETTINGS STATUS); null on older firmware. */
export const readBoardStatus = async (
  link: SerialLink,
  options: LinkOptions = {},
): Promise<BoardStatus | null> => {
  const reply = await request(
    link,
    CMD_FORK_SETTINGS,
    [FORK_SETTINGS_STATUS],
    (frame) => parseBoardStatus(frame.payload) !== null,
    options,
    1000,
  );
  return reply ? parseBoardStatus(reply.payload) : null;
};

/** The board's answer to a CMD_FORK_SETTINGS WRITE. */
export type ForkWriteReply =
  | { saved: true; restarts: boolean }
  /** `status` is the firmware's FS_ST_* code, `key` the refused TLV's key. */
  | { saved: false; status: number; key: number };

/**
 * Sends a CMD_FORK_SETTINGS WRITE (from forkSettingsWrite()) and waits for
 * its reply: saved, and whether the board now restarts, or the key it
 * refused (it then saved nothing). null when the board did not answer.
 */
export const writeForkSettings = async (
  link: SerialLink,
  payload: Uint8Array,
  options: LinkOptions = {},
): Promise<ForkWriteReply | null> => {
  const reply = await request(
    link,
    CMD_FORK_SETTINGS,
    payload,
    (frame) =>
      frame.payload.length >= 3 && frame.payload[0] === FORK_SETTINGS_WRITE,
    options,
  );
  if (!reply) return null;
  const [, status, detail] = reply.payload;
  return status === 0
    ? { saved: true, restarts: detail === 1 }
    : { saved: false, status, key: detail };
};

/**
 * Runs one of the menu's actions (CMD_FORK_SETTINGS ACTION) and returns
 * its result byte: 0 when done, otherwise the firmware's reason code (an
 * NTP sync waits up to 5 s for its server). null when the board did not
 * answer.
 */
export const runForkAction = async (
  link: SerialLink,
  action: ForkAction,
  options: LinkOptions = {},
): Promise<number | null> => {
  const code = FORK_ACTIONS[action];
  const reply = await request(
    link,
    CMD_FORK_SETTINGS,
    [FORK_SETTINGS_ACTION, code],
    (frame) =>
      frame.payload.length >= 3 &&
      frame.payload[0] === FORK_SETTINGS_ACTION &&
      frame.payload[1] === code,
    options,
    10000,
  );
  return reply ? reply.payload[2] : null;
};

/**
 * Sends setting frames one after another. The firmware answers none of
 * them, so a pause lets each one be stored (an EEPROM commit) before the
 * next arrives; reading the settings back afterwards is the check.
 */
export const sendSettingFrames = async (
  link: SerialLink,
  frames: SettingFrame[],
  options: LinkOptions = {},
): Promise<void> => {
  for (const [command, payload] of frames) {
    await send(link, command, payload);
    await sleep(scaled(150, options));
  }
};

/**
 * Starts Bluetooth pairing (switching Bluetooth on if it is off) and waits
 * for the PIN the board shows, which it also sends as CMD_BT_PIN. Null
 * when no PIN arrives: it is still on the board's screen.
 */
export const startBluetoothPairing = async (
  link: SerialLink,
  options: LinkOptions = {},
): Promise<string | null> => {
  link.clear();
  await send(link, CMD_BT_CTRL, [BT_PAIR]);
  const pin = await link.waitForFrame(
    (frame) => frame.command === CMD_BT_PIN && frame.payload.length >= 4,
    scaled(5000, options),
  );
  return pin ? String(readUint32BE(pin.payload)).padStart(6, "0") : null;
};

/** Forgets every phone paired with the board over Bluetooth. */
export const unpairBluetooth = (link: SerialLink) =>
  send(link, CMD_BT_UNPAIR, [BT_UNPAIR_ALL]);
