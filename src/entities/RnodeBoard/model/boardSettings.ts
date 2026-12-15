import {
  BT_OFF,
  BT_ON,
  CMD_BT_CTRL,
  CMD_DIS_IA,
  CMD_DISP_BLNK,
  CMD_DISP_INT,
  CMD_DISP_ROT,
  CMD_WIFI_CHN,
  CMD_WIFI_MODE,
  CMD_WIFI_PSK,
  CMD_WIFI_SSID,
} from "./protocol.ts";

/*
 * The board's own settings (the ones its menu has under Display, Bluetooth,
 * WiFi and Radio), read from the EEPROM dumps the firmware sends
 * (CMD_ROM_READ: the 200-byte info area, CMD_CFG_READ: the WiFi config
 * area) and changed with the firmware's KISS setting commands. The
 * addresses and encodings are RNode_Firmware's ROM.h and Utilities.h.
 */

/** ROM.h addresses inside the CMD_ROM_READ dump. */
const ADDR_CONF_BT = 0xb0;
const ADDR_CONF_DINT = 0xb2;
const ADDR_CONF_DBLK = 0xb4;
const ADDR_CONF_BSET = 0xb7;
const ADDR_CONF_DROT = 0xb8;
const ADDR_CONF_DIA = 0xb9;
const ADDR_CONF_WIFI = 0xba;
const ADDR_CONF_WCHN = 0xbb;
/** ROM.h addresses inside the CMD_CFG_READ dump. */
const ADDR_CONF_SSID = 0x00;
const ADDR_CONF_PSK = 0x21;

const CONF_OK_BYTE = 0x73;
const BT_ENABLE_BYTE = 0x73;

/** The info dump must reach ADDR_CONF_WCHN, the config dump past the PSK. */
export const SETTINGS_ROM_MIN = ADDR_CONF_WCHN + 1;
export const SETTINGS_CONFIG_MIN = ADDR_CONF_PSK + 32;

/**
 * An unset timeout keeps the screen on: display_blanking_enabled starts
 * false (Config.h) and display_init() turns it on only for a stored code
 * (ADDR_CONF_BSET set, Display.h).
 */
const DEFAULT_TIMEOUT_CODE = 0;
/**
 * The rotation a Heltec V4 uses with none stored (display_init(),
 * Display.h: setRotation(1)), in the 0-3 steps of 90 degrees.
 */
export const DEFAULT_DISPLAY_ROTATION = 1;
/** Config.h WR_CHANNEL_DEFAULT. */
const DEFAULT_WIFI_CHANNEL = 1;

/**
 * Display.h display_timeout_codes: the stops the board's menu offers.
 * Codes up to 180 are seconds; 240, 245, 250 and 255 are 5, 10, 15 and 30
 * minutes; 0 keeps the screen on.
 */
export const DISPLAY_TIMEOUT_CODES = [
  0, 5, 10, 15, 30, 60, 120, 180, 240, 245, 250, 255,
] as const;

/** Display.h display_timeout_decode_seconds(). */
export const displayTimeoutSeconds = (code: number): number => {
  if (code <= 180) return code;
  if (code === 240) return 300;
  if (code === 245) return 600;
  if (code === 250) return 900;
  return 1800;
};

export const WIFI_MODES = ["off", "station", "accessPoint"] as const;
export type WifiMode = (typeof WIFI_MODES)[number];
const WIFI_MODE_BYTES: Record<WifiMode, number> = {
  off: 0x00,
  station: 0x01,
  accessPoint: 0x02,
};

/** The SSID and password fields are 32 bytes on the board (ROM.h). */
export const WIFI_TEXT_MAX = 32;
/** WPA2 needs at least 8 characters; an empty password is an open network. */
export const WIFI_PASSWORD_MIN = 8;
/**
 * The channels the board takes: its menu offers 1-14 (Menu.h), but
 * CMD_WIFI_CHN stores only 1-13 (RNode_Firmware.ino), so the site offers
 * 14 only when the board already has it.
 */
export const WIFI_CHANNEL_MAX = 14;
export const WIFI_CHANNEL_SETTABLE_MAX = 13;

export interface BoardSettings {
  /** SSD1306 contrast, 0-255 (the menu's Brightness). */
  displayBrightness: number;
  /** A DISPLAY_TIMEOUT_CODES code (or an older raw seconds count). */
  displayTimeout: number;
  /** 0-3 for 0/90/180/270 degrees; null: never set, the board's default. */
  displayRotation: number | null;
  bluetooth: boolean;
  interferenceAvoidance: boolean;
  wifiMode: WifiMode;
  wifiChannel: number;
  wifiSsid: string;
  /** Only whether one is stored: the site never shows it. */
  wifiPasswordSet: boolean;
}

