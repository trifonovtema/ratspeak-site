import type { BoardProbe } from "@/entities/RnodeBoard";

import type { FlashMode } from "./plan.ts";

export type RecommendReason =
  /** The board runs this release already: an update re-checks it and keeps everything. */
  | "sameFirmware"
  /** The board runs RNode firmware: an update keeps its settings and pairings. */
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
}

/** Which way to flash this board, and why, from what it said when connected. */
export const recommendMode = (
  probe: BoardProbe,
  releaseAppHash: string | null,
): Recommendation => {
  if (!probe.answered) return { mode: "fresh", reason: "noAnswer" };
  if (probe.isHeltecV4 === false) return { mode: null, reason: "otherBoard" };
  if (probe.deviceInfo?.state === "invalid")
    return { mode: "fresh", reason: "deviceInfoInvalid" };
  if (probe.deviceInfo?.state === "missing")
    return { mode: "fresh", reason: "deviceInfoMissing" };
  if (
    releaseAppHash !== null &&
    probe.runningHash === releaseAppHash.toLowerCase()
  )
    return { mode: "update", reason: "sameFirmware" };
  return { mode: "update", reason: "otherFirmware" };
};
