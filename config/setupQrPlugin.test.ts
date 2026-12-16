import QRCode from "qrcode";
import { describe, expect, it } from "vitest";

import { NETWORK_SETUP_CODE } from "../src/shared/config/networkSetup.ts";
import { setupQrModule } from "./setupQrPlugin.ts";

const exported = (module: string, name: string) =>
  JSON.parse(
    new RegExp(`export const ${name} = (".*");`).exec(module)?.[1] ?? '""',
  ) as string;

describe("setupQrModule", () => {
  it("exports the setup code as an SVG and a PNG data URL", async () => {
    const module = await setupQrModule(NETWORK_SETUP_CODE);
    const svg = exported(module, "svg");
    expect(svg).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(exported(module, "png")).toMatch(/^data:image\/png;base64,/);
    // The same QR the library draws for that text: nothing else is encoded.
    const expected = await QRCode.toString(NETWORK_SETUP_CODE, {
      errorCorrectionLevel: "M",
      margin: 2,
      type: "svg",
    });
    expect(Buffer.from(svg.split(",")[1], "base64").toString()).toBe(expected);
  });
});