/** What the form sends: the settings, with a new password or null to keep it. */
export type BoardSettingsChange = Omit<BoardSettings, "wifiPasswordSet"> & {
  /** null: keep the stored one; "": remove it (an open network). */
  wifiPassword: string | null;
};

const text = new TextDecoder("utf-8");
const encoder = new TextEncoder();

/** A 32-byte EEPROM string: up to the first zero, erased bytes read as none. */
const readText = (bytes: Uint8Array, start: number): string => {
  const field = bytes.subarray(start, start + WIFI_TEXT_MAX);
  let end = field.indexOf(0x00);
  if (end < 0) end = field.length;
  const erased = field.indexOf(0xff);
  if (erased >= 0 && erased < end) end = erased;
  return text.decode(field.subarray(0, end));
};

/**
 * The settings the board boots with, as its firmware reads them back
 * (unset bytes get the firmware's defaults). Null when either dump is too
 * short to hold them.
 */
export const parseBoardSettings = (
  rom: Uint8Array,
  config: Uint8Array,
): BoardSettings | null => {
  if (rom.length < SETTINGS_ROM_MIN || config.length < SETTINGS_CONFIG_MIN)
    return null;
  const rotation = rom[ADDR_CONF_DROT];
  const mode = rom[ADDR_CONF_WIFI];
  const channel = rom[ADDR_CONF_WCHN];
  const psk = config[ADDR_CONF_PSK];
  return {
    displayBrightness: rom[ADDR_CONF_DINT],
    displayTimeout:
      rom[ADDR_CONF_BSET] === CONF_OK_BYTE
        ? rom[ADDR_CONF_DBLK]
        : DEFAULT_TIMEOUT_CODE,
    displayRotation: rotation <= 3 ? rotation : null,
    bluetooth: rom[ADDR_CONF_BT] === BT_ENABLE_BYTE,
    interferenceAvoidance: rom[ADDR_CONF_DIA] === 0x00,
    wifiMode: WIFI_MODES.find((key) => WIFI_MODE_BYTES[key] === mode) ?? "off",
    wifiChannel:
      channel >= 1 && channel <= WIFI_CHANNEL_MAX
        ? channel
        : DEFAULT_WIFI_CHANNEL,
    wifiSsid: readText(config, ADDR_CONF_SSID),
    wifiPasswordSet: psk !== 0x00 && psk !== 0xff,
  };
};

export type BoardSettingsProblem =
  | "brightness"
  | "timeout"
  | "rotation"
  | "wifiChannel"
  | "wifiSsidLong"
  | "wifiSsidMissing"
  | "wifiPasswordShort"
  | "wifiPasswordLong";

const byteLength = (value: string) => encoder.encode(value).length;

/** What is wrong with a change before anything is sent; empty when fine. */
export const boardSettingsProblems = (
  change: BoardSettingsChange,
): BoardSettingsProblem[] => {
  const problems: BoardSettingsProblem[] = [];
  const isByte = (value: number) =>
    Number.isInteger(value) && value >= 0 && value <= 255;
  if (!isByte(change.displayBrightness)) problems.push("brightness");
  if (!isByte(change.displayTimeout)) problems.push("timeout");
  if (
    change.displayRotation !== null &&
    !(
      Number.isInteger(change.displayRotation) &&
      change.displayRotation >= 0 &&
      change.displayRotation <= 3
    )
  )
    problems.push("rotation");
  if (
    !Number.isInteger(change.wifiChannel) ||
    change.wifiChannel < 1 ||
    change.wifiChannel > WIFI_CHANNEL_MAX
  )
    problems.push("wifiChannel");
  if (byteLength(change.wifiSsid) > WIFI_TEXT_MAX)
    problems.push("wifiSsidLong");
  if (change.wifiMode === "station" && change.wifiSsid.length === 0)
    problems.push("wifiSsidMissing");
  if (change.wifiPassword !== null && change.wifiPassword.length > 0) {
    if (change.wifiPassword.length < WIFI_PASSWORD_MIN)
      problems.push("wifiPasswordShort");
    if (byteLength(change.wifiPassword) > WIFI_TEXT_MAX)
      problems.push("wifiPasswordLong");
  }
  return problems;
};

export type SettingFrame = [command: number, payload: Uint8Array];

