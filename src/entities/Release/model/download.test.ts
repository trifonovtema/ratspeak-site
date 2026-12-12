import { describe, expect, it, vi } from "vitest";

import { toHex } from "@/shared/lib/bytes.ts";
import { sha256Hex } from "@/shared/lib/sha256.ts";

import {
  downloadVerified,
  fetchRelease,
  ReleaseError,
  verifyAppImageHash,
} from "./download.ts";

const respond = (body: BodyInit | null, status = 200) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(body, { status }));

const appImage = async () => {
  const body = new Uint8Array(100).map((_, i) => i);
  const digest = await crypto.subtle.digest("SHA-256", body);
  const image = new Uint8Array(132);
  image.set(body);
  image.set(new Uint8Array(digest), 100);
  return { image, hash: toHex(new Uint8Array(digest)) };
};

describe("fetchRelease", () => {
  it("reports a missing release as not-found", async () => {
    await expect(
      fetchRelease("/releases/latest.json", respond(null, 404)),
    ).rejects.toMatchObject({ kind: "not-found" });
  });

  it("follows latest.json to the manifest it pins", async () => {
    const manifest = {
      schema: 1,
      version: "v1",
      date: "2026-12-13T00:00:00Z",
      apps: [],
    };
    const fetchImpl = vi.fn<typeof fetch>((input) =>
      Promise.resolve(
        String(input as string).endsWith("latest.json")
          ? new Response(
              JSON.stringify({
                schema: 1,
                version: "v1",
                manifest: "https://raw.example/o/r/abc123/v1/manifest.json",
              }),
            )
          : new Response(JSON.stringify(manifest)),
      ),
    );
    await expect(
      fetchRelease("/releases/latest.json", fetchImpl),
    ).resolves.toMatchObject({ version: "v1", firmware: null });
    expect(fetchImpl.mock.calls[1][0]).toBe(
      "https://raw.example/o/r/abc123/v1/manifest.json",
    );
  });

  it("refuses an invalid index", async () => {
    await expect(
      fetchRelease(
        "/releases/latest.json",
        respond(JSON.stringify({ schema: 9 })),
      ),
    ).rejects.toMatchObject({ kind: "invalid-manifest" });
  });
});

describe("downloadVerified", () => {
  const data = new Uint8Array([1, 2, 3]);

  it("returns the bytes when size and SHA-256 match", async () => {
    const file = {
      name: "a.bin",
      url: "/a.bin",
      size: 3,
      sha256: await sha256Hex(data),
    };
    await expect(downloadVerified(file, respond(data))).resolves.toEqual(data);
  });

  it("refuses a file whose SHA-256 differs", async () => {
    const file = {
      name: "a.bin",
      url: "/a.bin",
      size: 3,
      sha256: "0".repeat(64),
    };
    await expect(downloadVerified(file, respond(data))).rejects.toMatchObject({
      kind: "checksum-mismatch",
      file: "a.bin",
    });
  });

  it("refuses a truncated file", async () => {
    const file = {
      name: "a.bin",
      url: "/a.bin",
      size: 4,
      sha256: "0".repeat(64),
    };
    await expect(downloadVerified(file, respond(data))).rejects.toMatchObject({
      kind: "size-mismatch",
    });
  });

  it("reports HTTP errors as network errors", async () => {
    const file = {
      name: "a.bin",
      url: "/a.bin",
      size: 3,
      sha256: "0".repeat(64),
    };
    await expect(
      downloadVerified(file, respond(null, 500)),
    ).rejects.toBeInstanceOf(ReleaseError);
  });
});

describe("verifyAppImageHash", () => {
  it("accepts an image whose appended hash matches its body and the manifest", async () => {
    const { image, hash } = await appImage();
    await expect(verifyAppImageHash(image, hash)).resolves.toBeUndefined();
  });

  it("refuses an image whose appended hash does not match the manifest", async () => {
    const { image } = await appImage();
    await expect(
      verifyAppImageHash(image, "c".repeat(64)),
    ).rejects.toMatchObject({
      kind: "app-hash-mismatch",
    });
  });

  it("refuses an image with a corrupted body", async () => {
    const { image, hash } = await appImage();
    image[5] ^= 0xff;
    await expect(verifyAppImageHash(image, hash)).rejects.toMatchObject({
      kind: "app-hash-mismatch",
    });
  });
});
