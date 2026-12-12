import { describe, expect, it } from "vitest";

import { detectBrowserFamily, getFlashSupport } from "./flashSupport.ts";

const UA = {
  chromeMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  edgeWin:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0",
  firefox:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:140.0) Gecko/20100101 Firefox/140.0",
  safari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
};

describe("detectBrowserFamily", () => {
  it.each([
    [UA.chromeMac, "chromium"],
    [UA.edgeWin, "chromium"],
    [UA.firefox, "firefox"],
    [UA.safari, "safari"],
    ["curl/8", "other"],
  ])("%s is %s", (ua, family) => {
    expect(detectBrowserFamily(ua)).toBe(family);
  });
});

describe("getFlashSupport", () => {
  it("supports desktop Chromium with Web Serial in a secure context", () => {
    expect(
      getFlashSupport({
        hasWebSerial: true,
        isSecureContext: true,
        userAgent: UA.chromeMac,
      }),
    ).toEqual({ supported: true });
  });

  it("explains an insecure context first, even with Web Serial missing", () => {
    expect(
      getFlashSupport({
        hasWebSerial: false,
        isSecureContext: false,
        userAgent: UA.chromeMac,
      }),
    ).toMatchObject({ supported: false, reason: "insecure-context" });
  });

  it("names the browser that lacks Web Serial", () => {
    expect(
      getFlashSupport({
        hasWebSerial: false,
        isSecureContext: true,
        userAgent: UA.firefox,
      }),
    ).toEqual({
      supported: false,
      reason: "no-web-serial",
      browser: "firefox",
    });
  });

  it("tells phones to use a computer", () => {
    expect(
      getFlashSupport({
        hasWebSerial: false,
        isSecureContext: true,
        userAgent: UA.iphone,
      }),
    ).toEqual({ supported: false, reason: "mobile", browser: "safari" });
  });
});
