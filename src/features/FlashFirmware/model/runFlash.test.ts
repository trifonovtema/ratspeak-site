import { describe, expect, it } from "vitest";

import type { FirmwareFile, FirmwareRelease } from "@/entities/Release";
import { BoardLogStore } from "@/shared/lib/boardLog";
import { toHex } from "@/shared/lib/bytes.ts";
import type { Devices } from "@/shared/lib/device";
import {
  createFakeImageWriter,
  createFakeSerialApi,
  FakeBoard,
  type FakeBoardScenario,
  type FakeSerialPort,
} from "@/shared/lib/fakeBoard";
import { sha256Hex } from "@/shared/lib/sha256.ts";

import {
  flashReducer,
  initialFlashState,
  type FlashEvent,
} from "./flashState.ts";
import { buildFlashPlan, type FlashMode } from "./plan.ts";
import { runFlash } from "./runFlash.ts";

const makeRelease = async () => {
  const body = new Uint8Array(1000).map((_, i) => (i * 7) & 0xff);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", body));
  const app = new Uint8Array([...body, ...hash]);
  const blobs: Record<string, Uint8Array> = {
    "bootloader.bin": new Uint8Array(64).fill(1),
    "partitions.bin": new Uint8Array(32).fill(2),
    "boot_app0.bin": new Uint8Array(16).fill(3),
    "firmware.bin": app,
  };
  const layout: Array<[FirmwareFile["role"], string, number]> = [
    ["bootloader", "bootloader.bin", 0x0],
    ["partitions", "partitions.bin", 0x8000],
    ["boot_app0", "boot_app0.bin", 0xe000],
    ["app", "firmware.bin", 0x10000],
  ];
  const files: FirmwareFile[] = await Promise.all(
    layout.map(async ([role, name, offset]) => ({
      role,
      name,
      offset,
      url: `https://x/${name}`,
      size: blobs[name].length,
      sha256: await sha256Hex(blobs[name]),
    })),
  );
  const firmware: FirmwareRelease = {
    env: "heltec32v4pa_urns",
    chip: "ESP32-S3",
    version: "1.86",
    forkVersion: "1.86-tema.2",
    commit: "804fed3",
    baudRate: 921600,
    appHash: toHex(hash),
    files,
    source: { name: "s", url: "https://x/s", size: 1, sha256: "0".repeat(64) },
  };
  return { firmware, blobs, hash };
};

const flash = async (
  mode: FlashMode,
  scenario: FakeBoardScenario = {},
  askForPort: () => Promise<FakeSerialPort | null> = () =>
    Promise.resolve(null),
  onBoard?: (board: FakeBoard) => void,
) => {
  const { firmware, blobs, hash } = await makeRelease();
  const board = new FakeBoard({ bootMs: 40, ...scenario });
  onBoard?.(board);
  const devices: Devices = {
    serial: createFakeSerialApi(board),
    writer: createFakeImageWriter(board),
    timeScale: 0.01,
    simulated: true,
  };
  const events: FlashEvent[] = [];
  const log = new BoardLogStore(() => 0);
  const plan = buildFlashPlan(firmware, mode);
  await runFlash({
    devices,
    firmware,
    plan,
    port: board.port,
    emit: (event) => events.push(event),
    log,
    askForPort,
    download: (file) => Promise.resolve(blobs[file.name]),
  });
  const state = events.reduce(
    flashReducer,
    flashReducer(initialFlashState, { type: "started", plan }),
  );
  const lines = log
    .getSnapshot()
    .lines.map(({ text, level }) =>
      level === "error" ? `ERROR ${text}` : text,
    );
  return { board, events, state, hash, lines };
};

