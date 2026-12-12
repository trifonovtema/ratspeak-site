import { describe, expect, it } from "vitest";

import { detectLanguage } from "./language.ts";

describe("detectLanguage", () => {
  it("prefers the saved choice", () => {
    expect(detectLanguage("en", ["ru-RU"])).toBe("en");
  });

  it("takes the first supported browser language", () => {
    expect(detectLanguage(null, ["de-DE", "ru-RU", "en-US"])).toBe("ru");
    expect(detectLanguage(null, ["en-GB", "ru"])).toBe("en");
  });

  it("ignores an unknown saved value and falls back to English", () => {
    expect(detectLanguage("fr", ["de", "fr"])).toBe("en");
    expect(detectLanguage(null, [])).toBe("en");
  });
});
