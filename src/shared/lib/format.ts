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
