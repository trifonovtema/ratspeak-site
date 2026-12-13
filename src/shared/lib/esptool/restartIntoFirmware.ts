import { sleep } from "../sleep.ts";

/** The two control lines esptool-js's Transport drives. */
export interface ResetLines {
  setDTR(state: boolean): Promise<void>;
  setRTS(state: boolean): Promise<void>;
}

/**
 * Restarts the chip into the firmware just written, like esptool's
 * HardReset: IO0 released (DTR off), EN held low (RTS on), then released
 * (200 ms each way, esptool's USB timing; it uses 100 ms on a USB-Serial/
 * JTAG chip). esptool-js 0.7.1's own HardReset only releases RTS without
 * asserting it first, so after a flash the ESP32-S3 stayed in the flasher
 * and never answered (espressif/esptool-js#279, fixed for 0.8.0: switch
 * back to loader.after("hard_reset") once that is out). The firmware is
 * already written and verified here, so a port that vanishes mid-sequence
 * is only reported: the reconnect that follows tells whether the board
 * came up.
 */
export const restartIntoFirmware = async (
  lines: ResetLines,
  wait: (ms: number) => Promise<void> = sleep,
  onLog?: (line: string) => void,
): Promise<void> => {
  try {
    await lines.setDTR(false);
    await lines.setRTS(true);
    await wait(200);
    await lines.setRTS(false);
  } catch (error) {
    onLog?.(
      `restart signal not sent fully (${error instanceof Error ? error.message : String(error)})`,
    );
  }
  await wait(200);
};
