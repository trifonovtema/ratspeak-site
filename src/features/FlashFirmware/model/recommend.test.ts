import { describe, expect, it } from "vitest";

import type { BoardProbe } from "@/entities/RnodeBoard";

import { recommendMode } from "./recommend.ts";

const HASH = "ab".repeat(32);

const working: BoardProbe = {
  answered: true,
  firmware: { version: "1.85", build: 1 },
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
  it("updates a board that runs RNode firmware with device info", () => {
    expect(recommendMode(working, HASH)).toEqual({
      mode: "update",
      reason: "otherFirmware",
    });
  });

  it("says when the board runs this release already", () => {
    expect(
      recommendMode({ ...working, runningHash: HASH }, HASH.toUpperCase()),
    ).toEqual({ mode: "update", reason: "sameFirmware" });
  });

  it("installs fresh on a board that does not answer", () => {
    expect(
      recommendMode(
        { ...working, answered: false, deviceInfo: null, runningHash: null },
        HASH,
      ),
    ).toEqual({ mode: "fresh", reason: "noAnswer" });
  });

  it("installs fresh without device info, or with a damaged one", () => {
    expect(
      recommendMode({ ...working, deviceInfo: { state: "missing" } }, HASH)
        .reason,
    ).toBe("deviceInfoMissing");
    expect(
      recommendMode(
        {
          ...working,
          deviceInfo: { state: "invalid", product: 1, model: 2 },
        },
        HASH,
      ),
    ).toEqual({ mode: "fresh", reason: "deviceInfoInvalid" });
  });

  it("recommends nothing for another board model", () => {
    expect(
      recommendMode({ ...working, isHeltecV4: false, boardModel: 0x10 }, HASH),
    ).toEqual({ mode: null, reason: "otherBoard" });
  });

  it("keeps to an update when the device info could not be read", () => {
    expect(recommendMode({ ...working, deviceInfo: null }, HASH).mode).toBe(
      "update",
    );
  });
});
