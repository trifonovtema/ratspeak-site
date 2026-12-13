import { describe, expect, it } from "vitest";

import {
  parseManifest,
  parseOffset,
  parseReleaseIndex,
} from "./parseManifest.ts";

const SHA = "a".repeat(64);
const BASE = "https://rns.example/firmware/v1/manifest.json";

const file = (
  role: string,
  offset: string,
  size: number,
  url = `${role}.bin`,
) => ({
  role,
  url,
  offset,
  size,
  sha256: SHA,
});

const validManifest = () => ({
  schema: 1,
  version: "v2026.12.13",
  date: "2026-12-13T10:00:00Z",
  firmware: {
    env: "heltec32v4pa_urns",
    chip: "ESP32-S3",
    version: "1.86",
    commit: "804fed3",
    baudRate: 921600,
    appHash: "b".repeat(64),
    files: [
      file("app", "0x10000", 2720704, "firmware.bin"),
      file("bootloader", "0x0", 22272),
      file("partitions", "0x8000", 3072),
      file("boot_app0", "0xe000", 8192),
    ],
    source: {
      url: "/files/v1/rnode-urns-804fed3-source.tar.gz",
      size: 1000,
      sha256: SHA,
    },
  },
  apps: [
    {
      platform: "android",
      url: "/files/v1/Tema-Ratspeak-1.1.1.apk",
      version: "1.1.1",
      variant: "release",
      size: 46835123,
      sha256: SHA,
    },
  ],
  notices: [{ url: "/files/v1/Ratspeak-LICENSE.txt", size: 100, sha256: SHA }],
});

describe("parseOffset", () => {
  it("reads hex strings and integers", () => {
    expect(parseOffset("0x10000")).toBe(0x10000);
    expect(parseOffset(32768)).toBe(0x8000);
    expect(parseOffset("10000")).toBeNull();
    expect(parseOffset(-1)).toBeNull();
  });
});

