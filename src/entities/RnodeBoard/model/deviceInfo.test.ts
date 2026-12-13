import { describe, expect, it } from "vitest";

import { toHex } from "@/shared/lib/bytes.ts";

import {
  ADDR_INFO_LOCK,
  buildDeviceInfoWrites,
  EEPROM_RESERVED,
  INFO_LOCK_BYTE,
  parseDeviceInfo,
} from "./deviceInfo.ts";

const romFrom = (writes: Array<[number, number]>) => {
  const rom = new Uint8Array(EEPROM_RESERVED).fill(0xff);
  for (const [address, value] of writes) rom[address] = value;
  return rom;
};

describe("buildDeviceInfoWrites", () => {
  it("writes rnodeconf's block for product c3, model c8, hwrev 1", () => {
    const writes = buildDeviceInfoWrites(0x01020304, 0x65000000);
    expect(writes.slice(0, 11)).toEqual([
      [0x00, 0xc3],
      [0x01, 0xc8],
      [0x02, 0x01],
      [0x03, 0x01],
      [0x04, 0x02],
      [0x05, 0x03],
      [0x06, 0x04],
      [0x07, 0x65],
      [0x08, 0x00],
      [0x09, 0x00],
      [0x0a, 0x00],
    ]);
    // MD5 of those 11 bytes, as rnodeconf computes it (Python hashlib).
    expect(toHex(Uint8Array.from(writes.slice(11, 27), ([, v]) => v))).toBe(
      "56f50c99df2c4a77bc9068da30d97b4e",
    );
    expect(writes.map(([address]) => address).slice(11, 27)).toEqual(
      Array.from({ length: 16 }, (_, i) => 0x0b + i),
    );
  });

  it("sets the lock byte last: the firmware refuses writes after it", () => {
    const writes = buildDeviceInfoWrites(7, 1);
    expect(writes.at(-1)).toEqual([ADDR_INFO_LOCK, INFO_LOCK_BYTE]);
    expect(writes).toHaveLength(28);
  });
});

describe("parseDeviceInfo", () => {
  it("reads back a block it built", () => {
    const info = parseDeviceInfo(
      romFrom(buildDeviceInfoWrites(42, 1765584000)),
    );
    expect(info).toEqual({
      state: "valid",
      product: 0xc3,
      model: 0xc8,
      hwRevision: 1,
      serial: 42,
      madeAt: new Date(1765584000 * 1000),
    });
  });

  it("does not read a cut-off reply as a board without device info", () => {
    const rom = new Uint8Array(EEPROM_RESERVED).fill(0xff);
    expect(parseDeviceInfo(rom.subarray(0, 40))).toBeNull();
    expect(parseDeviceInfo(new Uint8Array(0))).toBeNull();
  });

  it("reports an erased block as missing", () => {
    expect(parseDeviceInfo(new Uint8Array(EEPROM_RESERVED).fill(0xff))).toEqual(
      {
        state: "missing",
      },
    );
    expect(parseDeviceInfo(new Uint8Array(EEPROM_RESERVED))).toEqual({
      state: "missing",
    });
  });

  it("reports a locked block with a bad checksum as invalid", () => {
    const rom = romFrom(buildDeviceInfoWrites(42, 1));
    rom[0x0b] ^= 0xff;
    expect(parseDeviceInfo(rom)).toMatchObject({ state: "invalid" });
  });

  it("reports another board's block as invalid", () => {
    const writes = buildDeviceInfoWrites(42, 1);
    const rom = romFrom(writes);
    rom[0x01] = 0xc5; // Heltec V3 model: checksum no longer matches either
    expect(parseDeviceInfo(rom)).toMatchObject({
      state: "invalid",
      model: 0xc5,
    });
  });
});
