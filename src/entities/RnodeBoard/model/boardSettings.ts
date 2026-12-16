import {
  BT_OFF,
  BT_ON,
  CMD_BT_CTRL,
  CMD_DIS_IA,
  CMD_DISP_BLNK,
  CMD_DISP_INT,
  CMD_DISP_ROT,
  CMD_FORK_SETTINGS,
  CMD_WIFI_CHN,
  CMD_WIFI_MODE,
  CMD_WIFI_PSK,
  CMD_WIFI_SSID,
  FORK_SETTINGS_WRITE,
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
  /*
   * The settings that only the board's menu sets on older firmware: read
   * and changed with CMD_FORK_SETTINGS (rnode-urns ForkSettings.h). null:
   * the board does not report it (firmware without the command, a board
   * without GNSS, or the name while URNS is off).
   */
  /** The onboard Reticulum node. */
  urns: boolean | null;
  /** URNS forwards others' traffic (Transport mode). */
  transport: boolean | null;
  gnss: boolean | null;
  /** Seconds between GNSS fixes, one of GNSS_INTERVALS; 0 is continuous. */
  gnssInterval: number | null;
  /** The clock's UTC offset in quarter-hours, UTC_OFFSET_MIN to UTC_OFFSET_MAX. */
  utcOffset: number | null;
  /** The name the board's Messenger announces; it lives on the URNS partition. */
  messengerName: string | null;
}

/** The menu-only settings, in the order the form shows them. */
export const FORK_SETTING_KEYS = [
  "urns",
  "transport",
  "messengerName",
  "gnss",
  "gnssInterval",
  "utcOffset",
] as const satisfies ReadonlyArray<keyof BoardSettings>;
export type ForkSettings = Pick<
  BoardSettings,
  (typeof FORK_SETTING_KEYS)[number]
>;

/** ForkSettings.h's keys. */
const FS_KEY = {
  urns: 0x01,
  transport: 0x02,
  gnss: 0x03,
  gnssInterval: 0x04,
  utcOffset: 0x06,
  messengerName: 0x07,
} as const;

/** The Heltec V4's GNSS update intervals in seconds (GNSS.h presets). */
export const GNSS_INTERVALS = [0, 60, 300, 900, 3600] as const;
/** UTC-12:00 and UTC+14:00 in quarter-hours (Utilities.h TZ_OFFSET_QH_*). */
export const UTC_OFFSET_MIN = -48;
export const UTC_OFFSET_MAX = 56;
/** The Messenger name: what the board's menu takes (MSNGR_TEXT_ENTRY_MAX_LEN). */
export const MESSENGER_NAME_MAX = 140;

/** "UTC+05:30" for 22 quarter-hours. */
export const formatUtcOffset = (quarterHours: number): string => {
  const minutes = Math.abs(quarterHours) * 15;
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const rest = String(minutes % 60).padStart(2, "0");
  return `UTC${quarterHours < 0 ? "−" : "+"}${hours}:${rest}`;
};

export const NO_FORK_SETTINGS: ForkSettings = {
  urns: null,
  transport: null,
  messengerName: null,
  gnss: null,
  gnssInterval: null,
  utcOffset: null,
};

/**
 * A CMD_FORK_SETTINGS READ reply: [0x00, version, then key, length, value
 * for each setting the board has]. Unknown keys are skipped; null for
 * anything that is not such a reply.
 */
export const parseForkSettings = (payload: Uint8Array): ForkSettings | null => {
  if (payload.length < 2 || payload[0] !== 0x00) return null;
  const read: ForkSettings = { ...NO_FORK_SETTINGS };
  let at = 2;
  while (at + 2 <= payload.length) {
    const key = payload[at];
    const length = payload[at + 1];
    const value = payload.subarray(at + 2, at + 2 + length);
    if (value.length < length) return null;
    at += 2 + length;
    if (key === FS_KEY.urns && length === 1) read.urns = value[0] === 1;
    else if (key === FS_KEY.transport && length === 1)
      read.transport = value[0] === 1;
    else if (key === FS_KEY.gnss && length === 1) read.gnss = value[0] === 1;
    else if (key === FS_KEY.gnssInterval && length === 4)
      read.gnssInterval = readUint32(value);
    else if (key === FS_KEY.utcOffset && length === 1)
      read.utcOffset = (value[0] << 24) >> 24;
    else if (key === FS_KEY.messengerName && length > 0)
      read.messengerName = text.decode(value);
  }
  return read;
};

const readUint32 = (bytes: Uint8Array) =>
  ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;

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
  fork: ForkSettings | null = null,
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
    ...(fork ?? NO_FORK_SETTINGS),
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
  | "wifiPasswordLong"
  | "gnssInterval"
  | "utcOffset"
  | "messengerNameMissing"
  | "messengerNameLong"
  | "messengerNameChars";

