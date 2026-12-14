import { describe, expect, it } from "vitest";

import { isActivePath } from "./isActivePath.ts";

describe("isActivePath", () => {
  it("marks the same path, in any case", () => {
    expect(isActivePath("/flash", "/flash")).toBe(true);
    expect(isActivePath("/Flash", "/flash")).toBe(true);
  });

  it("marks a path below the link unless it must end there", () => {
    expect(isActivePath("/flash/", "/flash")).toBe(true);
    expect(isActivePath("/flash/x", "/flash")).toBe(true);
    expect(isActivePath("/flash/x", "/flash", true)).toBe(false);
  });

  it("does not mark a path that only starts with the same letters", () => {
    expect(isActivePath("/flashy", "/flash")).toBe(false);
  });

  it("marks Home only on the home page when it must end there", () => {
    expect(isActivePath("/", "/", true)).toBe(true);
    expect(isActivePath("/flash", "/", true)).toBe(false);
  });
});
