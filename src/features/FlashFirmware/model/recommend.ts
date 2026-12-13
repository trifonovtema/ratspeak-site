import {
  boardFirmwareVersion,
  compareFirmwareBuild,
  type BoardProbe,
  type ReleaseBuild,
} from "@/entities/RnodeBoard";

import type { FlashMode } from "./plan.ts";

export type RecommendReason =
  /** The board runs this release already: an update re-checks it and keeps everything. */
  | "sameFirmware"
  /** An older build of ours: an update brings it to this release. */
  | "olderBuild"
  /** A newer build of ours than the release (a test build): an update goes back. */
  | "newerBuild"
  /**
   * RNode firmware that does not say it is ours (upstream URNS, or ours
   * before tema.1). With device info in place an update is enough: it
   * keeps the settings and pairings.
   */
  | "notOurBuild"
  /** Another build of ours that cannot be compared: an update replaces it. */
  | "otherFirmware"
  /** No answer over USB: blank, other firmware, or an app holds it. */
  | "noAnswer"
  /**
   * It answers, but reports another board model (e.g. a Heltec V3 running
   * its own RNode firmware): this firmware is not for it, so nothing is
   * recommended or preselected.
   */
  | "otherBoard"
  /** It answers, but has no device info: a fresh install sets the board up whole. */
  | "deviceInfoMissing"
  /** Its device info is damaged and locked: only an erase clears it. */
  | "deviceInfoInvalid";

export interface Recommendation {
  /** null: do not flash this board; any choice needs an explicit confirmation. */
  mode: FlashMode | null;
  reason: RecommendReason;
  /** For the explanation: the board's build and the release's. */
  versions?: { board: string; release: string | null };
}

/** Which way to flash this board, and why, from what it said when connected. */
export const recommendMode = (
  probe: BoardProbe,
  release: ReleaseBuild,
): Recommendation => {
  if (!probe.answered) return { mode: "fresh", reason: "noAnswer" };
  if (probe.isHeltecV4 === false) return { mode: null, reason: "otherBoard" };
  if (probe.deviceInfo?.state === "invalid")
    return { mode: "fresh", reason: "deviceInfoInvalid" };
  if (probe.deviceInfo?.state === "missing")
    return { mode: "fresh", reason: "deviceInfoMissing" };
  const build = compareFirmwareBuild(probe, release);
  const versions = {
    board: boardFirmwareVersion(probe) ?? "?",
    release: release.forkVersion,
  };
  switch (build.kind) {
    case "thisRelease":
      return { mode: "update", reason: "sameFirmware" };
    case "olderBuild":
    case "newerBuild":
    case "notOurBuild":
      return { mode: "update", reason: build.kind, versions };
    default:
      return { mode: "update", reason: "otherFirmware" };
  }
};
