/*
 * The settings only the board's menu sets on firmware before 1.86-tema.2,
 * and what the menu only shows: CMD_FORK_SETTINGS (rnode-urns
 * RNode_Firmware/ForkSettings.h, ratspeak/README.md "Protocol:
 * CMD_FORK_SETTINGS"). One table, FORK_FIELDS, says how each setting is
 * read, written and checked.
 */

import { FORK_SETTINGS_WRITE } from "./protocol.ts";

type FieldType = "bool" | "u8" | "u16" | "u32" | "i8" | "text" | "presets";

interface FieldSpec {
  /** ForkSettings.h's FS_KEY_*. */
  key: number;
  type: FieldType;
  /** Saving a change restarts the board (a boot-only setting). */
  restarts?: boolean;
  /** Reported, never written: set up on the board itself. */
  readOnly?: boolean;
  /** A file on the URNS partition: the board has it only while URNS runs. */
  needsUrns?: boolean;
}

/** Every menu-only setting, in the order the form shows them. */
export const FORK_FIELDS = {
  urns: { key: 0x01, type: "bool", restarts: true },
  transport: { key: 0x02, type: "bool", restarts: true },
  linkMtuDiscovery: { key: 0x08, type: "bool", restarts: true },
  remoteManagement: { key: 0x09, type: "bool", restarts: true },
  probeDestination: { key: 0x0a, type: "bool", restarts: true },
  discoverable: { key: 0x0b, type: "bool", needsUrns: true },
  pinProtection: { key: 0x0c, type: "bool", readOnly: true },
  stampAutoMine: { key: 0x10, type: "bool" },
  stampEnforce: { key: 0x11, type: "bool" },
  stampDestinations: { key: 0x12, type: "bool" },
  stampPathRequests: { key: 0x13, type: "bool" },
  stampDestinationValue: { key: 0x14, type: "u16" },
  stampDestinationCost: { key: 0x15, type: "u16" },
  stampPathRequestValue: { key: 0x16, type: "u16" },
  stampPathRequestCost: { key: 0x17, type: "u16" },
  stampLinkRequestCost: { key: 0x18, type: "u16" },
  messengerName: { key: 0x07, type: "text", needsUrns: true },
  messageRetries: { key: 0x20, type: "u8" },
  messageRetryDelay: { key: 0x21, type: "u8" },
  announceAtStart: { key: 0x22, type: "bool" },
  announceInterval: { key: 0x23, type: "u32" },
  propagateOnFail: { key: 0x24, type: "bool" },
  syncInterval: { key: 0x25, type: "u32" },
  syncLimit: { key: 0x26, type: "u8" },
  requiredStampCost: { key: 0x27, type: "u16" },
  presets: { key: 0x28, type: "presets", needsUrns: true },
  gnss: { key: 0x03, type: "bool" },
  gnssInterval: { key: 0x04, type: "u32" },
  utcOffset: { key: 0x06, type: "i8" },
  ntpAtBoot: { key: 0x3a, type: "bool" },
  btLegacyPairing: { key: 0x30, type: "bool" },
  btJustWorks: { key: 0x31, type: "bool" },
  btAutoStart: { key: 0x32, type: "bool" },
  btBatteryService: { key: 0x33, type: "bool" },
  radioAutoStart: { key: 0x38, type: "bool" },
  wardrive: { key: 0x39, type: "bool" },
} as const satisfies Record<string, FieldSpec>;

export type ForkField = keyof typeof FORK_FIELDS;
type ValueOf<T extends FieldType> = T extends "bool"
  ? boolean
  : T extends "text" | "presets"
    ? string
    : number;

/**
 * null: the board does not report it (firmware without the command, a
 * board without the feature, or a URNS file while URNS is off).
 * Stamp values and costs are in hundredths. The preset messages are one
 * per line.
 */
export type ForkSettings = {
  -readonly [K in ForkField]: ValueOf<(typeof FORK_FIELDS)[K]["type"]> | null;
};

