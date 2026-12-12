import { describe, expect, it } from "vitest";

import { toHex } from "./bytes.ts";
import { md5 } from "./md5.ts";

const ascii = (text: string) => new TextEncoder().encode(text);

describe("md5", () => {
  it.each([
    ["", "d41d8cd98f00b204e9800998ecf8427e"],
    ["a", "0cc175b9c0f1b6a831c399e269772661"],
    ["abc", "900150983cd24fb0d6963f7d28e17f72"],
    ["message digest", "f96b697d7cb7938d525a2f31aaf161d0"],
    [
      "12345678901234567890123456789012345678901234567890123456789012345678901234567890",
      "57edf4a22be3c955ac49da2e2107b67a",
    ],
  ])("matches the RFC 1321 test vector for %j", (input, expected) => {
    expect(toHex(md5(ascii(input)))).toBe(expected);
  });

  it("hashes binary input across the 56-byte padding boundary", () => {
    // 56 bytes need a second block for the length; values from Python's hashlib.
    const data = new Uint8Array(56).fill(0xc3);
    expect(toHex(md5(data))).toBe("e31dfb2c7bbc34d9894530bbfec4076e");
    expect(toHex(md5(data.subarray(0, 55)))).toBe(
      "089bbc6db69cb4d8a12fb9850b6b0351",
    );
  });
});
