import { bytesEqual, uint32BE } from "@/shared/lib/bytes.ts";
import { md5 } from "@/shared/lib/md5.ts";

/*
 * The device-info block at the start of the RNode EEPROM (ROM.h), which
 * `rnodeconf -r --product c3 --model c8 --hwrev 1` writes in the fork's
 * `make rs-bootstrap`. The firmware sets hw_ready only when the lock byte
 * is set, product/model/hwrev are valid and the MD5 checksum over the first
 * 11 bytes matches (validate_status() and eeprom_checksum_valid()).
 *
 * rnodeconf also writes a 128-byte signature (ADDR_SIGNATURE), made with a
 * private key on the flashing computer. The firmware reads it only into the
 * device hash used by the optional device-signature check, which decides
 * nothing but a logo on the display (device_signatures_ok(), Display.h);
 * hw_ready does not depend on it. A signing key cannot live in a public web
 * page, so the site leaves the signature empty.
 */
export const ADDR_PRODUCT = 0x00;
export const ADDR_MODEL = 0x01;
export const ADDR_HW_REV = 0x02;
export const ADDR_SERIAL = 0x03;
export const ADDR_MADE = 0x07;
export const ADDR_CHKSUM = 0x0b;
export const ADDR_INFO_LOCK = 0x9b;
export const CHECKSUMMED_SIZE = 0x0b;
export const INFO_LOCK_BYTE = 0x73;
export const EEPROM_RESERVED = 200;

/** Heltec WiFi LoRa 32 V4 (Boards.h): product 0xC3, model 0xC8 (850-950 MHz). */
export const HELTEC_V4 = {
  product: 0xc3,
  model: 0xc8,
  hwRevision: 0x01,
} as const;

export type DeviceInfo =
  | {
      state: "valid";
      product: number;
      model: number;
      hwRevision: number;
      serial: number;
      madeAt: Date;
    }
  /** Never written (new or erased board): can be written over USB. */
  | { state: "missing" }
  /** Locked but invalid, or for another board: only an erase clears it. */
  | { state: "invalid"; product: number; model: number };

const readUint32BE = (bytes: Uint8Array, offset: number) =>
  new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0);

/**
 * Reads the block from a ROM_READ payload. A payload shorter than the
 * reserved area is a cut-off or garbled reply, not a board without device
 * info: null, so nobody writes device info on the strength of it.
 */
export const parseDeviceInfo = (rom: Uint8Array): DeviceInfo | null => {
  if (rom.length < EEPROM_RESERVED) return null;
  const product = rom[ADDR_PRODUCT];
  const model = rom[ADDR_MODEL];
  if (rom[ADDR_INFO_LOCK] !== INFO_LOCK_BYTE) return { state: "missing" };
  const hwRevision = rom[ADDR_HW_REV];
  const checksumOk = bytesEqual(
    md5(rom.subarray(0, CHECKSUMMED_SIZE)),
    rom.subarray(ADDR_CHKSUM, ADDR_CHKSUM + 16),
  );
  if (
    !checksumOk ||
    product !== HELTEC_V4.product ||
    model !== HELTEC_V4.model ||
    hwRevision === 0x00 ||
    hwRevision === 0xff
  ) {
    return { state: "invalid", product, model };
  }
  return {
    state: "valid",
    product,
    model,
    hwRevision,
    serial: readUint32BE(rom, ADDR_SERIAL),
    madeAt: new Date(readUint32BE(rom, ADDR_MADE) * 1000),
  };
};

/**
 * The EEPROM writes (address, byte) for a Heltec V4 device-info block, in
 * rnodeconf's order: info, checksum, and the lock byte last, because the
 * firmware refuses every write once the lock is set. The serial number is
 * random instead of rnodeconf's per-computer counter.
 */
export const buildDeviceInfoWrites = (
  serial: number,
  madeAtSeconds: number,
): Array<[address: number, value: number]> => {
  const info = new Uint8Array([
    HELTEC_V4.product,
    HELTEC_V4.model,
    HELTEC_V4.hwRevision,
    ...uint32BE(serial),
    ...uint32BE(madeAtSeconds),
  ]);
  const checksum = md5(info);
  return [
    ...Array.from(info, (value, i): [number, number] => [
      ADDR_PRODUCT + i,
      value,
    ]),
    ...Array.from(checksum, (value, i): [number, number] => [
      ADDR_CHKSUM + i,
      value,
    ]),
    [ADDR_INFO_LOCK, INFO_LOCK_BYTE],
  ];
};

/** A non-zero random 32-bit serial number. */
export const randomSerial = (): number => {
  const [value] = crypto.getRandomValues(new Uint32Array(1));
  return value === 0 ? 1 : value;
};
