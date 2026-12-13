import { describe, expect, it } from "vitest";

import {
  boardFirmwareVersion,
  compareFirmwareBuild,
  type ReleaseBuild,
} from "./firmwareBuild.ts";
import { NO_ANSWER, type BoardProbe } from "./probe.ts";

const RELEASE_HASH = "ab".repeat(32);
const release: ReleaseBuild = {
  appHash: RELEASE_HASH,
  forkVersion: "1.86-tema.2",
};
const board = (overrides: Partial<BoardProbe>): BoardProbe => ({
  ...NO_ANSWER,
  answered: true,
  firmware: { version: "1.86", build: null },
  runningHash: "cd".repeat(32),
  ...overrides,
});

describe("firmware build", () => {
  it("knows this release by its hash", () => {
    expect(
      compareFirmwareBuild(
        board({ runningHash: RELEASE_HASH, forkVersion: "1.86-tema.2" }),
        release,
      ),
    ).toEqual({ kind: "thisRelease" });
  });

  it("tells older and newer builds of ours", () => {
    expect(
      compareFirmwareBuild(board({ forkVersion: "1.86-tema.1" }), release),
    ).toEqual({ kind: "olderBuild", release: "1.86-tema.2" });
    expect(
      compareFirmwareBuild(board({ forkVersion: "1.86-tema.3" }), release),
    ).toEqual({ kind: "newerBuild", release: "1.86-tema.2" });
  });

  it("calls a silent board not ours", () => {
    expect(compareFirmwareBuild(board({ forkVersion: null }), release)).toEqual(
      { kind: "notOurBuild" },
    );
  });

  it("does not guess when versions cannot be compared", () => {
    // Same version, another hash: a local or debug build.
    expect(
      compareFirmwareBuild(board({ forkVersion: "1.86-tema.2" }), release),
    ).toEqual({ kind: "otherBuild" });
    expect(
      compareFirmwareBuild(board({ forkVersion: "1.86-custom" }), release),
    ).toEqual({ kind: "otherBuild" });
    expect(
      compareFirmwareBuild(board({ forkVersion: "1.86-tema.1" }), {
        appHash: RELEASE_HASH,
        forkVersion: null,
      }),
    ).toEqual({ kind: "otherBuild" });
  });

  it("trusts the version when the board gives no hash", () => {
    expect(
      compareFirmwareBuild(
        board({ forkVersion: "1.86-tema.2", runningHash: null }),
        release,
      ),
    ).toEqual({ kind: "thisRelease" });
  });

  it("has nothing to say about a board that did not answer", () => {
    expect(compareFirmwareBuild(NO_ANSWER, release)).toEqual({
      kind: "unknown",
    });
  });

  it("shows our build's version first, else RNode's", () => {
    expect(boardFirmwareVersion(board({ forkVersion: "1.86-tema.1" }))).toBe(
      "1.86-tema.1",
    );
    expect(boardFirmwareVersion(board({ forkVersion: null }))).toBe("1.86");
    expect(boardFirmwareVersion(NO_ANSWER)).toBeNull();
  });
});
