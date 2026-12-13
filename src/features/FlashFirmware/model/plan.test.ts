import { describe, expect, it } from "vitest";

import type { FirmwareRelease } from "@/entities/Release";

import { buildFlashPlan } from "./plan.ts";

const file = (
  role: "bootloader" | "partitions" | "boot_app0" | "app",
  offset: number,
) => ({
  role,
  name: `${role}.bin`,
  url: `https://x/${role}.bin`,
  offset,
  size: 10,
  sha256: "a".repeat(64),
});

const firmware: FirmwareRelease = {
  env: "heltec32v4pa_urns",
  chip: "ESP32-S3",
  version: "1.86",
  forkVersion: "1.86-tema.2",
  commit: "804fed3",
  baudRate: 921600,
  appHash: "b".repeat(64),
  files: [
    file("app", 0x10000),
    file("bootloader", 0),
    file("boot_app0", 0xe000),
    file("partitions", 0x8000),
  ],
  source: {
    name: "src.tar.gz",
    url: "https://x/src.tar.gz",
    size: 1,
    sha256: "c".repeat(64),
  },
};

describe("buildFlashPlan", () => {
  it("updates like make rs-flash: all four images, no erase", () => {
    const plan = buildFlashPlan(firmware, "update");
    expect(plan.eraseAll).toBe(false);
    expect(plan.images.map((f) => [f.role, f.offset])).toEqual([
      ["bootloader", 0x0],
      ["partitions", 0x8000],
      ["boot_app0", 0xe000],
      ["app", 0x10000],
    ]);
    expect(plan.steps).not.toContain("erase");
  });

  it("installs fresh like make rs-bootstrap: erase first", () => {
    const plan = buildFlashPlan(firmware, "fresh");
    expect(plan.eraseAll).toBe(true);
    expect(plan.steps).toEqual([
      "download",
      "connect",
      "erase",
      "write",
      "restart",
      "deviceInfo",
      "firmwareHash",
      "radio",
    ]);
  });
});
