/*
 * Build-time settings (Vite env, see .env*). The release base URL always
 * ends with a slash so file names resolve inside it.
 */
const withTrailingSlash = (url: string) =>
  url.endsWith("/") ? url : `${url}/`;

export const RELEASES_BASE_URL = withTrailingSlash(
  import.meta.env.VITE_RELEASES_BASE_URL || "/releases/latest/",
);

/** The e2e build drives a simulated board instead of Web Serial. */
export const DEVICE_MOCK = import.meta.env.VITE_DEVICE_MOCK === "1";
