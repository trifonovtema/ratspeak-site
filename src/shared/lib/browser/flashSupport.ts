/*
 * Can this browser flash a board? Web Serial exists only in Chromium
 * browsers (Chrome, Edge, Opera...) on desktop, and like every powerful
 * API only in a secure context: https, or http://localhost while developing.
 */
export type FlashSupport =
  | { supported: true }
  | {
      supported: false;
      reason: "insecure-context" | "mobile" | "no-web-serial";
      browser: BrowserFamily;
    };

export type BrowserFamily = "firefox" | "safari" | "chromium" | "other";

export interface BrowserEnvironment {
  hasWebSerial: boolean;
  isSecureContext: boolean;
  userAgent: string;
}

export const detectBrowserFamily = (userAgent: string): BrowserFamily => {
  if (/Firefox\/|FxiOS\//.test(userAgent)) return "firefox";
  if (/Edg\/|OPR\/|Chrome\/|Chromium\/|CriOS\//.test(userAgent))
    return "chromium";
  if (/Safari\//.test(userAgent)) return "safari";
  return "other";
};

export const isMobileUserAgent = (userAgent: string): boolean =>
  /Android|iPhone|iPad|iPod|Mobile/.test(userAgent);

export const getFlashSupport = ({
  hasWebSerial,
  isSecureContext,
  userAgent,
}: BrowserEnvironment): FlashSupport => {
  const browser = detectBrowserFamily(userAgent);
  if (!isSecureContext) {
    return { supported: false, reason: "insecure-context", browser };
  }
  if (!hasWebSerial) {
    return {
      supported: false,
      reason: isMobileUserAgent(userAgent) ? "mobile" : "no-web-serial",
      browser,
    };
  }
  return { supported: true };
};
