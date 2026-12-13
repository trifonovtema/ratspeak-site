import { describe, expect, it } from "vitest";

import { formatBytes, formatOffset, formatRadio } from "./format.ts";

describe("format", () => {
  it("formats sizes for people", () => {
    expect(formatBytes(512, "en")).toBe("512 bytes");
    expect(formatBytes(22272, "en")).toBe("22.3 kB");
    expect(formatBytes(2720704, "en")).toBe("2.7 MB");
    expect(formatBytes(2720704, "ru")).toBe("2,7 МБ");
    expect(formatBytes(165_000_000, "en")).toBe("165 MB");
  });

  it("formats flash offsets like flash.sh", () => {
    expect(formatOffset(0x10000)).toBe("0x10000");
    expect(formatOffset(0)).toBe("0x0");
  });

  it("formats radio settings in the page's language", () => {
    const radio = {
      frequencyHz: 868_825_000,
      bandwidthHz: 125_000,
      spreadingFactor: 7,
      codingRate: 7,
      txPowerDbm: 14,
    };
    expect(formatRadio(radio, "en")).toEqual({
      frequency: "868.825",
      bandwidth: "125",
      sf: "7",
      cr: "4/7",
      power: "14",
    });
    expect(formatRadio(radio, "ru").frequency).toBe("868,825");
    expect(formatRadio({ ...radio, bandwidthHz: 62_500 }, "ru").bandwidth).toBe(
      "62,5",
    );
  });
});
