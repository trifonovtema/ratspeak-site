import { sleep } from "../sleep.ts";
import {
  BootloaderConnectError,
  WrongChipError,
  type ImageWriter,
  type WriteImagesOptions,
} from "../device/index.ts";
import type { FakeBoard } from "./fakeBoard.ts";

const APP_OFFSET = 0x10000;
const STEP_MS = 15;

/**
 * esptool on the simulated board: the same stages, a fraction of the time,
 * and terminal output shaped like esptool-js's (a "Connecting..." ended
 * later, a "Writing at" line per block).
 */
export const createFakeImageWriter = (board: FakeBoard): ImageWriter => ({
  async writeImages({
    port,
    expectedChip,
    eraseAll,
    images,
    onStage,
    onProgress,
    onOutput,
  }: WriteImagesOptions) {
    const say = (text: string) => onOutput?.(text);
    onStage("connecting");
    say("esptool.js\n");
    say("Serial port WebSerial VendorID 0x303a ProductID 0x1001\n");
    say("Connecting...");
    await sleep(STEP_MS);
    if (port !== board.port || board.port.lost) {
      throw new DOMException("Failed to open serial port.", "NetworkError");
    }
    // esptool opens the port itself: the site must have closed its own
    // connection to the board first.
    if (board.port.isOpen) {
      throw new DOMException("The port is already open.", "InvalidStateError");
    }
    if (board.scenario.bootloaderUnreachable) {
      throw new BootloaderConnectError("Failed to connect with the device");
    }
    // What the site had said over KISS by the time esptool took over.
    board.commandsBeforeWrite = board.received.map((frame) => frame.command);
    say("\n\r");
    say("Detecting chip type... \n");
    const chip = board.scenario.chip ?? "ESP32-S3";
    say(`${chip}\n`);
    if (chip !== expectedChip) throw new WrongChipError(chip);
    say(`Chip is ${chip} (simulated)\n`);
    // esptool-js prints the factory MAC; the log keeps its maker part only.
    say("MAC: 48:ca:43:3a:5b:7c\n");
    if (eraseAll) {
      onStage("erasing");
      say("Erasing flash (this may take a while)...\n");
      await sleep(STEP_MS);
      board.eraseFlash();
      say(`Chip erase completed successfully in ${STEP_MS / 1000}s\n`);
    }
    onStage("writing");
    const total = images.reduce((sum, image) => sum + image.data.length, 0);
    const cutAt = board.scenario.disconnectWhileWritingAt;
    let done = 0;
    for (const [index, image] of images.entries()) {
      const size = image.data.length;
      for (let step = 1; step <= 4; step += 1) {
        const before = Math.round((size * (step - 1)) / 4);
        say(
          `Writing at 0x${(image.offset + before).toString(16)}... (${step * 25}%)\n`,
        );
        await sleep(STEP_MS);
        const written = Math.round((size * step) / 4);
        if (cutAt !== undefined && (done + written) / total >= cutAt) {
          board.port.lose();
          throw new DOMException("The device has been lost.", "NetworkError");
        }
        onProgress(index, written, size);
      }
      done += size;
      say(
        `Wrote ${size} bytes at 0x${image.offset.toString(16)} in ${(4 * STEP_MS) / 1000} seconds.\n`,
      );
      say("Hash of data verified.\n");
      if (image.offset === APP_OFFSET) {
        board.runningHash = image.data.slice(image.data.length - 32);
        board.hasFirmware = true;
        board.firmwareVersion = board.flashedVersion;
        board.forkVersion = board.flashedForkVersion;
        // 1.86-tema.2 has CMD_FORK_SETTINGS; what the menu stored stays.
        board.forkSettings ??= board.defaultForkSettings();
      }
    }
    say("Leaving...\n");
    onStage("restarting");
    board.restart();
    return { chip };
  },
});