export const FORK_SETTING_KEYS = Object.keys(FORK_FIELDS) as ForkField[];

export const NO_FORK_SETTINGS = Object.fromEntries(
  FORK_SETTING_KEYS.map((field) => [field, null]),
) as ForkSettings;

/**
 * The Heltec V4's GNSS update intervals in seconds (GNSS.h presets). Other
 * boards offer other lists (their READ key 0x05); this site serves the V4.
 */
export const GNSS_INTERVALS = [0, 60, 300, 900, 3600] as const;
/** The Messenger's auto-announce and sync intervals (Messenger.h presets), seconds. */
export const ANNOUNCE_INTERVALS = [
  0, 900, 1200, 1800, 3600, 7200, 10800, 21600, 43200,
] as const;
export const SYNC_INTERVALS = [
  0, 900, 1800, 3600, 7200, 21600, 43200, 86400,
] as const;
/** UTC-12:00 and UTC+14:00 in quarter-hours (Utilities.h TZ_OFFSET_QH_*). */
export const UTC_OFFSET_MIN = -48;
export const UTC_OFFSET_MAX = 56;
/** The Messenger name: what the board's menu takes (MSNGR_TEXT_ENTRY_MAX_LEN). */
export const MESSENGER_NAME_MAX = 140;
export const MESSAGE_RETRIES_MAX = 5;
export const MESSAGE_RETRY_DELAY_MIN = 1;
export const MESSAGE_RETRY_DELAY_MAX = 60;
export const SYNC_LIMIT_MAX = 254;
/** Stamp values and costs, in hundredths: the menu's 0.05 steps. */
export const STAMP_STEP = 5;
export const STAMP_VALUE_MAX = 4000;
export const REQUIRED_STAMP_COST_MAX = 3200;
export const PRESETS_MAX = 5;
export const PRESET_MAX = 31;

export const STAMP_FIELDS = [
  "stampDestinationValue",
  "stampDestinationCost",
  "stampPathRequestValue",
  "stampPathRequestCost",
  "stampLinkRequestCost",
] as const satisfies ReadonlyArray<ForkField>;

/** "UTC+05:30" for 22 quarter-hours. */
export const formatUtcOffset = (quarterHours: number): string => {
  const minutes = Math.abs(quarterHours) * 15;
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const rest = String(minutes % 60).padStart(2, "0");
  return `UTC${quarterHours < 0 ? "−" : "+"}${hours}:${rest}`;
};

const decoder = new TextDecoder("utf-8");
const encoder = new TextEncoder();

const readUint = (bytes: Uint8Array) =>
  bytes.reduce((value, byte) => value * 256 + byte, 0);

const decodePresets = (value: Uint8Array): string | null => {
  const lines: string[] = [];
  let at = 1;
  for (let i = 0; i < value[0]; i += 1) {
    const length = value[at];
    if (length === undefined || at + 1 + length > value.length) return null;
    lines.push(decoder.decode(value.subarray(at + 1, at + 1 + length)));
    at += 1 + length;
  }
  return lines.join("\n");
};

const decode = (type: FieldType, value: Uint8Array) => {
  switch (type) {
    case "bool":
      return value.length === 1 ? value[0] === 1 : null;
    case "u8":
      return value.length === 1 ? value[0] : null;
    case "u16":
      return value.length === 2 ? readUint(value) : null;
    case "u32":
      return value.length === 4 ? readUint(value) : null;
    case "i8":
      return value.length === 1 ? (value[0] << 24) >> 24 : null;
    case "text":
      return value.length > 0 ? decoder.decode(value) : null;
    case "presets":
      return value.length > 0 ? decodePresets(value) : null;
  }
};

const FIELD_BY_KEY = new Map<number, ForkField>(
  FORK_SETTING_KEYS.map((field) => [FORK_FIELDS[field].key, field]),
);

/** The setting a TLV key carries, as named here; undefined for an unknown key. */
export const forkFieldOfKey = (key: number): ForkField | undefined =>
  FIELD_BY_KEY.get(key);

