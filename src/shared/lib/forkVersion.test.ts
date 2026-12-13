import { describe, expect, it } from "vitest";

import {
  compareForkVersions,
  formatRnodeVersion,
  isVersionText,
  parseForkVersion,
} from "./forkVersion.ts";

describe("fork versions", () => {
  it("accepts 1-32 printable ASCII characters", () => {
    expect(isVersionText("1.86-tema.1")).toBe(true);
    expect(isVersionText("x")).toBe(true);
    expect(isVersionText("")).toBe(false);
    expect(isVersionText("a".repeat(33))).toBe(false);
    expect(isVersionText("1.86\n")).toBe(false);
    expect(isVersionText("1.86-тема.1")).toBe(false);
    expect(isVersionText(186)).toBe(false);
  });

  it("reads our firmware and app versions", () => {
    expect(parseForkVersion("1.86-tema.12")).toEqual([1, 86, 0, 12]);
    expect(parseForkVersion("1.1.1-tema.1")).toEqual([1, 1, 1, 1]);
    expect(parseForkVersion("1.86")).toBeNull();
    expect(parseForkVersion("1.86-custom")).toBeNull();
  });

  it("orders builds by version, then by our number", () => {
    expect(compareForkVersions("1.86-tema.1", "1.86-tema.2")).toBeLessThan(0);
    expect(compareForkVersions("1.86-tema.10", "1.86-tema.9")).toBeGreaterThan(
      0,
    );
    expect(compareForkVersions("1.85-tema.7", "1.86-tema.1")).toBeLessThan(0);
    expect(compareForkVersions("1.86-tema.2", "1.86-tema.2")).toBe(0);
    expect(compareForkVersions("1.86-custom", "1.86-tema.2")).toBeNull();
  });

  it("prints the minor version with two digits", () => {
    expect(formatRnodeVersion(1, 86)).toBe("1.86");
    expect(formatRnodeVersion(1, 5)).toBe("1.05");
  });
});
