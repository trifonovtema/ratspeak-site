import { describe, expect, it } from "vitest";

import { en } from "./locales/en.ts";
import { ru } from "./locales/ru.ts";

const leaves = (value: unknown, path = ""): Array<[string, unknown]> =>
  typeof value === "object" && value !== null
    ? Object.entries(value).flatMap(([key, child]) =>
        leaves(child, path ? `${path}.${key}` : key),
      )
    : [[path, value]];

const placeholders = (text: unknown) =>
  String(text)
    .match(/\{\{\w+\}\}/g)
    ?.sort() ?? [];

describe("translations", () => {
  it("have the same keys in Russian and English", () => {
    expect(leaves(ru).map(([key]) => key)).toEqual(
      leaves(en).map(([key]) => key),
    );
  });

  it("have no empty strings", () => {
    for (const [key, text] of [...leaves(en), ...leaves(ru)]) {
      expect(String(text).trim(), key).not.toBe("");
    }
  });

  it("use the same placeholders in both languages", () => {
    const ruByKey = new Map(leaves(ru));
    for (const [key, text] of leaves(en)) {
      expect(placeholders(ruByKey.get(key)), key).toEqual(placeholders(text));
    }
  });
});
