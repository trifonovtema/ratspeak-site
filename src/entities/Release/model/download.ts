import { fromHex, toHex } from "@/shared/lib/bytes.ts";
import { sha256Hex } from "@/shared/lib/sha256.ts";

import { parseManifest, parseReleaseIndex } from "./parseManifest.ts";
import type { ReleaseManifest } from "./types.ts";

export type ReleaseErrorKind =
  | "not-found"
  | "network"
  | "invalid-manifest"
  | "size-mismatch"
  | "checksum-mismatch"
  | "app-hash-mismatch";

export class ReleaseError extends Error {
  readonly kind: ReleaseErrorKind;
  readonly file?: string;
  constructor(kind: ReleaseErrorKind, message: string, file?: string) {
    super(message);
    this.name = "ReleaseError";
    this.kind = kind;
    this.file = file;
  }
}

type Fetch = typeof fetch;

const fetchJson = async (url: string, fetchImpl: Fetch): Promise<unknown> => {
  let response: Response;
  try {
    // Revalidate: latest.json changes with every release.
    response = await fetchImpl(url, { cache: "no-cache" });
  } catch (cause) {
    throw new ReleaseError("network", `${url}: ${String(cause)}`);
  }
  if (response.status === 404) throw new ReleaseError("not-found", url);
  if (!response.ok) {
    throw new ReleaseError("network", `${url}: HTTP ${response.status}`);
  }
  try {
    return await response.json();
  } catch {
    throw new ReleaseError("invalid-manifest", `${url} is not JSON`);
  }
};

/**
 * The current release: latest.json names the manifest (on GitHub, by a URL
 * pinned to the commit that added it), the manifest names everything else.
 * A ReleaseError with kind "not-found" when nothing is published yet.
 */
export const fetchRelease = async (
  indexUrl: string,
  fetchImpl: Fetch = fetch,
): Promise<ReleaseManifest> => {
  const absoluteIndexUrl = new URL(indexUrl, window.location.href).href;
  const index = parseReleaseIndex(
    await fetchJson(absoluteIndexUrl, fetchImpl),
    absoluteIndexUrl,
  );
  if (!index.ok) {
    throw new ReleaseError("invalid-manifest", index.errors.join("; "));
  }
  const parsed = parseManifest(
    await fetchJson(index.manifestUrl, fetchImpl),
    index.manifestUrl,
  );
  if (!parsed.ok) {
    throw new ReleaseError("invalid-manifest", parsed.errors.join("; "));
  }
  return parsed.manifest;
};

export interface DownloadableFile {
  name: string;
  url: string;
  size: number;
  sha256: string;
}

/** Downloads a file and refuses it unless its size and SHA-256 match the manifest. */
export const downloadVerified = async (
  file: DownloadableFile,
  fetchImpl: Fetch = fetch,
): Promise<Uint8Array> => {
  let response: Response;
  try {
    response = await fetchImpl(file.url, { cache: "no-cache" });
  } catch (cause) {
    throw new ReleaseError("network", String(cause), file.name);
  }
  if (!response.ok) {
    throw new ReleaseError(
      "network",
      `${file.url}: HTTP ${response.status}`,
      file.name,
    );
  }
  const data = new Uint8Array(await response.arrayBuffer());
  if (data.length !== file.size) {
    throw new ReleaseError(
      "size-mismatch",
      `${file.name}: ${data.length} bytes, expected ${file.size}`,
      file.name,
    );
  }
  const digest = await sha256Hex(data);
  if (digest !== file.sha256) {
    throw new ReleaseError(
      "checksum-mismatch",
      `${file.name}: sha256 ${digest}, expected ${file.sha256}`,
      file.name,
    );
  }
  return data;
};

/**
 * The app image carries the SHA-256 of everything before its last 32 bytes
 * in those bytes (the fork's partition_hashes script checks the same). It
 * must also be the hash the manifest says will be stored on the board.
 */
export const verifyAppImageHash = async (
  image: Uint8Array,
  expectedHex: string,
): Promise<void> => {
  if (image.length <= 32) {
    throw new ReleaseError("app-hash-mismatch", "app image is too short");
  }
  const embedded = toHex(image.subarray(image.length - 32));
  const computed = await sha256Hex(image.subarray(0, image.length - 32));
  if (embedded !== computed || embedded !== expectedHex) {
    throw new ReleaseError(
      "app-hash-mismatch",
      `embedded ${embedded}, computed ${computed}, manifest ${expectedHex}`,
    );
  }
};

export const appHashBytes = (hex: string): Uint8Array => fromHex(hex);
