/*
 * Build-time settings (Vite env, see .env*).
 */

/** latest.json of the release to offer; relative URLs resolve against the page. */
export const RELEASE_INDEX_URL =
  import.meta.env.VITE_RELEASE_INDEX_URL || "/releases/local/latest.json";

/** The e2e build drives a simulated board instead of Web Serial. */
export const DEVICE_MOCK = import.meta.env.VITE_DEVICE_MOCK === "1";
