import { isSha256Hex } from "@/shared/lib/bytes.ts";
import { isVersionText } from "@/shared/lib/forkVersion.ts";

import type {
  AppPlatform,
  AppRelease,
  FirmwareFile,
  FirmwareFileRole,
  FirmwareRelease,
  ReleaseAsset,
  ReleaseManifest,
} from "./types.ts";

/*
 * Where each image goes, as in the firmware fork's ratspeak/tools/flash.sh
 * (write-flash 0x0 bootloader 0x8000 partitions 0xe000 boot_app0 0x10000
 * firmware). A manifest that says otherwise is refused: a wrong address
 * would leave the board unbootable.
 */
export const FIRMWARE_LAYOUT: Record<FirmwareFileRole, number> = {
  bootloader: 0x0,
  partitions: 0x8000,
  boot_app0: 0xe000,
  app: 0x10000,
};
/** app0 in partitions/heltec32v4pa_urns_ble.csv. */
export const APP_PARTITION_SIZE = 0x300000;

const ROLES = Object.keys(FIRMWARE_LAYOUT) as FirmwareFileRole[];
const PLATFORMS: AppPlatform[] = ["android", "macos"];

export type ParseResult =
  | { ok: true; manifest: ReleaseManifest }
  | { ok: false; errors: string[] };

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const isPositiveInt = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value > 0;

/** "0x8000" or 32768. */
export const parseOffset = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) {
    return value;
  }
  if (typeof value === "string" && /^0x[0-9a-fA-F]+$/.test(value)) {
    return parseInt(value.slice(2), 16);
  }
  return null;
};

const resolveUrl = (value: string, base: string): string | null => {
  try {
    return new URL(value, base).href;
  } catch {
    return null;
  }
};

const parseFile = (
  raw: unknown,
  path: string,
  base: string,
  errors: string[],
): ReleaseAsset | null => {
  if (!isObject(raw)) {
    errors.push(`${path} is not an object`);
    return null;
  }
  const start = errors.length;
  if (!isNonEmptyString(raw.url)) errors.push(`${path}.url is missing`);
  if (!isPositiveInt(raw.size))
    errors.push(`${path}.size is not a positive integer`);
  if (!isSha256Hex(raw.sha256))
    errors.push(`${path}.sha256 is not 64 lowercase hex digits`);
  if (errors.length > start) return null;
  const url = resolveUrl(raw.url as string, base);
  if (!url) {
    errors.push(`${path}.url is not a URL`);
    return null;
  }
  const name = isNonEmptyString(raw.name)
    ? raw.name
    : decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "");
  const asset: ReleaseAsset = {
    name,
    url,
    size: raw.size as number,
    sha256: raw.sha256 as string,
  };
  if (raw.mirror !== undefined) {
    if (typeof raw.mirror !== "string" || !/^https:\/\//.test(raw.mirror)) {
      errors.push(`${path}.mirror is not an https URL`);
      return null;
    }
    asset.mirror = raw.mirror;
  }
  return asset;
};

/** Optional (older manifests have none); when present, 1-32 printable characters. */
const readForkVersionField = (
  raw: unknown,
  path: string,
  errors: string[],
): string | null => {
  if (raw === undefined || raw === null) return null;
  if (isVersionText(raw)) return raw;
  errors.push(`${path}.forkVersion is not 1-32 printable characters`);
  return null;
};

const parseFirmware = (
  raw: unknown,
  base: string,
  errors: string[],
): FirmwareRelease | null => {
  if (raw === null || raw === undefined) return null;
  if (!isObject(raw)) {
    errors.push("firmware is not an object");
    return null;
  }
  const start = errors.length;
  for (const key of ["env", "chip", "version", "commit"] as const) {
    if (!isNonEmptyString(raw[key])) errors.push(`firmware.${key} is missing`);
  }
  if (!isPositiveInt(raw.baudRate))
    errors.push("firmware.baudRate is not a positive integer");
  if (!isSha256Hex(raw.appHash))
    errors.push("firmware.appHash is not 64 lowercase hex digits");
  if (!Array.isArray(raw.files)) {
    errors.push("firmware.files is not a list");
    return null;
  }

  const files: FirmwareFile[] = [];
  raw.files.forEach((entry: unknown, index) => {
    const path = `firmware.files[${index}]`;
    const file = parseFile(entry, path, base, errors);
    if (!file || !isObject(entry)) return;
    const role = entry.role as FirmwareFileRole;
    if (!ROLES.includes(role)) {
      errors.push(`${path}.role must be one of ${ROLES.join(", ")}`);
      return;
    }
    const offset = parseOffset(entry.offset);
    if (offset !== FIRMWARE_LAYOUT[role]) {
      errors.push(
        `${path}: ${role} must be written at 0x${FIRMWARE_LAYOUT[role].toString(16)}`,
      );
      return;
    }
    files.push({ ...file, role, offset });
  });

  for (const role of ROLES) {
    const count = files.filter((file) => file.role === role).length;
    if (count !== 1)
      errors.push(`firmware.files needs exactly one ${role} (has ${count})`);
  }
  files.sort((a, b) => a.offset - b.offset);
  files.forEach((file, index) => {
    const end = file.offset + file.size;
    const limit =
      file.role === "app"
        ? FIRMWARE_LAYOUT.app + APP_PARTITION_SIZE
        : files[index + 1]?.offset;
    if (limit !== undefined && end > limit) {
      errors.push(
        `firmware.files: ${file.role} (${file.size} bytes) does not fit before 0x${limit.toString(16)}`,
      );
    }
  });

  const forkVersion = readForkVersionField(raw.forkVersion, "firmware", errors);
  const source = parseFile(raw.source, "firmware.source", base, errors);
  if (errors.length > start || !source) return null;
  return {
    env: raw.env as string,
    chip: raw.chip as string,
    version: raw.version as string,
    forkVersion,
    commit: raw.commit as string,
    baudRate: raw.baudRate as number,
    appHash: raw.appHash as string,
    files,
    source,
  };
};

