import { describe, expect, it } from "vitest";

import { NO_ANSWER, type BoardProbe } from "./probe.ts";
import { describePort, describeProbe } from "./probeLog.ts";

const hash = "ab".repeat(32);

const answered: BoardProbe = {
  answered: true,
  firmware: { version: "1.86", build: null },
  forkVersion: "1.86-tema.1",
  boardModel: 0x3f,
  isHeltecV4: true,
  runningHash: hash,
  storedHash: hash,
  deviceInfo: {
    state: "valid",
    product: 0xc3,
    model: 0xc8,
    hwRevision: 1,
    serial: 0x12345678,
    madeAt: new Date(0),
  },
  radio: {
    frequencyHz: 868_825_000,
    bandwidthHz: 125_000,
    spreadingFactor: 7,
    codingRate: 7,
    txPowerDbm: 14,
  },
};

describe("describeProbe", () => {
  it("lists every answer of a working board, without its serial", () => {
    const lines = describeProbe(answered);
    expect(lines).toEqual([
      "The board answered DETECT",
      "Firmware (FW_VERSION): 1.86",
      "Our build (CMD_FORK_VERSION): 1.86-tema.1",
      "Board model: 0x3f (Heltec V4)",
      `Running firmware hash: ${hash}`,
      "Stored firmware hash: the same (firmware check in place)",
      "Device info: valid (product 0xc3, model 0xc8, hardware revision 1)",
      "Radio: 868825000 Hz, bandwidth 125000 Hz, SF7, CR 4/7, 14 dBm",
    ]);
    expect(lines.join("\n")).not.toMatch(/12345678/);
  });

  it("says what is missing on upstream firmware and a blank EEPROM", () => {
    const lines = describeProbe({
      ...answered,
      firmware: { version: "1.85", build: 3 },
      forkVersion: null,
      boardModel: 0x3a,
      isHeltecV4: false,
      storedHash: "00".repeat(32),
      deviceInfo: { state: "missing" },
      radio: { ...answered.radio!, frequencyHz: 0 },
    });
    expect(lines).toContain("Firmware (FW_VERSION): 1.85, build 3");
    expect(lines).toContain(
      "Our build (CMD_FORK_VERSION): no fork version (upstream firmware, or ours before tema.1)",
    );
    expect(lines).toContain("Board model: 0x3a (not a Heltec V4)");
    expect(lines).toContain(`Stored firmware hash: ${"00".repeat(32)}`);
    expect(lines).toContain("Device info: missing");
    expect(lines).toContain("Radio: not set");
  });

  it("says a silent board did not answer", () => {
    expect(describeProbe(NO_ANSWER)).toEqual([
      "No answer to DETECT: no RNode firmware runs, or an app holds the board over Bluetooth",
    ]);
  });
});

describe("describePort", () => {
  it("gives the USB ids in hex", () => {
    expect(describePort({ usbVendorId: 0x303a, usbProductId: 0x1001 })).toBe(
      "USB 0x303a:0x1001",
    );
    expect(describePort({})).toBe(
      "not a USB port, or the browser gave no USB ids",
    );
  });
});
