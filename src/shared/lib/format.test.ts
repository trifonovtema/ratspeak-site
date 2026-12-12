import { describe, expect, it } from "vitest";

import { formatBytes, formatOffset } from "./format.ts";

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
});
