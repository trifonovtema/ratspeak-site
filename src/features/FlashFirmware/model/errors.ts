import { ReleaseError } from "@/entities/Release";
import { BoardError, EepromLockedError } from "@/entities/RnodeBoard";
import { BootloaderConnectError, WrongChipError } from "@/shared/lib/device";
import { errorMessage } from "@/shared/lib/errors.ts";

import type { FlashStepId } from "./plan.ts";

/** Every failure the user can be told about in plain words (i18n flash.errors.*). */
export type FlashErrorCode =
  | "downloadFailed"
  | "fileCorrupt"
  | "portBusy"
  | "bootloaderUnreachable"
  | "wrongChip"
  | "disconnected"
  | "portLost"
  | "boardSilent"
  | "deviceInfoLocked"
  | "deviceInfoWriteFailed"
  | "firmwareMismatch"
  | "hashNotKept"
  | "radioOff"
  | "unknown";

export interface FlashFailure {
  code: FlashErrorCode;
  /** Technical detail for the log and bug reports; never the main message. */
  detail: string;
  /** The chip esptool found, for wrongChip. */
  chip?: string;
}

/** Thrown by the flash runner itself for its own checks. */
export class FlashError extends Error {
  readonly code: FlashErrorCode;
  constructor(code: FlashErrorCode, message: string = code) {
    super(message);
    this.name = "FlashError";
    this.code = code;
  }
}

const BOARD_CODES: Record<BoardError["code"], FlashErrorCode> = {
  "port-lost": "portLost",
  "board-silent": "boardSilent",
  "firmware-mismatch": "firmwareMismatch",
  "hash-not-kept": "hashNotKept",
  // Only Board settings write CMD_FORK_SETTINGS; a flash never does.
  "settings-refused": "unknown",
};

/**
 * Turns whatever a step threw into a failure the page can explain. Web
 * Serial reports a vanished device as a NetworkError; while connecting
 * that means the port could not be opened (another program has it), later
 * it means the cable or board went away.
 */
export const classifyFlashError = (
  error: unknown,
  step: FlashStepId | null,
): FlashFailure => {
  const detail = errorMessage(error);
  if (error instanceof FlashError) return { code: error.code, detail };
  if (error instanceof ReleaseError) {
    return {
      code:
        error.kind === "network" || error.kind === "not-found"
          ? "downloadFailed"
          : "fileCorrupt",
      detail,
    };
  }
  if (error instanceof WrongChipError)
    return { code: "wrongChip", detail, chip: error.chip };
  if (error instanceof BootloaderConnectError)
    return { code: "bootloaderUnreachable", detail };
  if (error instanceof BoardError)
    return { code: BOARD_CODES[error.code], detail };
  // The board refused the write because its block is locked although the
  // read just before showed none: the read was wrong, not the board. Never
  // advise a fresh install (it would wipe a healthy board) for this.
  if (error instanceof EepromLockedError)
    return { code: "deviceInfoWriteFailed", detail };
  const name = error instanceof Error ? error.name : "";
  const text = error instanceof Error ? error.message : String(error);
  if (
    name === "InvalidStateError" ||
    /already open|Failed to open/i.test(text)
  ) {
    return { code: step === "connect" ? "portBusy" : "disconnected", detail };
  }
  if (
    name === "NetworkError" ||
    name === "NotFoundError" ||
    /device has been lost|disconnected/i.test(text)
  ) {
    return { code: step === "connect" ? "portBusy" : "disconnected", detail };
  }
  return { code: "unknown", detail };
};
