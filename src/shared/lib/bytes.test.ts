import { describe, expect, it } from "vitest";

import {
  bytesEqual,
  fromHex,
  isSha256Hex,
  readUint32BE,
  toHex,
  uint32BE,
} from "./bytes.ts";

describe("bytes", () => {
  it("round-trips hex", () => {
    const bytes = new Uint8Array([0x00, 0xc0, 0xdb, 0xff]);
    expect(toHex(bytes)).toBe("00c0dbff");
    expect(fromHex("00C0dbff")).toEqual(bytes);
  });

  it("rejects odd-length and non-hex strings", () => {
    expect(() => fromHex("abc")).toThrow();
    expect(() => fromHex("zz")).toThrow();
  });

  it("encodes 32-bit numbers big-endian", () => {
    expect(uint32BE(868825000)).toEqual(
      new Uint8Array([0x33, 0xc9, 0x37, 0xa8]),
    );
    expect(uint32BE(125000)).toEqual(new Uint8Array([0x00, 0x01, 0xe8, 0x48]));
  });

  it("compares bytes", () => {
    expect(bytesEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(
      true,
    );
    expect(bytesEqual(new Uint8Array([1, 2]), new Uint8Array([1]))).toBe(false);
  });

  it("reads back a big-endian 32-bit number", () => {
    expect(readUint32BE(uint32BE(868_825_000))).toBe(868_825_000);
    expect(readUint32BE(new Uint8Array([9, 0xff, 0, 0, 0x01]), 1)).toBe(
      0xff000001,
    );
  });

  it("recognises a lowercase SHA-256 hex digest", () => {
    expect(isSha256Hex("a".repeat(64))).toBe(true);
    expect(isSha256Hex("A".repeat(64))).toBe(false);
    expect(isSha256Hex("a".repeat(63))).toBe(false);
    expect(isSha256Hex(42)).toBe(false);
  });
});
