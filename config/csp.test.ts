import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { detectLanguage } from "../src/shared/config/i18n/language.ts";

/*
 * index.html's inline script runs only because the CSP names its sha256.
 * These tests fail when the script changes and the nginx configs still
 * carry the old hash, and when it stops picking the app's language.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

const inlineScripts = [
  ...read("index.html").matchAll(/<script>([\s\S]*?)<\/script>/g),
].map((match) => match[1]);

const sha256 = (text: string) =>
  `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;

const CONFIGS = [
  "docker/security-headers.inc",
  "infra/ansible/roles/ratspeak_site/templates/site.conf.j2",
];

const scriptSources = (config: string) => {
  const policies = [
    ...read(config).matchAll(/Content-Security-Policy "([^"]+)"/g),
  ];
  expect(policies.length, config).toBeGreaterThan(0);
  return policies.map(([, policy]) =>
    policy
      .split(";")
      .map((directive) => directive.trim().split(/\s+/))
      .find(([name]) => name === "script-src")!
      .slice(1),
  );
};

describe("the CSP and index.html's inline script", () => {
  it("has exactly one inline script", () => {
    expect(inlineScripts).toHaveLength(1);
  });

  for (const config of CONFIGS) {
    it(`allows exactly that script by its hash in ${config}`, () => {
      for (const sources of scriptSources(config)) {
        expect(sources).toEqual(["'self'", sha256(inlineScripts[0])]);
      }
    });
  }
});

describe("index.html's language script", () => {
  const run = (saved: string | null, languages?: readonly string[]) => {
    const document = { documentElement: { lang: "" } };
    const localStorage = {
      getItem: (key: string) =>
        key === "ratspeak-site.language" ? saved : null,
    };
    const navigator = { languages };
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    new Function("document", "localStorage", "navigator", inlineScripts[0])(
      document,
      localStorage,
      navigator,
    );
    return document.documentElement.lang;
  };

  const cases: Array<[string | null, string[]]> = [
    ["en", ["ru-RU"]],
    ["ru", ["en-US"]],
    [null, ["de-DE", "ru-RU", "en-US"]],
    [null, ["en-GB", "ru"]],
    [null, ["RU"]],
    ["fr", ["de", "fr"]],
    [null, []],
  ];
  for (const [saved, languages] of cases) {
    it(`picks what the app picks for ${String(saved)}, [${languages.join(", ")}]`, () => {
      expect(run(saved, languages)).toBe(detectLanguage(saved, languages));
    });
  }

  it("falls back to English without navigator.languages or storage", () => {
    expect(run(null, undefined)).toBe("en");
    const document = { documentElement: { lang: "" } };
    const localStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    new Function("document", "localStorage", "navigator", inlineScripts[0])(
      document,
      localStorage,
      { languages: ["ru"] },
    );
    expect(document.documentElement.lang).toBe("ru");
  });
});
