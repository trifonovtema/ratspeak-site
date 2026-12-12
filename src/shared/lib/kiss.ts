/*
 * KISS framing as RNode firmware speaks it on USB (Framing.h, and the fork's
 * ratspeak/tools/rnode_kiss.py): FEND, a command byte, the escaped payload,
 * FEND. The board also prints plain text (boot messages, #DBG lines) between
 * frames; the decoder treats every FEND as a delimiter, so such text comes
 * out as a bogus frame that callers ignore by matching command and length,
 * exactly like the regular expression in rnode_kiss.py.
 */
export const FEND = 0xc0;
export const FESC = 0xdb;
export const TFEND = 0xdc;
export const TFESC = 0xdd;

export interface KissFrame {
  command: number;
  payload: Uint8Array;
}

export const kissEscape = (data: Uint8Array): Uint8Array => {
  const out: number[] = [];
  for (const byte of data) {
    if (byte === FEND) out.push(FESC, TFEND);
    else if (byte === FESC) out.push(FESC, TFESC);
    else out.push(byte);
  }
  return new Uint8Array(out);
};

export const kissUnescape = (data: Uint8Array): Uint8Array => {
  const out: number[] = [];
  for (let i = 0; i < data.length; i += 1) {
    const byte = data[i];
    if (byte === FESC && i + 1 < data.length) {
      const next = data[i + 1];
      if (next === TFEND || next === TFESC) {
        out.push(next === TFEND ? FEND : FESC);
        i += 1;
        continue;
      }
    }
    out.push(byte);
  }
  return new Uint8Array(out);
};

export const encodeKissFrame = (
  command: number,
  payload: Uint8Array | readonly number[] = [],
): Uint8Array => {
  const escaped = kissEscape(Uint8Array.from(payload));
  const frame = new Uint8Array(escaped.length + 3);
  frame[0] = FEND;
  frame[1] = command;
  frame.set(escaped, 2);
  frame[frame.length - 1] = FEND;
  return frame;
};

/** Splits a byte stream, fed in chunks of any size, into frames. */
export class KissDecoder {
  private segment: number[] = [];

  feed(chunk: Uint8Array): KissFrame[] {
    const frames: KissFrame[] = [];
    for (const byte of chunk) {
      if (byte !== FEND) {
        this.segment.push(byte);
        continue;
      }
      if (this.segment.length > 0) {
        const body = kissUnescape(new Uint8Array(this.segment));
        frames.push({ command: body[0], payload: body.subarray(1) });
      }
      this.segment = [];
    }
    return frames;
  }
}
