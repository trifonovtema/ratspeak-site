import { describe, expect, it } from "vitest";

import type { BoardProbe } from "@/entities/RnodeBoard";

import { recommendMode } from "./recommend.ts";

const HASH = "ab".repeat(32);
const RELEASE = { appHash: HASH, forkVersion: "1.86-tema.2" };

const working: BoardProbe = {
  answered: true,
  firmware: { version: "1.86", build: 1 },
  forkVersion: "1.86-tema.1",
  boardModel: 0x3f,
  isHeltecV4: true,
  runningHash: "11".repeat(32),
  storedHash: "11".repeat(32),
  deviceInfo: {
    state: "valid",
    product: 0xc3,
    model: 0xc8,
    hwRevision: 1,
    serial: 1,
    madeAt: new Date(0),
  },
  radio: null,
};

describe("recommendMode", () => {
  it("updates an older build of ours, naming both builds", () => {
    expect(recommendMode(working, RELEASE)).toEqual({
      mode: "update",
      reason: "olderBuild",
      versions: { board: "1.86-tema.1", release: "1.86-tema.2" },
    });
  });

  it("says when the board runs this release already", () => {
    expect(
      recommendMode(
        { ...working, runningHash: HASH },
        { ...RELEASE, appHash: HASH.toUpperCase() },
      ),
    ).toEqual({ mode: "update", reason: "sameFirmware" });
  });

  it("updates firmware that is not ours, and says so", () => {
    expect(recommendMode({ ...working, forkVersion: null }, RELEASE)).toEqual({
      mode: "update",
      reason: "notOurBuild",
      versions: { board: "1.86", release: "1.86-tema.2" },
    });
  });

  it("goes back from a newer build of ours", () => {
    expect(
      recommendMode({ ...working, forkVersion: "1.86-tema.3" }, RELEASE).reason,
    ).toBe("newerBuild");
  });

  it("updates a build it cannot compare", () => {
    expect(
      recommendMode(working, { appHash: HASH, forkVersion: null }),
    ).toEqual({ mode: "update", reason: "otherFirmware" });
  });

  it("installs fresh on a board that does not answer", () => {
    expect(
      recommendMode(
        { ...working, answered: false, deviceInfo: null, runningHash: null },
        RELEASE,
      ),
    ).toEqual({ mode: "fresh", reason: "noAnswer" });
  });

  it("installs fresh without device info, or with a damaged one", () => {
    expect(
      recommendMode({ ...working, deviceInfo: { state: "missing" } }, RELEASE)
        .reason,
    ).toBe("deviceInfoMissing");
    expect(
      recommendMode(
        {
          ...working,
          deviceInfo: { state: "invalid", product: 1, model: 2 },
        },
        RELEASE,
      ),
    ).toEqual({ mode: "fresh", reason: "deviceInfoInvalid" });
  });

  it("recommends nothing for another board model", () => {
    expect(
      recommendMode(
        { ...working, isHeltecV4: false, boardModel: 0x10 },
        RELEASE,
      ),
    ).toEqual({ mode: null, reason: "otherBoard" });
  });

  it("keeps to an update when the device info could not be read", () => {
    expect(recommendMode({ ...working, deviceInfo: null }, RELEASE).mode).toBe(
      "update",
    );
  });
});