/** Control characters and line breaks: the board takes printable text only. */
const hasControlCharacter = (value: string) =>
  [...value].some((char) => char.charCodeAt(0) < 0x20 || char === "\u007f");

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
  if (
    change.gnssInterval !== null &&
    !(GNSS_INTERVALS as readonly number[]).includes(change.gnssInterval)
  )
    problems.push("gnssInterval");
  if (
    change.utcOffset !== null &&
    !(
      Number.isInteger(change.utcOffset) &&
      change.utcOffset >= UTC_OFFSET_MIN &&
      change.utcOffset <= UTC_OFFSET_MAX
    )
  )
    problems.push("utcOffset");
  if (change.messengerName !== null) {
    if (change.messengerName.trim().length === 0)
      problems.push("messengerNameMissing");
    if (byteLength(change.messengerName) > MESSENGER_NAME_MAX)
      problems.push("messengerNameLong");
    if (hasControlCharacter(change.messengerName))
      problems.push("messengerNameChars");
  }
  return problems;
};

/**
 * The CMD_FORK_SETTINGS WRITE payload for the menu-only settings that
 * differ (both known), or null when none does.
 */
const forkSettingsWrite = (
  current: BoardSettings,
  change: BoardSettingsChange,
): Uint8Array | null => {
  const out: number[] = [FORK_SETTINGS_WRITE];
  const differs = <K extends keyof ForkSettings>(key: K) =>
    change[key] !== null &&
    current[key] !== null &&
    change[key] !== current[key];
  const flag = (key: "urns" | "transport" | "gnss") => {
    if (differs(key)) out.push(FS_KEY[key], 1, change[key] ? 1 : 0);
  };
  flag("urns");
  flag("transport");
  flag("gnss");
  if (differs("gnssInterval")) {
    const seconds = change.gnssInterval ?? 0;
    out.push(
      FS_KEY.gnssInterval,
      4,
      (seconds >>> 24) & 0xff,
      (seconds >>> 16) & 0xff,
      (seconds >>> 8) & 0xff,
      seconds & 0xff,
    );
  }
  if (differs("utcOffset"))
    out.push(FS_KEY.utcOffset, 1, (change.utcOffset ?? 0) & 0xff);
  if (differs("messengerName")) {
    const name = encoder.encode(change.messengerName ?? "");
    out.push(FS_KEY.messengerName, name.length, ...name);
  }
  return out.length > 1 ? new Uint8Array(out) : null;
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
   * not restart, so the site restarts the board itself. So does a
   * CMD_FORK_SETTINGS write that turns URNS or Transport on or off.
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
  // The menu-only settings go in one frame; it restarts the board when URNS
  // or Transport changes (ForkSettings.h), as the menu's Save & Exit does.
  const fork = forkSettingsWrite(current, change);
  const forkRestarts =
    (change.urns !== null && change.urns !== current.urns) ||
    (change.transport !== null && change.transport !== current.transport);
  if (fork && !forkRestarts) live.push([CMD_FORK_SETTINGS, fork]);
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
  if (fork && forkRestarts) restarting.push([CMD_FORK_SETTINGS, fork]);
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
    urns: pick("urns"),
    transport: pick("transport"),
    messengerName: pick("messengerName"),
    gnss: pick("gnss"),
    gnssInterval: pick("gnssInterval"),
    utcOffset: pick("utcOffset"),
  };
};

/** The settings `change` should leave on the board, to compare with a read-back. */
export const expectedBoardSettings = (
  current: BoardSettings,
  change: BoardSettingsChange,
): BoardSettings => {
  const { wifiPassword, ...rest } = change;
  const keep = <K extends keyof ForkSettings>(key: K) =>
    change[key] !== null && current[key] !== null ? change[key] : current[key];
  return {
    ...rest,
    displayRotation: change.displayRotation ?? current.displayRotation,
    wifiPasswordSet:
      wifiPassword === null ? current.wifiPasswordSet : wifiPassword.length > 0,
    urns: keep("urns"),
    transport: keep("transport"),
    messengerName: keep("messengerName"),
    gnss: keep("gnss"),
    gnssInterval: keep("gnssInterval"),
    utcOffset: keep("utcOffset"),
  };
};

/** The names of the settings that differ; empty when the board kept them all. */
export const differingSettings = (
  wanted: BoardSettings,
  actual: BoardSettings,
): Array<keyof BoardSettings> =>
  (Object.keys(wanted) as Array<keyof BoardSettings>).filter(
    (key) =>
      wanted[key] !== actual[key] &&
      // The name lives on the URNS partition: with URNS off the board has
      // none to show, and one never asked for (URNS was off) is whatever
      // the board has.
      !(
        key === "messengerName" &&
        (wanted.urns === false || wanted.messengerName === null)
      ),
  );
