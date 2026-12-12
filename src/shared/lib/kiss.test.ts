import { describe, expect, it } from "vitest";

import {
  encodeKissFrame,
  FEND,
  FESC,
  KissDecoder,
  kissEscape,
  kissUnescape,
  TFEND,
  TFESC,
} from "./kiss.ts";

describe("KISS framing", () => {
  it("escapes FEND and FESC", () => {
    expect(kissEscape(new Uint8Array([1, FEND, 2, FESC, 3]))).toEqual(
      new Uint8Array([1, FESC, TFEND, 2, FESC, TFESC, 3]),
    );
  });

  it("unescapes what it escaped", () => {
    const data = new Uint8Array([FEND, FESC, FESC, TFEND, 0, 255]);
    expect(kissUnescape(kissEscape(data))).toEqual(data);
  });

  it("encodes a frame like rnode_kiss.py frame()", () => {
    // DETECT request: c0 08 73 c0
    expect(encodeKissFrame(0x08, [0x73])).toEqual(
      new Uint8Array([0xc0, 0x08, 0x73, 0xc0]),
    );
    expect(encodeKissFrame(0x58, [FEND])).toEqual(
      new Uint8Array([0xc0, 0x58, FESC, TFEND, 0xc0]),
    );
  });

  it("decodes frames split across chunks", () => {
    const decoder = new KissDecoder();
    const stream = new Uint8Array([
      ...encodeKissFrame(0x08, [0x46]),
      ...encodeKissFrame(0x60, [0x02, FEND, 7]),
    ]);
    const frames = [
      ...decoder.feed(stream.subarray(0, 3)),
      ...decoder.feed(stream.subarray(3, 7)),
      ...decoder.feed(stream.subarray(7)),
    ];
    expect(frames).toEqual([
      { command: 0x08, payload: new Uint8Array([0x46]) },
      { command: 0x60, payload: new Uint8Array([0x02, FEND, 7]) },
    ]);
  });

  it("passes text between frames through as a frame callers can ignore", () => {
    const decoder = new KissDecoder();
    const text = new TextEncoder().encode("#DBG 23229 hw=1\r\n");
    const frames = decoder.feed(
      new Uint8Array([
        ...encodeKissFrame(0x08, [0x46]),
        ...text,
        ...encodeKissFrame(0x08, [0x46]),
      ]),
    );
    expect(frames.filter((f) => f.command === 0x08)).toHaveLength(2);
    expect(frames).toHaveLength(3);
  });
});
