import { formatLogText, type LogState } from "@/shared/lib/boardLog";

/**
 * What the saved log says about where it came from: the release and
 * firmware, the site, and the browser's user agent (the header also gives
 * the time zone's UTC offset). No name, e-mail or board serial, and the
 * lines carry only the maker part of the board's MAC (maskMac).
 */
export interface LogFileAbout {
  /** The release on offer, e.g. "v1.2.0". */
  release: string | null;
  /** Its firmware, e.g. "1.86-tema.2 (RNode 1.86, commit 804fed3)". */
  firmware: string | null;
  /** The page's origin, e.g. "https://lora.example.org". */
  site: string;
  userAgent: string;
}

const pad = (value: number) => String(value).padStart(2, "0");

const localDate = (at: Date) =>
  `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;

const localTime = (at: Date) =>
  `${pad(at.getHours())}:${pad(at.getMinutes())}:${pad(at.getSeconds())}`;

/** "UTC+03:00" for the browser's time zone at that moment. */
export const utcOffset = (at: Date): string => {
  const minutes = -at.getTimezoneOffset();
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
};

/** ratspeak-flash-log-20261213-090507.txt, in local time. */
export const logFileName = (at: Date): string =>
  `ratspeak-flash-log-${localDate(at).replaceAll("-", "")}-${localTime(at).replaceAll(":", "")}.txt`;

/**
 * The log as a text file for a bug report: a short header (when, which
 * release and firmware, which browser), then the lines. English, like the
 * lines themselves, so whoever reads the report can.
 */
export const buildLogFile = (
  state: LogState,
  about: LogFileAbout,
  savedAt: Date,
): string =>
  [
    "Ratspeak LoRa: flash page log",
    `Saved: ${localDate(savedAt)} ${localTime(savedAt)} (${utcOffset(savedAt)})`,
    `Site: ${about.site}`,
    `Release: ${about.release ?? "none loaded"}`,
    `Firmware: ${about.firmware ?? "none"}`,
    `Browser: ${about.userAgent}`,
    "",
    formatLogText(state),
    "",
  ].join("\n");

/** Hands `text` to the browser as a download named `name`. */
export const saveTextFile = (name: string, text: string) => {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Chrome reads the blob after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