/** [key, length, value] TLVs from `start`; null when one is cut off. */
const readTlvs = (
  payload: Uint8Array,
  start: number,
): Array<[number, Uint8Array]> | null => {
  const items: Array<[number, Uint8Array]> = [];
  let at = start;
  while (at + 2 <= payload.length) {
    const length = payload[at + 1];
    const value = payload.subarray(at + 2, at + 2 + length);
    if (value.length < length) return null;
    items.push([payload[at], value]);
    at += 2 + length;
  }
  return items;
};

/**
 * A READ reply: [0x00, version, TLV...]. Unknown keys are skipped; null
 * for anything that is not such a reply.
 */
export const parseForkSettings = (payload: Uint8Array): ForkSettings | null => {
  if (payload.length < 2 || payload[0] !== 0x00) return null;
  const items = readTlvs(payload, 2);
  if (!items) return null;
  const read: Record<string, unknown> = { ...NO_FORK_SETTINGS };
  for (const [key, value] of items) {
    const field = FIELD_BY_KEY.get(key);
    if (field) read[field] = decode(FORK_FIELDS[field].type, value);
  }
  return read as ForkSettings;
};

/** The preset messages as the board stores them: no blank lines. */
export const presetLines = (presets: string): string[] =>
  presets.split("\n").filter((line) => line.trim() !== "");

const encode = (type: FieldType, value: boolean | number | string) => {
  switch (type) {
    case "bool":
      return [value ? 1 : 0];
    case "u8":
    case "i8":
      return [Number(value) & 0xff];
    case "u16":
      return [(Number(value) >>> 8) & 0xff, Number(value) & 0xff];
    case "u32": {
      const n = Number(value);
      return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
    }
    case "text":
      return [...encoder.encode(String(value))];
    case "presets": {
      const lines = presetLines(String(value));
      return [
        lines.length,
        ...lines.flatMap((line) => {
          const bytes = encoder.encode(line);
          return [bytes.length, ...bytes];
        }),
      ];
    }
  }
};

const same = (field: ForkField, a: unknown, b: unknown) =>
  field === "presets" && typeof a === "string" && typeof b === "string"
    ? presetLines(a).join("\n") === presetLines(b).join("\n")
    : a === b;

/** The menu-only settings `change` sets to something new (both known). */
export const changedForkFields = (
  current: ForkSettings,
  change: ForkSettings,
): ForkField[] =>
  FORK_SETTING_KEYS.filter((field) => {
    const spec: FieldSpec = FORK_FIELDS[field];
    return (
      !spec.readOnly &&
      change[field] !== null &&
      current[field] !== null &&
      !same(field, change[field], current[field])
    );
  });

/** The WRITE payload for what changed, or null when nothing did. */
export const forkSettingsWrite = (
  current: ForkSettings,
  change: ForkSettings,
): Uint8Array | null => {
  const fields = changedForkFields(current, change);
  if (fields.length === 0) return null;
  return new Uint8Array([
    FORK_SETTINGS_WRITE,
    ...fields.flatMap((field) => {
      const bytes = encode(FORK_FIELDS[field].type, change[field]!);
      return [FORK_FIELDS[field].key, bytes.length, ...bytes];
    }),
  ]);
};

/** Saving `change` restarts the board: a boot-only setting changed. */
export const forkWriteRestarts = (
  current: ForkSettings,
  change: ForkSettings,
): boolean =>
  changedForkFields(current, change).some((field) => {
    const spec: FieldSpec = FORK_FIELDS[field];
    return spec.restarts === true;
  }) ||
  // Transport going off takes Probe Destination with it (a restart).
  (change.transport === false && current.probeDestination === true);