export interface BoardSettingsPlan {
  /** Applied as they arrive, the board stays up. */
  live: SettingFrame[];
  /**
   * Each of these restarts the board right after storing its value
   * (drot_conf_save() on a new rotation, dia_conf_save() always): one at a
   * time, with a reconnect after each. A first rotation of 0 is the
   * exception: drot_conf_save() counts a never-set rotation as 0 and does
   * not restart, so the site restarts the board itself.
   */
  restarting: SettingFrame[];
}

const zeroTerminated = (value: string) => {
  const bytes = encoder.encode(value);
  const out = new Uint8Array(bytes.length + 1);
  out.set(bytes);
  return out;
};

/**
 * The frames that turn `current` into `change`, only for what differs.
 * The WiFi values are stored as they arrive but used only when WiFi
 * starts, so any WiFi change ends with the mode, which restarts WiFi
 * (wifi_remote_init()) on them.
 */
export const planBoardSettings = (
  current: BoardSettings,
  change: BoardSettingsChange,
): BoardSettingsPlan => {
  const live: SettingFrame[] = [];
  const restarting: SettingFrame[] = [];
  const one = (value: number) => new Uint8Array([value]);
  if (change.displayBrightness !== current.displayBrightness)
    live.push([CMD_DISP_INT, one(change.displayBrightness)]);
  if (change.displayTimeout !== current.displayTimeout)
    live.push([CMD_DISP_BLNK, one(change.displayTimeout)]);
  if (change.bluetooth !== current.bluetooth)
    live.push([CMD_BT_CTRL, one(change.bluetooth ? BT_ON : BT_OFF)]);

  let wifiChanged = change.wifiMode !== current.wifiMode;
  if (change.wifiSsid !== current.wifiSsid) {
    live.push([CMD_WIFI_SSID, zeroTerminated(change.wifiSsid)]);
    wifiChanged = true;
  }
  if (change.wifiPassword !== null) {
    live.push([CMD_WIFI_PSK, zeroTerminated(change.wifiPassword)]);
    wifiChanged = true;
  }
  if (change.wifiChannel !== current.wifiChannel) {
    live.push([CMD_WIFI_CHN, one(change.wifiChannel)]);
    wifiChanged = true;
  }
  if (wifiChanged)
    live.push([CMD_WIFI_MODE, one(WIFI_MODE_BYTES[change.wifiMode])]);

  if (
    change.displayRotation !== null &&
    change.displayRotation !== current.displayRotation
  )
    restarting.push([CMD_DISP_ROT, one(change.displayRotation)]);
  if (change.interferenceAvoidance !== current.interferenceAvoidance)
    restarting.push([
      CMD_DIS_IA,
      one(change.interferenceAvoidance ? 0x00 : 0x01),
    ]);
  return { live, restarting };
};

/**
 * The change to apply to the board's `now`: a setting the user changed from
 * `baseline` (what the form was opened with) takes the form's value, any
 * other keeps the board's own, so it is never written.
 */
export const changedSettings = (
  baseline: BoardSettings,
  change: BoardSettingsChange,
  now: BoardSettings,
): BoardSettingsChange => {
  const form: Omit<BoardSettings, "wifiPasswordSet"> = change;
  const pick = <K extends keyof typeof form>(key: K) =>
    form[key] !== baseline[key] ? form[key] : now[key];
  return {
    displayBrightness: pick("displayBrightness"),
    displayTimeout: pick("displayTimeout"),
    displayRotation: pick("displayRotation"),
    bluetooth: pick("bluetooth"),
    interferenceAvoidance: pick("interferenceAvoidance"),
    wifiMode: pick("wifiMode"),
    wifiChannel: pick("wifiChannel"),
    wifiSsid: pick("wifiSsid"),
    wifiPassword: change.wifiPassword,
  };
};

/** The settings `change` should leave on the board, to compare with a read-back. */
export const expectedBoardSettings = (
  current: BoardSettings,
  change: BoardSettingsChange,
): BoardSettings => {
  const { wifiPassword, ...rest } = change;
  return {
    ...rest,
    displayRotation: change.displayRotation ?? current.displayRotation,
    wifiPasswordSet:
      wifiPassword === null ? current.wifiPasswordSet : wifiPassword.length > 0,
  };
};

/** The names of the settings that differ; empty when the board kept them all. */
export const differingSettings = (
  wanted: BoardSettings,
  actual: BoardSettings,
): Array<keyof BoardSettings> =>
  (Object.keys(wanted) as Array<keyof BoardSettings>).filter(
    (key) => wanted[key] !== actual[key],
  );
