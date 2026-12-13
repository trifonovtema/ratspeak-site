import { encodeKissFrame, type KissFrame } from "@/shared/lib/kiss.ts";
import type { SerialLink } from "@/shared/lib/serial";
import { sleep } from "@/shared/lib/sleep.ts";

import {
  EEPROM_RESERVED,
  parseDeviceInfo,
  type DeviceInfo,
} from "./deviceInfo.ts";
import {
  CMD_CONF_SAVE,
  CMD_DETECT,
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
  RADIO_ON,
  RESET_BYTE,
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

/** Send one frame and wait for a reply with the same command. */
const request = async (
  link: SerialLink,
  command: number,
  payload: number[] | Uint8Array,
  match: (frame: KissFrame) => boolean,
  options: LinkOptions,
): Promise<KissFrame | null> => {
  link.clear();
  await send(link, command, payload);
  return link.waitForFrame(
    (frame) => frame.command === command && match(frame),
    scaled(3000, options),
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
