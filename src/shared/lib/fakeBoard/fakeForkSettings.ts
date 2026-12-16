import { readUint32BE, uint32BE } from "../bytes.ts";

/*
 * The fake firmware's CMD_FORK_SETTINGS READ and WRITE, the way rnode-urns
 * RNode_Firmware/ForkSettings.h answers them: the same keys, encodings,
 * checks (every TLV before anything changes), status codes and restarts.
 */

export interface FakeForkSettings {
  urns: boolean;
  transport: boolean;
  linkMtuDiscovery: boolean;
  remoteManagement: boolean;
  probeDestination: boolean;
  discoverable: boolean;
  pinProtection: boolean;
  stampAutoMine: boolean;
  stampEnforce: boolean;
  stampDestinations: boolean;
  stampPathRequests: boolean;
  /** Stamp values and costs in hundredths. */
  stampDestinationValue: number;
  stampDestinationCost: number;
  stampPathRequestValue: number;
  stampPathRequestCost: number;
  stampLinkRequestCost: number;
  messengerName: string;
  messageRetries: number;
  messageRetryDelay: number;
  announceAtStart: boolean;
  announceIntervalS: number;
  propagateOnFail: boolean;
  syncIntervalS: number;
  syncLimit: number;
  requiredStampCost: number;
  presets: string[];
  gnss: boolean;
  gnssIntervalS: number;
  /** Quarter-hours. */
  utcOffset: number;
  ntpAtBoot: boolean;
  btLegacyPairing: boolean;
  btJustWorks: boolean;
  btAutoStart: boolean;
  btBatteryService: boolean;
  radioAutoStart: boolean;
  wardrive: boolean;
}

/** A Heltec V4 with the firmware's defaults (URNS.h, Messenger.h, ROM.h). */
export const DEFAULT_FORK_SETTINGS: FakeForkSettings = {
  urns: true,
  transport: false,
  linkMtuDiscovery: true,
  remoteManagement: true,
  probeDestination: false,
  discoverable: false,
  pinProtection: false,
  stampAutoMine: true,
  stampEnforce: true,
  stampDestinations: true,
  stampPathRequests: true,
  stampDestinationValue: 2500,
  stampDestinationCost: 2350,
  stampPathRequestValue: 1580,
  stampPathRequestCost: 1580,
  stampLinkRequestCost: 1250,
  messengerName: "RNode 1A2B",
  messageRetries: 3,
  messageRetryDelay: 10,
  announceAtStart: true,
  announceIntervalS: 0,
  propagateOnFail: false,
  syncIntervalS: 0,
  syncLimit: 0,
  requiredStampCost: 0,
  presets: ["Hi", "Bye", "SOS"],
  gnss: true,
  gnssIntervalS: 300,
  utcOffset: 12,
  ntpAtBoot: false,
  btLegacyPairing: false,
  btJustWorks: false,
  btAutoStart: false,
  btBatteryService: true,
  radioAutoStart: true,
  wardrive: false,
};

/** GNSS.h's and Messenger.h's presets on the Heltec V4. */
const GNSS_INTERVALS = [0, 60, 300, 900, 3600];
const ANNOUNCE_INTERVALS = [
  0, 900, 1200, 1800, 3600, 7200, 10800, 21600, 43200,
];
const SYNC_INTERVALS = [0, 900, 1800, 3600, 7200, 21600, 43200, 86400];

const OK = 0x00;
const BAD_VALUE = 0x01;
const UNSUPPORTED = 0x02;
const UNAVAILABLE = 0x03;
const BAD_FRAME = 0x04;

type Kind = "bool" | "u8" | "u16" | "u32" | "i8" | "text" | "presets";
type Field = keyof FakeForkSettings;

interface Key {
  key: number;
  field: Field;
  kind: Kind;
  restarts?: boolean;
  readOnly?: boolean;
  /** A file on the URNS partition: only while URNS runs. */
  needsUrns?: boolean;
  /** The value's range; the frame's length and shape are checked by kind. */
  ok?: (value: number) => boolean;
}

const range = (min: number, max: number) => (v: number) => v >= min && v <= max;
const stamp = (max: number) => (v: number) => v <= max && v % 5 === 0;

