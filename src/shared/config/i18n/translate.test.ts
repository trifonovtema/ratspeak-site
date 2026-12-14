import { describe, expect, it } from "vitest";

import { en } from "./locales/en.ts";
import { createT, translate } from "./translate.ts";

describe("translate", () => {
  const t = createT(en);

  it("finds a string by its dotted key", () => {
    expect(t("app.nav.downloads")).toBe("Downloads");
  });

  it("fills in placeholders, numbers too", () => {
    expect(t("log.dropped", { number: 5, max: 400 })).toBe(
      "… 5 earlier lines dropped (the log keeps the last 400)",
    );
    expect(t("common.units.mhz", { value: "869.525" })).toBe("869.525 MHz");
  });

  it("fills every occurrence and leaves the rest of the text alone", () => {
    expect(
      translate(en, "flash.release.details", {
        version: "1.86-tema.2",
        commit: "804fed3",
        release: "v1.2.0",
      }),
    ).toBe("Firmware 1.86-tema.2 from commit 804fed3, release v1.2.0");
  });

  it("leaves nothing for a value given as empty, as i18next did", () => {
    expect(t("common.version", { version: undefined })).toBe("Version ");
    expect(t("common.version", { version: null })).toBe("Version ");
  });

  it("keeps a placeholder that got no value at all, as i18next did", () => {
    expect(t("common.version")).toBe("Version {{version}}");
    expect(t("common.version", {})).toBe("Version {{version}}");
  });

  it("does not read placeholders out of the values", () => {
    expect(t("common.version", { version: "{{version}}" })).toBe(
      "Version {{version}}",
    );
  });

  it("returns an unknown key or a key of a group as the key", () => {
    expect(translate(en, "no.such.key")).toBe("no.such.key");
    expect(translate(en, "app.nav")).toBe("app.nav");
  });

  it("type-checks the keys", () => {
    // @ts-expect-error: not a key of the translations
    expect(t("app.nav.nowhere")).toBe("app.nav.nowhere");
    // @ts-expect-error: a group, not a string
    expect(t("app.nav")).toBe("app.nav");
  });
});
