/*
 * Versions of our builds: "<major>.<minor, two digits>-tema.<N>", e.g.
 * 1.86-tema.1 for the firmware (CMD_FORK_VERSION, 0xEF) and 1.1.1-tema.1
 * for the apps. The first part is upstream's version, the suffix ours.
 */

/** What a board may answer to CMD_FORK_VERSION, or a manifest may say: 1-32 printable ASCII characters. */
export const isVersionText = (value: unknown): value is string =>
  typeof value === "string" && /^[\x20-\x7e]{1,32}$/.test(value);

/** "1.86-tema.2" → [1, 86, 2]; null for anything else (shown as it is, never compared). */
export const parseForkVersion = (version: string): number[] | null => {
  const match = /^(\d+)\.(\d+)(?:\.(\d+))?-tema\.(\d+)$/.exec(version);
  if (!match) return null;
  const [, major, minor, patch, build] = match;
  return [major, minor, patch ?? "0", build].map(Number);
};

/** Below 0: `a` is older than `b`; 0: the same; above 0: newer. null when either is not in our form. */
export const compareForkVersions = (a: string, b: string): number | null => {
  const left = parseForkVersion(a);
  const right = parseForkVersion(b);
  if (!left || !right) return null;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return 0;
};

/** The RNode firmware version as rnodeconf and the fork print it: minor with two digits (1.86, 1.05). */
export const formatRnodeVersion = (major: number, minor: number): string =>
  `${major}.${String(minor).padStart(2, "0")}`;