describe("parseManifest", () => {
  it("accepts a release, sorts the images by offset and resolves URLs", () => {
    const result = parseManifest(validManifest(), BASE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { firmware, apps } = result.manifest;
    expect(firmware?.files.map((f) => f.role)).toEqual([
      "bootloader",
      "partitions",
      "boot_app0",
      "app",
    ]);
    expect(firmware?.files[3]).toMatchObject({
      name: "firmware.bin",
      url: "https://rns.example/firmware/v1/firmware.bin",
      offset: 0x10000,
    });
    expect(firmware?.source.name).toBe("rnode-urns-804fed3-source.tar.gz");
    expect(result.manifest.notices[0].url).toBe(
      "https://rns.example/files/v1/Ratspeak-LICENSE.txt",
    );
    expect(apps[0]).toMatchObject({
      platform: "android",
      name: "Tema-Ratspeak-1.1.1.apk",
      variant: "release",
    });
  });

  it("reads our build versions, and takes manifests without them", () => {
    const valid = validManifest();
    const ours = parseManifest(
      {
        ...valid,
        firmware: { ...valid.firmware, forkVersion: "1.86-tema.2" },
        apps: [{ ...valid.apps[0], forkVersion: "1.1.1-tema.1" }],
      },
      BASE,
    );
    expect(ours.ok && ours.manifest.firmware?.forkVersion).toBe("1.86-tema.2");
    expect(ours.ok && ours.manifest.apps[0].forkVersion).toBe("1.1.1-tema.1");

    const older = parseManifest(valid, BASE);
    expect(older.ok && older.manifest.firmware?.forkVersion).toBeNull();
    expect(older.ok && older.manifest.apps[0].forkVersion).toBeNull();

    const bad = parseManifest(
      { ...valid, firmware: { ...valid.firmware, forkVersion: "" } },
      BASE,
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok)
      expect(bad.errors).toContain(
        "firmware.forkVersion is not 1-32 printable characters",
      );
  });

  it("serves downloads from the site and keeps their GitHub mirror", () => {
    const valid = validManifest();
    const raw = {
      ...valid,
      apps: [
        {
          ...valid.apps[0],
          url: "/files/v1/Tema-Ratspeak-1.1.1.apk",
          mirror:
            "https://github.com/o/r/releases/download/v1/Tema-Ratspeak-1.1.1.apk",
        },
      ],
    };
    const result = parseManifest(raw, BASE);
    expect(result.ok && result.manifest.apps[0]).toMatchObject({
      url: "https://rns.example/files/v1/Tema-Ratspeak-1.1.1.apk",
      mirror:
        "https://github.com/o/r/releases/download/v1/Tema-Ratspeak-1.1.1.apk",
    });
  });

  it("refuses a mirror that is not https", () => {
    const valid = validManifest();
    const raw = {
      ...valid,
      apps: [{ ...valid.apps[0], mirror: "javascript:alert(1)" }],
    };
    const result = parseManifest(raw, BASE);
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.errors[0]).toMatch(/mirror is not an https URL/);
  });

  it("allows a release without firmware or apps", () => {
    const raw = {
      ...validManifest(),
      firmware: null,
      apps: [],
      notices: undefined,
    };
    const result = parseManifest(raw, BASE);
    expect(result).toMatchObject({
      ok: true,
      manifest: { firmware: null, apps: [], notices: [] },
    });
  });

  it("refuses an image at another address than flash.sh writes it", () => {
    const raw = validManifest();
    raw.firmware.files[0].offset = "0x20000";
    const result = parseManifest(raw, BASE);
    expect(result).toEqual({
      ok: false,
      errors: expect.arrayContaining([
        "firmware.files[0]: app must be written at 0x10000",
        "firmware.files needs exactly one app (has 0)",
      ]),
    });
  });

  it("refuses an image that overlaps the next one", () => {
    const raw = validManifest();
    raw.firmware.files[1].size = 0x9000;
    const result = parseManifest(raw, BASE);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.join()).toContain(
      "bootloader (36864 bytes) does not fit before 0x8000",
    );
  });

  it("refuses an app larger than its partition", () => {
    const raw = validManifest();
    raw.firmware.files[0].size = 0x300001;
    expect(parseManifest(raw, BASE).ok).toBe(false);
  });

  it("refuses missing checksums and unknown platforms", () => {
    const raw = validManifest();
    raw.firmware.files[2].sha256 = "nope";
    raw.apps[0].platform = "ios";
    const result = parseManifest(raw, BASE);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual(
      expect.arrayContaining([
        "firmware.files[2].sha256 is not 64 lowercase hex digits",
        "apps[0].platform must be one of android, macos",
      ]),
    );
  });

  it("refuses firmware without its source archive (GPLv3)", () => {
    const raw: Record<string, any> = validManifest();
    delete raw.firmware.source;
    const result = parseManifest(raw, BASE);
    expect(result).toMatchObject({
      ok: false,
      errors: ["firmware.source is not an object"],
    });
  });

  it("refuses an unknown schema", () => {
    expect(parseManifest({ ...validManifest(), schema: 2 }, BASE).ok).toBe(
      false,
    );
    expect(parseManifest("[]", BASE).ok).toBe(false);
  });
});

describe("parseReleaseIndex", () => {
  it("resolves a relative manifest against the index", () => {
    expect(
      parseReleaseIndex(
        { schema: 1, version: "v1", manifest: "v1/manifest.json" },
        "http://localhost:5173/firmware/latest.json",
      ),
    ).toEqual({
      ok: true,
      version: "v1",
      manifestUrl: "http://localhost:5173/firmware/v1/manifest.json",
    });
  });

  it("keeps an absolute manifest URL", () => {
    const pinned = "https://rns.example/firmware/v1/manifest.json";
    expect(
      parseReleaseIndex({ schema: 1, version: "v1", manifest: pinned }, BASE),
    ).toMatchObject({ manifestUrl: pinned });
  });

  it("refuses an index without a manifest", () => {
    expect(parseReleaseIndex({ schema: 1, version: "v1" }, BASE).ok).toBe(
      false,
    );
  });
});
