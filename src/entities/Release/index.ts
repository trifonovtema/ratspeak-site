export type {
  AppPlatform,
  AppRelease,
  FirmwareFile,
  FirmwareFileRole,
  FirmwareRelease,
  ReleaseAsset,
  ReleaseManifest,
} from "./model/types.ts";
export {
  APP_PARTITION_SIZE,
  FIRMWARE_LAYOUT,
  parseManifest,
} from "./model/parseManifest.ts";
export {
  appHashBytes,
  downloadVerified,
  fetchManifest,
  manifestUrl,
  ReleaseError,
  verifyAppImageHash,
  type ReleaseErrorKind,
} from "./model/download.ts";
export { useRelease, type ReleaseState } from "./model/useRelease.ts";
