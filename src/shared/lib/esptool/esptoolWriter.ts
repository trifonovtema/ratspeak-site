import { toHex } from "../bytes.ts";
import { md5 } from "../md5.ts";
import { restartIntoFirmware } from "./restartIntoFirmware.ts";
import {
  BootloaderConnectError,
  WrongChipError,
  type ImageWriter,
  type WriteImagesOptions,
} from "../device/index.ts";

/**
 * ImageWriter on esptool-js. The library (with its stub flashers) is loaded
 * only when a flash starts. Mirrors flash.sh: `--chip esp32s3 --before
 * default-reset --after hard-reset write-flash -z`, flash mode, frequency
 * and size kept as the images carry them. Like esptool, every image is
 * read back as an MD5 from flash and compared after writing.
 */
export const esptoolWriter: ImageWriter = {
  async writeImages({
    port,
    expectedChip,
    eraseAll,
    images,
    baudRate,
    onStage,
    onProgress,
    onLog,
    onOutput,
  }: WriteImagesOptions) {
    const { ESPLoader, Transport } = await import("esptool-js");
    const transport = new Transport(port as SerialPort, false);
    // esptool-js writes "Connecting..." without a newline and ends it
    // later: pass the pieces on as they are, the log joins them.
    const terminal = {
      clean: () => undefined,
      writeLine: (line: string) => onOutput?.(`${line}\n`),
      write: (text: string) => onOutput?.(text),
    };
    const loader = new ESPLoader({
      transport,
      baudrate: baudRate,
      romBaudrate: 115200,
      terminal,
    });
    try {
      onStage("connecting");
      try {
        await loader.main("default_reset");
      } catch (cause) {
        throw new BootloaderConnectError(
          cause instanceof Error ? cause.message : String(cause),
        );
      }
      const chip = loader.chip.CHIP_NAME;
      if (chip !== expectedChip) throw new WrongChipError(chip);
      if (eraseAll) {
        onStage("erasing");
        await loader.eraseFlash();
      }
      onStage("writing");
      onLog?.(
        `Writing ${images.length} images at ${baudRate} baud, compressed, each checked by MD5 after writing`,
      );
      await loader.writeFlash({
        fileArray: images.map(({ offset, data }) => ({
          address: offset,
          data,
        })),
        flashMode: "keep",
        flashFreq: "keep",
        flashSize: "keep",
        eraseAll: false,
        compress: true,
        reportProgress: onProgress,
        calculateMD5Hash: (image) => toHex(md5(image)),
      });
      onStage("restarting");
      onLog?.("Restarting into the firmware (EN low 200 ms, IO0 high)...");
      await restartIntoFirmware(transport, undefined, onLog);
      return { chip };
    } finally {
      await transport.disconnect().catch(() => undefined);
    }
  },
};
