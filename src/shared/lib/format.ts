const UNITS = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

/** "2.7 MB" / "2,7 МБ" in the page's language (decimal units). */
export const formatBytes = (bytes: number, locale: string): string => {
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: UNITS[unit],
    unitDisplay: unit === 0 ? "long" : "short",
    maximumFractionDigits: unit === 0 || value >= 100 ? 0 : 1,
  }).format(value);
};

export const formatDate = (iso: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(iso));

/** 0x10000 */
export const formatOffset = (offset: number): string =>
  `0x${offset.toString(16)}`;

/** The radio numbers as the RNode protocol has them. */
export interface RadioNumbers {
  frequencyHz: number;
  bandwidthHz: number;
  spreadingFactor: number;
  codingRate: number;
  txPowerDbm: number;
}

/**
 * Radio settings as numbers in the page's language, units left to the
 * texts: "868.825" MHz / "868,825" МГц, "125" kHz, "7", "4/7", "14" dBm.
 */
export const formatRadio = (radio: RadioNumbers, locale: string) => {
  const number = (value: number, digits: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(
      value,
    );
  return {
    frequency: number(radio.frequencyHz / 1e6, 6),
    bandwidth: number(radio.bandwidthHz / 1e3, 3),
    sf: number(radio.spreadingFactor, 0),
    cr: `4/${number(radio.codingRate, 0)}`,
    power: number(radio.txPowerDbm, 0),
  };
};