/** What the board keeps of `change`, as a read-back should show it. */
export const expectedForkSettings = (
  current: ForkSettings,
  change: ForkSettings,
): ForkSettings => {
  // Only the fork fields: `current` may be a whole BoardSettings.
  const out = Object.fromEntries(
    FORK_SETTING_KEYS.map((field) => [field, current[field]]),
  ) as ForkSettings;
  for (const field of changedForkFields(current, change)) {
    (out as Record<ForkField, unknown>)[field] =
      field === "presets"
        ? presetLines(String(change.presets)).join("\n")
        : change[field];
  }
  if (out.transport === false && out.probeDestination !== null)
    out.probeDestination = false;
  return out;
};

/** A field the read-back may not show: a URNS file with URNS off or not asked for. */
export const forkFieldHidden = (
  field: string,
  wanted: ForkSettings,
): boolean => {
  const spec = (FORK_FIELDS as Record<string, FieldSpec>)[field];
  return (
    spec?.needsUrns === true &&
    (wanted.urns === false || wanted[field as ForkField] === null)
  );
};

export type ForkSettingsProblem =
  | "gnssInterval"
  | "utcOffset"
  | "messengerNameMissing"
  | "messengerNameLong"
  | "messengerNameChars"
  | "probeNeedsTransport"
  | "messageRetries"
  | "messageRetryDelay"
  | "announceInterval"
  | "syncInterval"
  | "syncLimit"
  | "requiredStampCost"
  | (typeof STAMP_FIELDS)[number]
  | "presetsTooMany"
  | "presetsLong"
  | "presetsChars";

const byteLength = (value: string) => encoder.encode(value).length;
/** Control characters and line breaks: the board takes printable text only. */
const hasControlCharacter = (value: string) =>
  [...value].some((char) => char.charCodeAt(0) < 0x20 || char === "\u007f");
const inRange = (value: number, min: number, max: number) =>
  Number.isInteger(value) && value >= min && value <= max;
const isStamp = (value: number, max: number) =>
  inRange(value, 0, max) && value % STAMP_STEP === 0;

/** What the board would refuse in `change`, checked as ForkSettings.h does. */
/**
 * What is wrong with `change`. Given `current` (what the board has), only
 * the settings that differ from it count: a value the board reports that
 * this site would not send (set some other way) blocks nothing, since
 * only changed settings are written.
 */
