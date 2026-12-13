import type { SerialApi, SerialPortLike } from "../serial/index.ts";

export interface FlashImage {
  offset: number;
  data: Uint8Array;
}

export type WriterStage = "connecting" | "erasing" | "writing" | "restarting";

export interface WriteImagesOptions {
  port: SerialPortLike;
  /** esptool's chip name, e.g. "ESP32-S3"; anything else stops before erasing. */
  expectedChip: string;
  eraseAll: boolean;
  images: FlashImage[];
  baudRate: number;
  onStage: (stage: WriterStage) => void;
  onProgress: (imageIndex: number, written: number, total: number) => void;
  /** A whole line of the writer's own. */
  onLog?: (line: string) => void;
  /**
   * The flasher's terminal output as it comes: a line ends with a newline,
   * a piece without one is continued by the next (shared/lib/boardLog
   * joins them).
   */
  onOutput?: (text: string) => void;
}

/**
 * Writes flash images through the ESP32 ROM bootloader, like
 * `esptool write-flash` in the firmware fork's ratspeak/tools/flash.sh:
 * reset into the bootloader, optionally erase everything, write, then
 * hard-reset into the new firmware. The port is closed when it returns.
 */
export interface ImageWriter {
  writeImages(options: WriteImagesOptions): Promise<{ chip: string }>;
}

/** The board answered, but it is not the chip the firmware is built for. */
export class WrongChipError extends Error {
  readonly chip: string;
  constructor(chip: string) {
    super(`unexpected chip ${chip}`);
    this.name = "WrongChipError";
    this.chip = chip;
  }
}

/** esptool could not talk to the ROM bootloader. */
export class BootloaderConnectError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BootloaderConnectError";
  }
}

/**
 * Hardware access for the flashing features, chosen once in `app`:
 * Web Serial and esptool-js, or the simulated board for e2e tests.
 */
export interface Devices {
  /** Null when the browser has no Web Serial. */
  serial: SerialApi | null;
  writer: ImageWriter;
  /** Multiplies every wait and timeout; the simulated board runs at 1/100. */
  timeScale: number;
  simulated: boolean;
}
