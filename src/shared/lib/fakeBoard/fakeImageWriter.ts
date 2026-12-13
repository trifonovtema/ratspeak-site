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

/** esptool on the simulated board: the same stages, a fraction of the time. */
export const createFakeImageWriter = (board: FakeBoard): ImageWriter => ({
  async writeImages({
    port,
    expectedChip,
    eraseAll,
    images,
    onStage,
    onProgress,
  }: WriteImagesOptions) {
    onStage("connecting");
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
    const chip = board.scenario.chip ?? "ESP32-S3";
    if (chip !== expectedChip) throw new WrongChipError(chip);
    if (eraseAll) {
      onStage("erasing");
      await sleep(STEP_MS);
      board.eraseFlash();
    }
    onStage("writing");
    const total = images.reduce((sum, image) => sum + image.data.length, 0);
    const cutAt = board.scenario.disconnectWhileWritingAt;
    let done = 0;
    for (const [index, image] of images.entries()) {
      const size = image.data.length;
      for (let step = 1; step <= 4; step += 1) {
        await sleep(STEP_MS);
        const written = Math.round((size * step) / 4);
        if (cutAt !== undefined && (done + written) / total >= cutAt) {
          board.port.lose();
          throw new DOMException("The device has been lost.", "NetworkError");
        }
        onProgress(index, written, size);
      }
      done += size;
      if (image.offset === APP_OFFSET) {
        board.runningHash = image.data.slice(image.data.length - 32);
        board.hasFirmware = true;
        board.firmwareVersion = board.flashedVersion;
        board.forkVersion = board.flashedForkVersion;
      }
    }
    onStage("restarting");
    board.restart();
    return { chip };
  },
});
