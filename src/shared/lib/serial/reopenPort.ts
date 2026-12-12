import { sleep } from "../sleep.ts";
import { SerialLink } from "./serialLink.ts";
import type { SerialApi, SerialPortLike } from "./types.ts";

export interface ReopenOptions {
  timeoutMs: number;
  intervalMs: number;
  baudRate?: number;
}

const sameDevice = (a: SerialPortLike, b: SerialPortLike) => {
  const x = a.getInfo();
  const y = b.getInfo();
  return x.usbVendorId === y.usbVendorId && x.usbProductId === y.usbProductId;
};

/**
 * Opens the board's port again after it restarted. The ESP32-S3 drops off
 * USB while it restarts; when it returns, the browser may hand out a new
 * port object for it (already permitted, so no prompt). Tries the old one,
 * then any permitted port with the same USB IDs, until the timeout.
 * Null when none opens: the user has to pick the port again.
 */
export const reopenPort = async (
  serial: SerialApi | null,
  previous: SerialPortLike,
  { timeoutMs, intervalMs, baudRate = 115200 }: ReopenOptions,
): Promise<SerialLink | null> => {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const candidates = [previous];
    if (serial) {
      for (const port of await serial.getPorts()) {
        if (port !== previous && sameDevice(port, previous)) {
          candidates.push(port);
        }
      }
    }
    for (const port of candidates) {
      try {
        return await SerialLink.open(port, baudRate);
      } catch {
        // Not back yet, or a stale object for a device that re-enumerated.
      }
    }
    if (Date.now() >= deadline) return null;
    await sleep(intervalMs);
  }
};
