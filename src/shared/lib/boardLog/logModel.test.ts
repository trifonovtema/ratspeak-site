import { describe, expect, it } from "vitest";

import {
  addLines,
  addOutput,
  emptyLog,
  formatLogText,
  formatLogTime,
  isLogEmpty,
  isProgressLine,
  maskMac,
  MAX_LOG_LINES,
  type LogState,
} from "./logModel.ts";

/** A local time on a fixed day, so the tests do not depend on the time zone. */
const at = (hours: number, minutes: number, seconds: number) =>
  new Date(2026, 11, 13, hours, minutes, seconds).getTime();

const texts = (state: LogState) => state.lines.map((line) => line.text);

describe("addOutput", () => {
  it("joins pieces into lines and keeps when the line started", () => {
    let state = addOutput(emptyLog, "Connecting...", at(9, 0, 1));
    expect(state.lines).toEqual([]);
    expect(state.pending).toEqual({ at: at(9, 0, 1), text: "Connecting..." });
    state = addOutput(state, "\n\r", at(9, 0, 4));
    expect(state.pending).toBeNull();
    expect(state.lines).toEqual([
      { id: 1, at: at(9, 0, 1), text: "Connecting...", level: "info" },
    ]);
  });

  it("splits a piece holding several lines, any newline, no blank lines", () => {
    const state = addOutput(
      emptyLog,
      "esptool.js\nSerial port WebSerial\r\n\r\nChip is ESP32-S3\rMAC",
      at(9, 0, 0),
    );
    expect(texts(state)).toEqual([
      "esptool.js",
      "Serial port WebSerial",
      "Chip is ESP32-S3",
    ]);
    expect(state.pending?.text).toBe("MAC");
  });

  it("collapses consecutive progress lines into one that updates", () => {
    let state = addOutput(emptyLog, "Compressed 4128 bytes to 3000...\n", 0);
    for (const [index, percent] of [25, 50, 75, 100].entries()) {
      state = addOutput(
        state,
        `Writing at 0x${(0x10000 + index * 0x400).toString(16)}... (${percent}%)\n`,
        at(9, 0, index),
      );
    }
    state = addOutput(state, "Wrote 4128 bytes at 0x10000\n", at(9, 0, 5));
    state = addOutput(state, "Writing at 0x0... (100%)\n", at(9, 0, 6));
    expect(texts(state)).toEqual([
      "Compressed 4128 bytes to 3000...",
      "Writing at 0x10c00... (100%)",
      "Wrote 4128 bytes at 0x10000",
      "Writing at 0x0... (100%)",
    ]);
    // The updated line keeps its id (and React key) and takes the newest time.
    expect(state.lines[1]).toMatchObject({ id: 2, at: at(9, 0, 3) });
  });
});

describe("addLines", () => {
  it("ends waiting output before a line of the site's own", () => {
    let state = addOutput(emptyLog, "Connecting...", at(9, 0, 0));
    state = addLines(state, "Flash failed", "error", at(9, 0, 9));
    expect(state.pending).toBeNull();
    expect(state.lines.map(({ text, level }) => [text, level])).toEqual([
      ["Connecting...", "info"],
      ["Flash failed", "error"],
    ]);
  });

  it("splits a text with newlines into lines", () => {
    expect(texts(addLines(emptyLog, "one\ntwo\n", "info", 0))).toEqual([
      "one",
      "two",
    ]);
  });

  it("does not fold an error into a progress line", () => {
    let state = addLines(emptyLog, "Writing at 0x0... (5%)", "info", 0);
    state = addLines(state, "Writing at 0x0... (6%)", "error", 0);
    expect(state.lines).toHaveLength(2);
  });
});

describe("the cap", () => {
  it(`keeps the last ${MAX_LOG_LINES} lines and counts the dropped ones`, () => {
    let state = emptyLog;
    for (let index = 1; index <= MAX_LOG_LINES + 25; index += 1)
      state = addLines(state, `line ${index}`, "info", 0);
    expect(state.lines).toHaveLength(MAX_LOG_LINES);
    expect(state.dropped).toBe(25);
    expect(state.lines[0].text).toBe("line 26");
    expect(state.lines.at(-1)?.text).toBe(`line ${MAX_LOG_LINES + 25}`);
    expect(formatLogText(state).split("\n")[0]).toBe(
      "... 25 earlier lines dropped",
    );
  });
});

describe("text form", () => {
  it("stamps each line with the local time and marks errors", () => {
    let state = addLines(emptyLog, "Port picked", "info", at(9, 5, 7));
    state = addLines(state, "No answer", "error", at(14, 0, 59));
    state = addOutput(state, "Connecting...", at(23, 59, 0));
    expect(formatLogText(state)).toBe(
      [
        "[09:05:07] Port picked",
        "[14:00:59] ERROR No answer",
        "[23:59:00] Connecting...",
      ].join("\n"),
    );
  });

  it("formats times with two digits each", () => {
    expect(formatLogTime(at(0, 1, 2))).toBe("00:01:02");
  });

  it("knows an empty log", () => {
    expect(isLogEmpty(emptyLog)).toBe(true);
    expect(isLogEmpty(addOutput(emptyLog, "x", 0))).toBe(false);
  });
});

describe("maskMac", () => {
  it("keeps only the maker part of a MAC address", () => {
    expect(maskMac("MAC: 48:ca:43:12:34:56")).toBe("MAC: 48:ca:43:xx:xx:xx");
    expect(maskMac("mac 48-CA-43-AB-CD-EF.")).toBe("mac 48-CA-43-xx-xx-xx.");
    // Hashes and addresses are not MACs.
    expect(maskMac("Flash md5: 0123456789abcdef0123456789abcdef")).toBe(
      "Flash md5: 0123456789abcdef0123456789abcdef",
    );
    expect(maskMac("Writing at 0x10000... (25%)")).toBe(
      "Writing at 0x10000... (25%)",
    );
  });

  it("masks esptool's MAC line in the log and in its text form", () => {
    let state = addOutput(emptyLog, "MAC: 48:ca:43:12:34:56\n", 0);
    state = addOutput(state, "MAC: 48:ca:43:", 0);
    state = addOutput(state, "65:43:21", 0);
    expect(texts(state)).toEqual(["MAC: 48:ca:43:xx:xx:xx"]);
    const text = formatLogText(state);
    expect(text).not.toMatch(/12:34:56|65:43:21/);
    expect(text).toContain("MAC: 48:ca:43:xx:xx:xx");
  });
});

describe("isProgressLine", () => {
  it("matches esptool-js's block lines only", () => {
    expect(isProgressLine("Writing at 0x10000... (25%)")).toBe(true);
    expect(isProgressLine("Writing at 0x8000... (100 %)")).toBe(true);
    expect(isProgressLine("Wrote 4128 bytes at 0x10000")).toBe(false);
    expect(isProgressLine("Writing the images")).toBe(false);
  });
});
