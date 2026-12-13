export type FirmwareFileRole =
  | "bootloader"
  | "partitions"
  | "boot_app0"
  | "app";

/** A file offered for download: its URL is absolute. */
export interface ReleaseAsset {
  name: string;
  /** On the site's own server (resolved against the manifest's URL). */
  url: string;
  /** The same file as a GitHub Release asset, if published there. */
  mirror?: string;
  size: number;
  sha256: string;
}

export interface FirmwareFile extends ReleaseAsset {
  role: FirmwareFileRole;
  /** Flash address. */
  offset: number;
}

export interface FirmwareRelease {
  /** PlatformIO env the files were built from (heltec32v4pa_urns). */
  env: string;
  /** esptool chip name the images are for. */
  chip: string;
  /** Firmware version (MAJ_VERS.MIN_VERS in Config.h). */
  version: string;
  /** Commit of the firmware fork the build came from. */
  commit: string;
  baudRate: number;
  /**
   * SHA-256 the build appends to the app image (its last 32 bytes, the hash
   * of everything before them). Stored on the board after flashing: without
   * it the board fails its boot check (hw=0) and runs no radio.
   */
  appHash: string;
  /** Sorted by offset. */
  files: FirmwareFile[];
  /**
   * Source archive of exactly this build (`git archive` of the firmware
   * fork at `commit`). The firmware is GPLv3: whoever gets the binaries
   * gets the source with them.
   */
  source: ReleaseAsset;
}

export type AppPlatform = "android" | "macos";

export interface AppRelease extends ReleaseAsset {
  platform: AppPlatform;
  version: string;
  /** A debug build: for testing, larger and slower than a release build. */
  variant: "release" | "debug";
}

export interface ReleaseManifest {
  schema: 1;
  /** Release tag. */
  version: string;
  /** ISO 8601. */
  date: string;
  firmware: FirmwareRelease | null;
  apps: AppRelease[];
  /** License texts that must travel with the binaries (Ratspeak's). */
  notices: ReleaseAsset[];
}