/** In the order ForkSettings.h's fs_read() sends them. */
const KEYS: Key[] = [
  { key: 0x01, field: "urns", kind: "bool", restarts: true },
  { key: 0x02, field: "transport", kind: "bool", restarts: true },
  { key: 0x03, field: "gnss", kind: "bool" },
  {
    key: 0x04,
    field: "gnssIntervalS",
    kind: "u32",
    ok: (v) => GNSS_INTERVALS.includes(v),
  },
  { key: 0x06, field: "utcOffset", kind: "i8", ok: range(-48, 56) },
  { key: 0x08, field: "linkMtuDiscovery", kind: "bool", restarts: true },
  { key: 0x09, field: "remoteManagement", kind: "bool", restarts: true },
  { key: 0x0a, field: "probeDestination", kind: "bool", restarts: true },
  { key: 0x0c, field: "pinProtection", kind: "bool", readOnly: true },
  { key: 0x10, field: "stampAutoMine", kind: "bool" },
  { key: 0x11, field: "stampEnforce", kind: "bool" },
  { key: 0x12, field: "stampDestinations", kind: "bool" },
  { key: 0x13, field: "stampPathRequests", kind: "bool" },
  { key: 0x14, field: "stampDestinationValue", kind: "u16", ok: stamp(4000) },
  { key: 0x15, field: "stampDestinationCost", kind: "u16", ok: stamp(4000) },
  { key: 0x16, field: "stampPathRequestValue", kind: "u16", ok: stamp(4000) },
  { key: 0x17, field: "stampPathRequestCost", kind: "u16", ok: stamp(4000) },
  { key: 0x18, field: "stampLinkRequestCost", kind: "u16", ok: stamp(4000) },
  { key: 0x20, field: "messageRetries", kind: "u8", ok: range(0, 5) },
  { key: 0x21, field: "messageRetryDelay", kind: "u8", ok: range(1, 60) },
  { key: 0x22, field: "announceAtStart", kind: "bool" },
  {
    key: 0x23,
    field: "announceIntervalS",
    kind: "u32",
    ok: (v) => ANNOUNCE_INTERVALS.includes(v),
  },
  { key: 0x24, field: "propagateOnFail", kind: "bool" },
  {
    key: 0x25,
    field: "syncIntervalS",
    kind: "u32",
    ok: (v) => SYNC_INTERVALS.includes(v),
  },
  { key: 0x26, field: "syncLimit", kind: "u8", ok: range(0, 254) },
  { key: 0x27, field: "requiredStampCost", kind: "u16", ok: stamp(3200) },
  { key: 0x07, field: "messengerName", kind: "text", needsUrns: true },
  { key: 0x0b, field: "discoverable", kind: "bool", needsUrns: true },
  { key: 0x28, field: "presets", kind: "presets", needsUrns: true },
  { key: 0x30, field: "btLegacyPairing", kind: "bool" },
  { key: 0x31, field: "btJustWorks", kind: "bool" },
  { key: 0x32, field: "btAutoStart", kind: "bool" },
  { key: 0x33, field: "btBatteryService", kind: "bool" },
  { key: 0x38, field: "radioAutoStart", kind: "bool" },
  { key: 0x39, field: "wardrive", kind: "bool" },
  { key: 0x3a, field: "ntpAtBoot", kind: "bool" },
];
const BY_KEY = new Map(KEYS.map((spec) => [spec.key, spec]));

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const encode = (spec: Key, fork: FakeForkSettings): number[] => {
  const value = fork[spec.field];
  switch (spec.kind) {
    case "bool":
      return [value ? 1 : 0];
    case "u8":
    case "i8":
      return [Number(value) & 0xff];
    case "u16":
      return [(Number(value) >>> 8) & 0xff, Number(value) & 0xff];
    case "u32":
      return [...uint32BE(Number(value))];
    case "text":
      return [...encoder.encode(String(value))];
    case "presets":
      return [
        fork.presets.length,
        ...fork.presets.flatMap((line) => {
          const bytes = encoder.encode(line);
          return [bytes.length, ...bytes];
        }),
      ];
  }
};