export const forkSettingsProblems = (
  change: ForkSettings,
  current?: ForkSettings,
): ForkSettingsProblem[] => {
  const problems: ForkSettingsProblem[] = [];
  const oneOf = (value: number | null, list: readonly number[]) =>
    value === null || list.includes(value);
  if (!oneOf(change.gnssInterval, GNSS_INTERVALS))
    problems.push("gnssInterval");
  if (
    change.utcOffset !== null &&
    !inRange(change.utcOffset, UTC_OFFSET_MIN, UTC_OFFSET_MAX)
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
  if (change.probeDestination === true && change.transport === false)
    problems.push("probeNeedsTransport");
  if (
    change.messageRetries !== null &&
    !inRange(change.messageRetries, 0, MESSAGE_RETRIES_MAX)
  )
    problems.push("messageRetries");
  if (
    change.messageRetryDelay !== null &&
    !inRange(
      change.messageRetryDelay,
      MESSAGE_RETRY_DELAY_MIN,
      MESSAGE_RETRY_DELAY_MAX,
    )
  )
    problems.push("messageRetryDelay");
  if (!oneOf(change.announceInterval, ANNOUNCE_INTERVALS))
    problems.push("announceInterval");
  if (!oneOf(change.syncInterval, SYNC_INTERVALS))
    problems.push("syncInterval");
  if (
    change.syncLimit !== null &&
    !inRange(change.syncLimit, 0, SYNC_LIMIT_MAX)
  )
    problems.push("syncLimit");
  if (
    change.requiredStampCost !== null &&
    !isStamp(change.requiredStampCost, REQUIRED_STAMP_COST_MAX)
  )
    problems.push("requiredStampCost");
  for (const field of STAMP_FIELDS) {
    const value = change[field];
    if (value !== null && !isStamp(value, STAMP_VALUE_MAX))
      problems.push(field);
  }
  if (change.presets !== null) {
    const lines = presetLines(change.presets);
    if (lines.length > PRESETS_MAX) problems.push("presetsTooMany");
    if (lines.some((line) => byteLength(line) > PRESET_MAX))
      problems.push("presetsLong");
    if (lines.some((line) => hasControlCharacter(line)))
      problems.push("presetsChars");
  }
  if (!current) return problems;
  const changed = new Set<ForkField>(changedForkFields(current, change));
  return problems.filter((problem) =>
    problem === "probeNeedsTransport"
      ? changed.has("probeDestination") || changed.has("transport")
      : changed.has(PROBLEM_FIELD[problem] ?? (problem as ForkField)),
  );
};

/** The setting behind a problem whose name is not the setting's own. */
const PROBLEM_FIELD: Partial<Record<ForkSettingsProblem, ForkField>> = {
  messengerNameMissing: "messengerName",
  messengerNameLong: "messengerName",
  messengerNameChars: "messengerName",
  presetsTooMany: "presets",
  presetsLong: "presets",
  presetsChars: "presets",
};

/** ACTION codes (ForkSettings.h FS_ACT_*). */
export const FORK_ACTIONS = {
  syncNtp: 0x01,
  syncGnss: 0x02,
  clearRadio: 0x03,
} as const;
export type ForkAction = keyof typeof FORK_ACTIONS;
/** The action's result: 0 is done; FORK_ACTION_UNSUPPORTED when the board has no such action. */
export const FORK_ACTION_UNSUPPORTED = 0xff;

/** What the board's menu only shows (CMD_FORK_SETTINGS STATUS). */
export interface BoardStatus {
  uptimeSeconds: number | null;
  cpuTemperature: number | null;
  batteryPercent: number | null;
  heapFree: number | null;
  psramFree: number | null;
  gnssFix: boolean | null;
  gnssSatellites: number | null;
  position: { latitude: number; longitude: number; altitude: number } | null;
  paths: number | null;
  /** The board's clock, UTC milliseconds; null until it is set. */
  time: number | null;
}

const int32 = (bytes: Uint8Array, at: number) =>
  new DataView(bytes.buffer, bytes.byteOffset + at, 4).getInt32(0);

/** A STATUS reply: [0x03, TLV...]; null for anything else. */
export const parseBoardStatus = (payload: Uint8Array): BoardStatus | null => {
  if (payload.length < 1 || payload[0] !== 0x03) return null;
  const items = readTlvs(payload, 1);
  if (!items) return null;
  const status: BoardStatus = {
    uptimeSeconds: null,
    cpuTemperature: null,
    batteryPercent: null,
    heapFree: null,
    psramFree: null,
    gnssFix: null,
    gnssSatellites: null,
    position: null,
    paths: null,
    time: null,
  };
  for (const [key, value] of items) {
    if (key === 0x01 && value.length === 4)
      status.uptimeSeconds = readUint(value);
    else if (key === 0x02 && value.length === 2)
      status.cpuTemperature = ((readUint(value) << 16) >> 16) / 10;
    else if (key === 0x03 && value.length === 1)
      status.batteryPercent = value[0];
    else if (key === 0x04 && value.length === 4)
      status.heapFree = readUint(value);
    else if (key === 0x05 && value.length === 4)
      status.psramFree = readUint(value);
    else if (key === 0x06 && value.length === 1)
      status.gnssFix = value[0] === 1;
    else if (key === 0x07 && value.length === 1)
      status.gnssSatellites = value[0];
    else if (key === 0x08 && value.length === 12)
      status.position = {
        latitude: int32(value, 0) / 1e7,
        longitude: int32(value, 4) / 1e7,
        altitude: int32(value, 8),
      };
    else if (key === 0x09 && value.length === 2) status.paths = readUint(value);
    else if (key === 0x0a && value.length === 4)
      status.time = readUint(value) * 1000;
  }
  return status;
};
