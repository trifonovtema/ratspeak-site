/*
 * The log of what the site does with the board: its own lines (what it
 * asked, what the board answered, what failed) and esptool's terminal
 * output, which comes in pieces (`write` without a newline, "\n\r" ends)
 * and repeats "Writing at 0x... (N %)" for every block. Pure functions;
 * the store (boardLogStore.ts) holds the state and the clock.
 */

export type LogLevel = "info" | "error";

export interface LogLine {
  /** Stable for React keys: a progress line keeps its id while it updates. */
  id: number;
  /** When the line was written (ms since the epoch); a progress line: its latest update. */
  at: number;
  text: string;
  level: LogLevel;
}

export interface LogState {
  lines: LogLine[];
  /** Lines dropped from the start to keep at most MAX_LOG_LINES. */
  dropped: number;
  /** Output still waiting for its newline (esptool's "Connecting..."); shown as the last line, through maskMac. */
  pending: { at: number; text: string } | null;
  nextId: number;
}

export const MAX_LOG_LINES = 400;

export const emptyLog: LogState = {
  lines: [],
  dropped: 0,
  pending: null,
  nextId: 1,
};

/** esptool-js's line for each block it writes: "Writing at 0x10000... (25%)". */
const PROGRESS = /^Writing at 0x[0-9a-f]+\.{3} \(\d{1,3} ?%\)$/i;

export const isProgressLine = (text: string): boolean => PROGRESS.test(text);

/** A MAC address: six hex pairs split by ":" or "-". */
const MAC = /\b((?:[0-9a-f]{2}[:-]){2}[0-9a-f]{2})(?:[:-][0-9a-f]{2}){3}\b/gi;

/**
 * Keeps a MAC address's maker part (OUI) only: esptool-js prints the
 * board's factory MAC ("MAC: 48:ca:43:12:34:56"), which identifies the
 * board for good and does not belong in a copied or saved log.
 */
export const maskMac = (text: string): string =>
  text.replace(MAC, (_, oui: string) => {
    const separator = oui[2];
    return [oui, "xx", "xx", "xx"].join(separator);
  });

/** Any newline ends a line: "\n", "\r\n", "\n\r" (esptool), "\r". */
const NEWLINES = /\r\n|\n\r|\n|\r/;

const push = <S extends LogState>(
  state: S,
  raw: string,
  level: LogLevel,
  at: number,
): S => {
  const text = maskMac(raw.trimEnd());
  // Blank lines carry nothing (esptool ends "Connecting..." with "\n\r").
  if (text.trim() === "") return state;
  const last = state.lines.at(-1);
  if (
    last &&
    level === "info" &&
    last.level === "info" &&
    isProgressLine(text) &&
    isProgressLine(last.text)
  ) {
    // The next block of the same image: one line that keeps updating.
    return {
      ...state,
      lines: [...state.lines.slice(0, -1), { ...last, text, at }],
    };
  }
  const lines = [...state.lines, { id: state.nextId, at, text, level }];
  const over = Math.max(0, lines.length - MAX_LOG_LINES);
  return {
    ...state,
    lines: over > 0 ? lines.slice(over) : lines,
    dropped: state.dropped + over,
    nextId: state.nextId + 1,
  };
};

/** Ends the waiting output as a line of its own (before another line, or at the end). */
const flushPending = <S extends LogState>(state: S): S => {
  if (!state.pending) return state;
  const { at, text } = state.pending;
  return push({ ...state, pending: null }, text, "info", at);
};

/** Whole lines (a newline inside splits them); output waiting for its newline is ended first. */
export const addLines = <S extends LogState>(
  state: S,
  text: string,
  level: LogLevel,
  at: number,
): S =>
  text
    .split(NEWLINES)
    .reduce((next, part) => push(next, part, level, at), flushPending(state));

/**
 * Terminal output as it comes: a piece without a newline waits for the
 * rest of its line (and keeps the time it started at).
 */
export const addOutput = <S extends LogState>(
  state: S,
  chunk: string,
  at: number,
): S => {
  if (chunk === "") return state;
  const start = state.pending?.at ?? at;
  const parts = `${state.pending?.text ?? ""}${chunk}`.split(NEWLINES);
  const rest = parts.pop() ?? "";
  let next: S = { ...state, pending: null };
  parts.forEach((part, index) => {
    next = push(next, part, "info", index === 0 ? start : at);
  });
  return {
    ...next,
    pending:
      rest === "" ? null : { at: parts.length > 0 ? at : start, text: rest },
  };
};

export const isLogEmpty = (state: LogState): boolean =>
  state.lines.length === 0 && state.pending === null && state.dropped === 0;

const pad = (value: number) => String(value).padStart(2, "0");

/** "09:05:07" in the browser's time zone. */
export const formatLogTime = (at: number): string => {
  const date = new Date(at);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

/** The lines as plain text, for copying and saving: "[09:05:07] text", errors marked. */
export const formatLogText = (state: LogState): string => {
  const rows = state.lines.map(
    ({ at, text, level }) =>
      `[${formatLogTime(at)}] ${level === "error" ? "ERROR " : ""}${text}`,
  );
  if (state.pending)
    rows.push(
      `[${formatLogTime(state.pending.at)}] ${maskMac(state.pending.text)}`,
    );
  if (state.dropped > 0)
    rows.unshift(`... ${state.dropped} earlier lines dropped`);
  return rows.join("\n");
};