/** The READ reply: [0x00, version, TLV...]. */
export const forkReadReply = (fork: FakeForkSettings): number[] => {
  const out = [0x00, 0x01];
  for (const spec of KEYS) {
    if (spec.needsUrns && !fork.urns) continue;
    const value = encode(spec, fork);
    out.push(spec.key, value.length, ...value);
    // GNSS_CHOICES (READ only) follows the interval.
    if (spec.key === 0x04)
      out.push(
        0x05,
        4 * GNSS_INTERVALS.length,
        ...GNSS_INTERVALS.flatMap((s) => [...uint32BE(s)]),
      );
  }
  return out;
};

const printable = (v: Uint8Array, max: number) =>
  v.length >= 1 && v.length <= max && v.every((b) => b >= 0x20 && b !== 0x7f);

const presetsOk = (v: Uint8Array) => {
  if (v.length < 1 || v[0] > 5) return false;
  let at = 1;
  for (let i = 0; i < v[0]; i += 1) {
    if (at >= v.length || at + 1 + v[at] > v.length) return false;
    if (!printable(v.subarray(at + 1, at + 1 + v[at]), 31)) return false;
    at += 1 + v[at];
  }
  return at === v.length;
};

const decode = (kind: Kind, v: Uint8Array): number | null => {
  switch (kind) {
    case "bool":
      return v.length === 1 && v[0] <= 1 ? v[0] : null;
    case "u8":
      return v.length === 1 ? v[0] : null;
    case "i8":
      return v.length === 1 ? (v[0] << 24) >> 24 : null;
    case "u16":
      return v.length === 2 ? (v[0] << 8) | v[1] : null;
    case "u32":
      return v.length === 4 ? readUint32BE(v) : null;
    default:
      return null;
  }
};

/** fs_check(): the status a TLV would get. */
const check = (
  fork: FakeForkSettings,
  key: number,
  v: Uint8Array,
  transport: boolean,
): number => {
  const spec = BY_KEY.get(key);
  if (!spec || spec.readOnly) return UNSUPPORTED;
  if (spec.needsUrns && !fork.urns) return UNAVAILABLE;
  if (spec.kind === "text") return printable(v, 140) ? OK : BAD_VALUE;
  if (spec.kind === "presets") return presetsOk(v) ? OK : BAD_VALUE;
  const value = decode(spec.kind, v);
  if (value === null || (spec.ok && !spec.ok(value))) return BAD_VALUE;
  // Probe Destination without Transport crashes the node (Menu.h).
  if (key === 0x0a && value === 1 && !transport) return BAD_VALUE;
  return OK;
};

/**
 * A WRITE: checks every TLV, then saves them all. The reply is
 * [0x01, status, restart] or, on a bad TLV, [0x01, status, key].
 */
export const forkWrite = (
  fork: FakeForkSettings,
  payload: Uint8Array,
): { reply: number[]; restart: boolean } => {
  const items: Array<[number, Uint8Array]> = [];
  let transport = fork.transport;
  for (let at = 1; at < payload.length; ) {
    const length = payload[at + 1];
    if (at + 2 > payload.length || at + 2 + length > payload.length)
      return { reply: [0x01, BAD_FRAME, 0], restart: false };
    const value = payload.subarray(at + 2, at + 2 + length);
    if (payload[at] === 0x02 && length === 1) transport = value[0] === 1;
    items.push([payload[at], value]);
    at += 2 + length;
  }
  for (const [key, value] of items) {
    const status = check(fork, key, value, transport);
    if (status !== OK) return { reply: [0x01, status, key], restart: false };
  }
  let restart = false;
  const record = fork as unknown as Record<Field, unknown>;
  for (const [key, v] of items) {
    const spec = BY_KEY.get(key)!;
    let value: unknown;
    if (spec.kind === "text") value = decoder.decode(v);
    else if (spec.kind === "presets") {
      const lines: string[] = [];
      for (let at = 1, i = 0; i < v[0]; i += 1) {
        lines.push(decoder.decode(v.subarray(at + 1, at + 1 + v[at])));
        at += 1 + v[at];
      }
      value = lines;
    } else {
      const n = decode(spec.kind, v)!;
      value = spec.kind === "bool" ? n === 1 : n;
    }
    if (spec.restarts && record[spec.field] !== value) restart = true;
    record[spec.field] = value;
  }
  // Probe Destination goes off with Transport, as in the menu.
  if (!fork.transport && fork.probeDestination) {
    fork.probeDestination = false;
    restart = true;
  }
  return { reply: [0x01, OK, restart ? 1 : 0], restart };
};
