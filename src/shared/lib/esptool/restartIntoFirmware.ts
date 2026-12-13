import { sleep } from "../sleep.ts";

/** The two control lines esptool-js's Transport drives. */
export interface ResetLines {
  setDTR(state: boolean): Promise<void>;
  setRTS(state: boolean): Promise<void>;
}

/**
 * Restarts the chip into the firmware just written, as esptool's
 * HardReset does on USB: IO0 released (DTR off), EN held low (RTS on) for
 * 200 ms, then released. esptool-js 0.7.1's own HardReset only releases
 * RTS without asserting it first, so after a flash the ESP32-S3 stayed in
 * the flasher and never answered. The chip may drop off USB as it
 * restarts, so a failure to release RTS is ignored.
 */
export const restartIntoFirmware = async (
  lines: ResetLines,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<void> => {
  await lines.setDTR(false);
  await lines.setRTS(true);
  await wait(200);
  try {
    await lines.setRTS(false);
  } catch {
    // The port went away with the restart.
  }
  await wait(200);
};
