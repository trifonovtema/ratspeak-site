import { describe, expect, it } from "vitest";

import { BoardLogStore } from "@/shared/lib/boardLog";

import { buildLogFile, logFileName, utcOffset } from "./logFile.ts";

const savedAt = new Date(2026, 11, 13, 9, 5, 7);

describe("logFileName", () => {
  it("names the file after the local time it was saved", () => {
    expect(logFileName(savedAt)).toBe("ratspeak-flash-log-20261213-090507.txt");
  });
});

describe("utcOffset", () => {
  it("writes the time zone as UTC±HH:MM", () => {
    expect(utcOffset(savedAt)).toMatch(/^UTC[+-]\d{2}:\d{2}$/);
  });
});

describe("buildLogFile", () => {
  it("puts where it came from above the lines", () => {
    const store = new BoardLogStore(() =>
      new Date(2026, 11, 13, 9, 5, 1).getTime(),
    );
    store.line("Port picked: USB 0x303a:0x1001");
    store.error("Flash failed");
    const text = buildLogFile(
      store.getSnapshot(),
      {
        release: "v1.2.0",
        firmware: "1.86-tema.2 (RNode 1.86, commit 804fed3)",
        site: "https://lora.example.org",
        userAgent: "Mozilla/5.0 Test",
      },
      savedAt,
    );
    expect(text.split("\n")).toEqual([
      "Ratspeak LoRa: flash page log",
      `Saved: 2026-12-13 09:05:07 (${utcOffset(savedAt)})`,
      "Site: https://lora.example.org",
      "Release: v1.2.0",
      "Firmware: 1.86-tema.2 (RNode 1.86, commit 804fed3)",
      "Browser: Mozilla/5.0 Test",
      "",
      "[09:05:01] Port picked: USB 0x303a:0x1001",
      "[09:05:01] ERROR Flash failed",
      "",
    ]);
  });

  it("says when no release was loaded", () => {
    const text = buildLogFile(
      new BoardLogStore().getSnapshot(),
      { release: null, firmware: null, site: "x", userAgent: "y" },
      savedAt,
    );
    expect(text).toContain("Release: none loaded");
    expect(text).toContain("Firmware: none");
  });
});
