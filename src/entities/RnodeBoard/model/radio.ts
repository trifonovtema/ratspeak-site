import { uint32BE } from "@/shared/lib/bytes.ts";

import {
  CMD_BANDWIDTH,
  CMD_CR,
  CMD_FREQUENCY,
  CMD_SF,
  CMD_TXPOWER,
} from "./protocol.ts";

export interface RadioSettings {
  frequencyHz: number;
  bandwidthHz: number;
  spreadingFactor: number;
  codingRate: number;
  txPowerDbm: number;
}

/**
 * What every board and app in this network uses (`make rs-radio` defaults
 * in ratspeak.mk, the settings profile, Ratspeak's "Heltec V4 boards"
 * preset). Boards on different settings hear nothing.
 */
export const STANDARD_RADIO: RadioSettings = {
  frequencyHz: 868_825_000,
  bandwidthHz: 125_000,
  spreadingFactor: 7,
  codingRate: 7,
  txPowerDbm: 14,
};

/** RNS's own limits, as rnode_kiss.py checks them. */
const LIMITS: Record<keyof RadioSettings, [number, number]> = {
  frequencyHz: [137_000_000, 3_000_000_000],
  bandwidthHz: [7_800, 1_625_000],
  spreadingFactor: [5, 12],
  codingRate: [5, 8],
  txPowerDbm: [0, 37],
};

/** Names of the settings outside their limits; empty when all are fine. */
export const invalidRadioSettings = (
  settings: RadioSettings,
): Array<keyof RadioSettings> =>
  (Object.keys(LIMITS) as Array<keyof RadioSettings>).filter((key) => {
    const value = settings[key];
    const [low, high] = LIMITS[key];
    return !Number.isInteger(value) || value < low || value > high;
  });

/** The frames rnode_kiss.py set_radio() sends, in its order. */
export const radioSettingFrames = (
  settings: RadioSettings,
): Array<[command: number, payload: Uint8Array]> => [
  [CMD_FREQUENCY, uint32BE(settings.frequencyHz)],
  [CMD_BANDWIDTH, uint32BE(settings.bandwidthHz)],
  [CMD_TXPOWER, new Uint8Array([settings.txPowerDbm])],
  [CMD_SF, new Uint8Array([settings.spreadingFactor])],
  [CMD_CR, new Uint8Array([settings.codingRate])],
];
