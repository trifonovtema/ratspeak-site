import { compareForkVersions } from "@/shared/lib/forkVersion.ts";

import type { BoardProbe } from "./probe.ts";

/** What the site knows about the release on offer. */
export interface ReleaseBuild {
  /** The hash the release's app image carries. */
  appHash: string | null;
  /** Our build of it, e.g. "1.86-tema.2"; null for a manifest without one. */
  forkVersion: string | null;
}

/** The board's firmware against the release on offer. */
export type FirmwareBuild =
  /** It runs exactly this release (same app hash, or the same build of ours when there is no hash). */
  | { kind: "thisRelease" }
  /** One of our builds, older than the release. */
  | { kind: "olderBuild"; release: string }
  /** One of our builds, newer than the release (a test build, say). */
  | { kind: "newerBuild"; release: string }
  /** It does not answer CMD_FORK_VERSION: upstream firmware, or ours before tema.1. */
  | { kind: "notOurBuild" }
  /** Ours, but not comparable: another build with the same version, an odd version, or a release without one. */
  | { kind: "otherBuild" }
  /** The board did not answer at all. */
  | { kind: "unknown" };

/** The version to show for the board's firmware: our build when it says one, else RNode's. */
export const boardFirmwareVersion = (probe: BoardProbe): string | null =>
  probe.forkVersion ?? probe.firmware?.version ?? null;

export const compareFirmwareBuild = (
  probe: BoardProbe,
  release: ReleaseBuild,
): FirmwareBuild => {
  if (!probe.answered) return { kind: "unknown" };
  const hash = probe.runningHash;
  const releaseHash = release.appHash?.toLowerCase() ?? null;
  if (hash !== null && releaseHash !== null && hash === releaseHash)
    return { kind: "thisRelease" };
  if (probe.forkVersion === null) return { kind: "notOurBuild" };
  if (release.forkVersion === null) return { kind: "otherBuild" };
  const order = compareForkVersions(probe.forkVersion, release.forkVersion);
  if (order === null) return { kind: "otherBuild" };
  if (order < 0) return { kind: "olderBuild", release: release.forkVersion };
  if (order > 0) return { kind: "newerBuild", release: release.forkVersion };
  // Same version: the hash decides; without one, trust the version.
  return hash === null || releaseHash === null
    ? { kind: "thisRelease" }
    : { kind: "otherBuild" };
};