describe("runFlash", () => {
  it("updates a working board and keeps its device info", async () => {
    const { board, state, hash } = await flash("update");
    expect(state.status).toBe("done");
    expect(state.outcome).toEqual({ chip: "ESP32-S3", deviceInfo: "kept" });
    expect(Object.values(state.steps).every((s) => s === "done")).toBe(true);
    expect(state.images.every((image) => image.written === image.total)).toBe(
      true,
    );
    expect(board.targetHash).toEqual(hash);
    expect(board.hwReady).toBe(true);
  });

  it("logs its steps and esptool's output, one line per image's progress", async () => {
    const { lines } = await flash("update");
    expect(lines[0]).toBe(
      "Flash: update, firmware 1.86-tema.2 (commit 804fed3, ESP32-S3, 921600 baud)",
    );
    expect(lines).toContain("firmware.bin: 1032 bytes, SHA-256 ok");
    // "Connecting..." came without its newline and was ended later.
    expect(lines).toContain("Connecting...");
    expect(lines).not.toContain("");
    // Four blocks per image, one line each that ends at the last block.
    const progress = lines.filter((line) => line.startsWith("Writing at"));
    expect(progress).toHaveLength(4);
    expect(progress.every((line) => line.endsWith("(100%)"))).toBe(true);
    expect(lines.at(-1)).toBe("Flash finished: ESP32-S3, device info kept");
  });

  it("logs a failure with its step, code and detail", async () => {
    const { lines } = await flash("update", { bootloaderUnreachable: true });
    expect(lines.slice(-2)).toEqual([
      "Connecting...",
      'ERROR Flash failed at "connect" (bootloaderUnreachable): BootloaderConnectError: Failed to connect with the device',
    ]);
  });

  it("installs fresh: erases, writes new device info and the hash", async () => {
    const { board, state } = await flash("fresh", { provisioned: true });
    expect(state.status).toBe("done");
    expect(state.outcome?.deviceInfo).toBe("written");
    expect(board.deviceInfoValid).toBe(true);
    expect(board.hwReady).toBe(true);
    expect(board.savedRadio).toEqual({
      frequency: 868825000,
      bandwidth: 125000,
      spreadingFactor: 7,
      codingRate: 7,
      txPower: 14,
    });
  });

  it("restarts a freshly installed board after its device info, so it checks the running hash", async () => {
    const { events, state, hash } = await flash("fresh");
    expect(state.status).toBe("done");
    const lines = events.flatMap((e) => (e.type === "log" ? [e.line] : []));
    const restartAt = lines.indexOf(
      "restarting so the board checks its new device info",
    );
    expect(restartAt).toBeGreaterThan(
      lines.findIndex((l) => l.startsWith("device info written")),
    );
    expect(
      lines.slice(restartAt).some((l) => l.startsWith("firmware hash stored")),
    ).toBe(true);
    expect(hash).toHaveLength(32);
  });

  it("leaves the saved radio settings alone on an update", async () => {
    const { board, state } = await flash("update");
    expect(state.steps.radio).toBeUndefined();
    expect(board.savedRadio).toBeNull();
  });

  it("says so when the radio does not start after a fresh install", async () => {
    const { board, state } = await flash("fresh", { radioFails: true });
    expect(state.failure?.code).toBe("radioOff");
    expect(board.savedRadio).toBeNull();
    expect(board.hwReady).toBe(true);
  });

  it("gives a board without device info one during an update", async () => {
    const { board, state } = await flash("update", { provisioned: false });
    expect(state.outcome?.deviceInfo).toBe("written");
    expect(board.hwReady).toBe(true);
  });

  it("stops an update on a board whose device info is locked and broken", async () => {
    const { state } = await flash("update", {
      provisioned: false,
      damagedDeviceInfo: true,
    });
    expect(state.status).toBe("failed");
    expect(state.failure?.code).toBe("deviceInfoLocked");
  });

  it("reads the device info again when a reply comes back cut short", async () => {
    const { board, state } = await flash("update", { shortRomReads: 1 });
    expect(state.status).toBe("done");
    expect(state.outcome?.deviceInfo).toBe("kept");
    expect(board.deviceInfoValid).toBe(true);
  });

  it("never writes device info on the strength of cut-off replies", async () => {
    const { board, state, events } = await flash("update", {
      shortRomReads: 2,
    });
    expect(state.status).toBe("failed");
    expect(state.failure?.code).toBe("boardSilent");
    expect(board.deviceInfoValid).toBe(true);
    expect(
      events.some(
        (event) =>
          event.type === "failed" && event.failure.code === "deviceInfoLocked",
      ),
    ).toBe(false);
  });

  it("refuses another chip before writing anything", async () => {
    const { board, state } = await flash("fresh", { chip: "ESP32" });
    expect(state.failure).toMatchObject({ code: "wrongChip", chip: "ESP32" });
    expect(board.deviceInfoValid).toBe(true); // not erased
  });

  it("explains a cable pulled while writing", async () => {
    const { state } = await flash("update", { disconnectWhileWritingAt: 0.5 });
    expect(state.status).toBe("failed");
    expect(state.failure?.code).toBe("disconnected");
    expect(state.steps.write).toBe("active");
  });

  it("explains a board held by Bluetooth after flashing", async () => {
    const { state } = await flash("update", { bluetoothHostConnected: true });
    expect(state.failure?.code).toBe("boardSilent");
  });

  it("asks for the port again when the board does not come back by itself", async () => {
    let asked = 0;
    let fakeBoard: FakeBoard | null = null;
    const { state } = await flash(
      "update",
      { usbReturnMs: 60_000 },
      () => {
        asked += 1;
        return Promise.resolve(fakeBoard?.plugBackIn() ?? null);
      },
      (board) => {
        fakeBoard = board;
      },
    );
    // Once after flashing, once after the restart that applies the hash.
    expect(asked).toBe(2);
    expect(state.status).toBe("done");
  });

  it("fails plainly when the user does not pick the port again", async () => {
    const { state } = await flash("update", { usbReturnMs: 60_000 });
    expect(state.failure?.code).toBe("portLost");
  });

  it("reports the ROM bootloader not answering", async () => {
    const { state } = await flash("update", { bootloaderUnreachable: true });
    expect(state.failure?.code).toBe("bootloaderUnreachable");
  });
});
