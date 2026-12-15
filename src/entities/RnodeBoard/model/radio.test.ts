import { describe, expect, it } from "vitest";

import {
  invalidRadioSettings,
  radioSettingFrames,
  STANDARD_RADIO,
} from "./radio.ts";

describe("radio settings", () => {
  it("accepts the network's standard settings", () => {
    expect(invalidRadioSettings(STANDARD_RADIO)).toEqual([]);
  });

  it("names settings outside RNS's limits", () => {
    expect(
      invalidRadioSettings({
        ...STANDARD_RADIO,
        spreadingFactor: 13,
        txPowerDbm: -1,
      }),
    ).toEqual(["spreadingFactor", "txPowerDbm"]);
  });

  it("keeps the TX power within what the Heltec V4's PA gives", () => {
    expect(invalidRadioSettings({ ...STANDARD_RADIO, txPowerDbm: 28 })).toEqual(
      [],
    );
    expect(invalidRadioSettings({ ...STANDARD_RADIO, txPowerDbm: 29 })).toEqual(
      ["txPowerDbm"],
    );
    expect(
      invalidRadioSettings({ ...STANDARD_RADIO, txPowerDbm: Number.NaN }),
    ).toEqual(["txPowerDbm"]);
  });

  it("sends frequency, bandwidth, power, SF and CR like rnode_kiss.py", () => {
    expect(radioSettingFrames(STANDARD_RADIO)).toEqual([
      [0x01, new Uint8Array([0x33, 0xc9, 0x37, 0xa8])],
      [0x02, new Uint8Array([0x00, 0x01, 0xe8, 0x48])],
      [0x03, new Uint8Array([14])],
      [0x04, new Uint8Array([7])],
      [0x05, new Uint8Array([7])],
    ]);
  });
});
