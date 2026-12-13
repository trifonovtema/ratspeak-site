import { toHex } from "@/shared/lib/bytes.ts";
import type { SerialLink } from "@/shared/lib/serial";

import {
  detectBoard,
  readBoardModel,
  readDeviceInfo,
  readFirmwareVersion,
  readForkVersion,
  readPlatform,
  readRadioSettings,
  readRunningFirmwareHash,
  readStoredFirmwareHash,
  type LinkOptions,
} from "./boardLink.ts";
import type { DeviceInfo } from "./deviceInfo.ts";
import {
  BOARD_HELTEC32_V4,
  BOARD_HELTEC32_V4_R8,
  PLATFORM_ESP32,
} from "./protocol.ts";
import type { RadioSettings } from "./radio.ts";

/** What a board told about itself over USB, without changing anything. */
export interface BoardProbe {
  /** The firmware answered DETECT. No answer: no RNode firmware, or a Bluetooth host holds the board. */
  answered: boolean;
  /** "1.86", and the build number when the firmware sends one. */
  firmware: { version: string; build: number | null } | null;
  /** Our build, e.g. "1.86-tema.1"; null: no answer (upstream firmware, or ours before tema.1). */
  forkVersion: string | null;
  /** The board model byte (Boards.h), null when unknown. */
  boardModel: number | null;
  /** A Heltec V4 (ESP32), per the board model; null when unknown. */
  isHeltecV4: boolean | null;
  /** SHA-256 of the running firmware, hex. */
  runningHash: string | null;
  /** The firmware hash stored on the board, hex. */
  storedHash: string | null;
  /** null: the board gave no whole answer. */
  deviceInfo: DeviceInfo | null;
  /** The radio settings in use; a value of 0 means not set. */
  radio: RadioSettings | null;
}

export const NO_ANSWER: BoardProbe = {
  answered: false,
  firmware: null,
  forkVersion: null,
  boardModel: null,
  isHeltecV4: null,
  runningHash: null,
  storedHash: null,
  deviceInfo: null,
  radio: null,
};

/**
 * Asks an open, running board what it is: only queries, no writes, no
 * restart, and DTR/RTS untouched (SerialLink). The firmware answers DETECT
 * within a second once it runs; `detectMs` allows for one still starting.
 */
export const probeBoard = async (
  link: SerialLink,
  options: LinkOptions & { detectMs?: number } = {},
): Promise<BoardProbe> => {
  const answered = await detectBoard(link, {
    ...options,
    timeoutMs: options.detectMs ?? 5_000,
  });
  if (!answered) return NO_ANSWER;
  const firmware = await readFirmwareVersion(link, options);
  const forkVersion = await readForkVersion(link, options);
  const boardModel = await readBoardModel(link, options);
  const platform = await readPlatform(link, options);
  const running = await readRunningFirmwareHash(link, options);
  const stored = await readStoredFirmwareHash(link, options);
  const deviceInfo = await readDeviceInfo(link, options);
  const radio = await readRadioSettings(link, options);
  return {
    answered,
    firmware,
    forkVersion,
    boardModel,
    isHeltecV4:
      boardModel === null
        ? null
        : (boardModel === BOARD_HELTEC32_V4 ||
            boardModel === BOARD_HELTEC32_V4_R8) &&
          (platform === null || platform === PLATFORM_ESP32),
    runningHash: running ? toHex(running) : null,
    storedHash: stored ? toHex(stored) : null,
    deviceInfo,
    radio,
  };
};