const parseNotices = (
  raw: unknown,
  base: string,
  errors: string[],
): ReleaseAsset[] => {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    errors.push("notices is not a list");
    return [];
  }
  return raw.flatMap((entry: unknown, index) => {
    const file = parseFile(entry, `notices[${index}]`, base, errors);
    return file ? [file] : [];
  });
};

const parseApps = (
  raw: unknown,
  base: string,
  errors: string[],
): AppRelease[] => {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    errors.push("apps is not a list");
    return [];
  }
  const apps: AppRelease[] = [];
  raw.forEach((entry: unknown, index) => {
    const path = `apps[${index}]`;
    const file = parseFile(entry, path, base, errors);
    if (!file || !isObject(entry)) return;
    if (!PLATFORMS.includes(entry.platform as AppPlatform)) {
      errors.push(`${path}.platform must be one of ${PLATFORMS.join(", ")}`);
      return;
    }
    if (!isNonEmptyString(entry.version)) {
      errors.push(`${path}.version is missing`);
      return;
    }
    const variant = entry.variant === "debug" ? "debug" : "release";
    apps.push({
      ...file,
      platform: entry.platform as AppPlatform,
      version: entry.version,
      forkVersion: readForkVersionField(entry.forkVersion, path, errors),
      variant,
    });
  });
  return apps;
};

/** Validates a manifest.json and resolves its URLs against manifestUrl. */
export const parseManifest = (
  raw: unknown,
  manifestUrl: string,
): ParseResult => {
  const errors: string[] = [];
  if (!isObject(raw))
    return { ok: false, errors: ["manifest is not an object"] };
  if (raw.schema !== 1) errors.push("schema must be 1");
  if (!isNonEmptyString(raw.version)) errors.push("version is missing");
  if (!isNonEmptyString(raw.date) || Number.isNaN(Date.parse(raw.date))) {
    errors.push("date is not an ISO 8601 date");
  }
  const firmware = parseFirmware(raw.firmware, manifestUrl, errors);
  const apps = parseApps(raw.apps, manifestUrl, errors);
  const notices = parseNotices(raw.notices, manifestUrl, errors);
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    manifest: {
      schema: 1,
      version: raw.version as string,
      date: raw.date as string,
      firmware,
      apps,
      notices,
    },
  };
};

export type IndexResult =
  | { ok: true; version: string; manifestUrl: string }
  | { ok: false; errors: string[] };

/**
 * latest.json: `{ "schema": 1, "version": "v2026.12.13", "manifest": "v2026.12.13/manifest.json" }`,
 * the manifest URL relative to the index (as release.sh writes it) or absolute.
 */
export const parseReleaseIndex = (
  raw: unknown,
  indexUrl: string,
): IndexResult => {
  if (!isObject(raw))
    return { ok: false, errors: ["latest.json is not an object"] };
  const errors: string[] = [];
  if (raw.schema !== 1) errors.push("latest.json: schema must be 1");
  if (!isNonEmptyString(raw.version))
    errors.push("latest.json: version is missing");
  const manifestUrl = isNonEmptyString(raw.manifest)
    ? resolveUrl(raw.manifest, indexUrl)
    : null;
  if (!manifestUrl) errors.push("latest.json: manifest is not a URL");
  if (errors.length > 0 || !manifestUrl) return { ok: false, errors };
  return { ok: true, version: raw.version as string, manifestUrl };
};
