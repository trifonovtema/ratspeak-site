import QRCode from "qrcode";
import type { Plugin } from "vite";

import { NETWORK_SETUP_CODE } from "../src/shared/config/networkSetup.ts";

/*
 * `virtual:network-setup-qr`: the Join the network page's setup code as QR
 * pictures, drawn at build time so visitors never load a QR library.
 *
 *   svg   data URL, shown on the page (sharp at any size)
 *   png   data URL, the "Save QR" file: a phone's gallery and Ratspeak's
 *         "choose a photo" read PNG, not SVG
 */
const ID = "virtual:network-setup-qr";
const RESOLVED = `\0${ID}`;

export const setupQrModule = async (text: string): Promise<string> => {
  // A 4-module quiet zone, as the app draws its own QR codes.
  const options = { errorCorrectionLevel: "M", margin: 4 } as const;
  const svg = await QRCode.toString(text, { ...options, type: "svg" });
  const png = await QRCode.toDataURL(text, { ...options, width: 768 });
  const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  return [
    `export const svg = ${JSON.stringify(svgUrl)};`,
    `export const png = ${JSON.stringify(png)};`,
    "",
  ].join("\n");
};

export const setupQrPlugin = (): Plugin => ({
  name: "network-setup-qr",
  resolveId: (id) => (id === ID ? RESOLVED : null),
  load: (id) => (id === RESOLVED ? setupQrModule(NETWORK_SETUP_CODE) : null),
});
