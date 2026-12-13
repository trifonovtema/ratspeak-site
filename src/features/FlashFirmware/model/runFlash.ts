import {
  downloadVerified,
  verifyAppImageHash,
  type FirmwareFile,
  type FirmwareRelease,
} from "@/entities/Release";
import {
  applyRadioSettings,
  BoardError,
  BoardSession,
  buildDeviceInfoWrites,
  randomSerial,
  readDeviceInfo,
  STANDARD_RADIO,
  storeFirmwareHash,
  writeEeprom,
} from "@/entities/RnodeBoard";
import type { BoardLog } from "@/shared/lib/boardLog";
import { fromHex } from "@/shared/lib/bytes.ts";
import type { Devices, FlashImage, WriterStage } from "@/shared/lib/device";
import type { SerialPortLike } from "@/shared/lib/serial";

import { classifyFlashError, FlashError } from "./errors.ts";
import type { FlashEvent, FlashOutcome } from "./flashState.ts";
import type { FlashPlan, FlashStepId } from "./plan.ts";

const STAGE_STEPS: Record<WriterStage, FlashStepId> = {
  connecting: "connect",
  erasing: "erase",
  writing: "write",
  restarting: "restart",
};

/** What the log says as each step starts. */
const STEP_LINES: Record<FlashStepId, string> = {
  download: "Downloading and checking the files",
  connect: "Connecting to the board's ROM bootloader (esptool-js)",
  erase: "Erasing the whole flash",
  write: "Writing the images",
  restart: "Restarting into the new firmware",
  deviceInfo: "Checking the device info (ROM_READ)",
  firmwareHash: "Storing the firmware hash",
  radio: "Saving the standard radio settings",
};

export type FlashLog = Pick<BoardLog, "line" | "error" | "output">;

const NO_LOG: FlashLog = {
  line: () => undefined,
  error: () => undefined,
  output: () => undefined,
};

export interface RunFlashOptions {
  devices: Devices;
  firmware: FirmwareRelease;
  plan: FlashPlan;
  /** The connected board's port; closed (esptool opens it). */
  port: SerialPortLike;
  emit: (event: FlashEvent) => void;
  /** The page's log (shared/lib/boardLog): the runner's steps, esptool's output, the failure. */
  log?: FlashLog;
  /** The board did not come back after a restart: let the user pick it again. */
  askForPort: () => Promise<SerialPortLike | null>;
  download?: (file: FirmwareFile) => Promise<Uint8Array>;
  now?: () => Date;
}

/**
 * The whole flash, as the fork's ratspeak/tools/flash.sh does it:
 * download and verify the images, write them with esptool (erasing first
 * for a fresh install), wait for the new firmware to answer, write the
 * device info if the board has none, store the firmware hash and restart;
 * after a fresh install also save the standard radio settings.
 * Never throws: the outcome or the failure arrives as an event. Resolves
 * with the board's port as it is at the end (a new object if the board
 * came back as one after a restart).
 */
export const runFlash = async ({
  devices,
  firmware,
  plan,
  port,
  emit,
  log: boardLog = NO_LOG,
  askForPort,
  download = downloadVerified,
  now = () => new Date(),
}: RunFlashOptions): Promise<SerialPortLike> => {
  let step: FlashStepId | null = null;
  const enter = (next: FlashStepId) => {
    if (next === step) return;
    step = next;
    boardLog.line(STEP_LINES[next]);
    emit({ type: "step", step: next });
  };
  const log = boardLog.line;
  log(
    `Flash: ${plan.mode === "fresh" ? "fresh install (erase first)" : "update"}, firmware ${firmware.forkVersion ?? firmware.version} (commit ${firmware.commit.slice(0, 7)}, ${firmware.chip}, ${firmware.baudRate} baud)`,
  );
  const linkOptions = { timeScale: devices.timeScale };
  const session = new BoardSession({
    serial: devices.serial,
    port,
    timeScale: devices.timeScale,
    askForPort,
  });

  try {
    enter("download");
    const images: FlashImage[] = [];
    for (const file of plan.images) {
      const data = await download(file);
      if (file.role === "app") await verifyAppImageHash(data, firmware.appHash);
      log(`${file.name}: ${data.length} bytes, SHA-256 ok`);
      images.push({ offset: file.offset, data });
    }

    const { chip } = await devices.writer.writeImages({
      port,
      expectedChip: firmware.chip,
      eraseAll: plan.eraseAll,
      images,
      baudRate: firmware.baudRate,
      onStage: (stage) => enter(STAGE_STEPS[stage]),
      onProgress: (index, written, total) =>
        emit({ type: "progress", index, written, total }),
      onLog: log,
      onOutput: boardLog.output,
    });
    enter("restart");
    log(`${chip}: written, waiting for the firmware to start`);
    await session.connect();

    enter("deviceInfo");
    const info = await readDeviceInfo(session.link, linkOptions);
    if (!info) throw new BoardError("board-silent", "no reply to ROM_READ");
    let deviceInfo: FlashOutcome["deviceInfo"] = "kept";
    if (info.state === "invalid") {
      throw new FlashError(
        "deviceInfoLocked",
        `device info locked but invalid (product ${info.product}, model ${info.model})`,
      );
    }
    if (info.state === "missing") {
      const serial = randomSerial();
      const madeAt = Math.floor(now().getTime() / 1000);
      await writeEeprom(
        session.link,
        buildDeviceInfoWrites(serial, madeAt),
        linkOptions,
      );
      const written = await readDeviceInfo(session.link, linkOptions);
      if (written?.state !== "valid") {
        throw new FlashError(
          "deviceInfoWriteFailed",
          `read back: ${written?.state ?? "no reply"}`,
        );
      }
      log("device info written");
      deviceInfo = "written";
      // The firmware hashes its own image only when it boots with device
      // info (rnodeconf restarts here too), so the check below needs a boot.
      log("restarting so the board checks its new device info");
      await session.restart();
    }

    enter("firmwareHash");
    await storeFirmwareHash(session, fromHex(firmware.appHash), {
      requireRunning: true,
    });
    log(`firmware hash stored: ${firmware.appHash.slice(0, 8)}...`);

    if (plan.steps.includes("radio")) {
      enter("radio");
      const radio = await applyRadioSettings(
        session.link,
        STANDARD_RADIO,
        linkOptions,
      );
      if (radio !== "saved") {
        throw new FlashError("radioOff", "RADIO_STATE stayed off");
      }
      log("standard radio settings saved, board restarting");
    }
    log(`Flash finished: ${chip}, device info ${deviceInfo}`);
    emit({ type: "finished", outcome: { chip, deviceInfo } });
  } catch (error) {
    const failure = classifyFlashError(error, step);
    boardLog.error(
      `Flash failed at "${step ?? "start"}" (${failure.code}): ${failure.detail}`,
    );
    emit({ type: "failed", failure });
  } finally {
    await session.close();
  }
  return session.currentPort;
};
