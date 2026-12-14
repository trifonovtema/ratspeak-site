import { describe, expect, it } from "vitest";

import { localeChunks } from "./preloadLocalesPlugin.ts";

describe("localeChunks", () => {
  it("finds the dictionary chunks by their source, in language order", () => {
    const root = "/work/site/src/shared/config/i18n/locales";
    expect(
      localeChunks({
        "assets/index-a.js": {
          type: "chunk",
          fileName: "assets/index-a.js",
          facadeModuleId: "/work/site/index.html",
        },
        "assets/ru-b.js": {
          type: "chunk",
          fileName: "assets/ru-b.js",
          facadeModuleId: `${root}/ru.ts`,
        },
        "assets/en-c.js": {
          type: "chunk",
          fileName: "assets/en-c.js",
          facadeModuleId: `${root}/en.ts`,
        },
        "assets/index.css": { type: "asset", fileName: "assets/index.css" },
      }),
    ).toEqual(["assets/en-c.js", "assets/ru-b.js"]);
  });

  it("reads Windows paths too", () => {
    expect(
      localeChunks({
        x: {
          type: "chunk",
          fileName: "assets/en-c.js",
          facadeModuleId: "C:\\site\\src\\shared\\config\\i18n\\locales\\en.ts",
        },
      }),
    ).toEqual(["assets/en-c.js"]);
  });
});
