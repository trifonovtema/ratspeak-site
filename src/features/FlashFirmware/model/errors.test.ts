import { describe, expect, it } from "vitest";

import { ReleaseError } from "@/entities/Release";
import { BoardError, EepromLockedError } from "@/entities/RnodeBoard";
import { BootloaderConnectError, WrongChipError } from "@/shared/lib/device";

import { classifyFlashError, FlashError } from "./errors.ts";

const lost = () =>
  new DOMException("The device has been lost.", "NetworkError");

describe("classifyFlashError", () => {
  it.each([
    [new ReleaseError("network", "HTTP 503"), "downloadFailed"],
    [new ReleaseError("checksum-mismatch", "sha256"), "fileCorrupt"],
    [new ReleaseError("app-hash-mismatch", "x"), "fileCorrupt"],
    [
      new BootloaderConnectError("Failed to connect with the device"),
      "bootloaderUnreachable",
    ],
    [new BoardError("board-silent"), "boardSilent"],
    [new BoardError("port-lost"), "portLost"],
    [new BoardError("hash-not-kept"), "hashNotKept"],
    [new BoardError("firmware-mismatch"), "firmwareMismatch"],
    [new EepromLockedError(), "deviceInfoWriteFailed"],
    [new FlashError("deviceInfoWriteFailed"), "deviceInfoWriteFailed"],
    [new Error("weird"), "unknown"],
  ])("%s -> %s", (error, code) => {
    expect(classifyFlashError(error, "write").code).toBe(code);
  });

  it("keeps the chip esptool found", () => {
    expect(
      classifyFlashError(new WrongChipError("ESP32"), "connect"),
    ).toMatchObject({
      code: "wrongChip",
      chip: "ESP32",
    });
  });

  it("reads a lost device while connecting as a busy port, later as a disconnect", () => {
    const busy = new DOMException(
      "Failed to open serial port.",
      "NetworkError",
    );
    expect(classifyFlashError(busy, "connect").code).toBe("portBusy");
    expect(classifyFlashError(lost(), "write").code).toBe("disconnected");
    expect(classifyFlashError(lost(), "erase").code).toBe("disconnected");
  });

  it("keeps the technical detail for the log", () => {
    expect(classifyFlashError(lost(), "write").detail).toBe(
      "NetworkError: The device has been lost.",
    );
  });
});
