import { describe, expect, it } from "vitest";

import { toHex } from "@/shared/lib/bytes.ts";
import {
  FAKE_OLD_FIRMWARE_HASH,
  FakeBoard,
  type FakeBoardScenario,
} from "@/shared/lib/fakeBoard";
import { SerialLink } from "@/shared/lib/serial";

import { probeBoard } from "./probe.ts";

const TIME_SCALE = 0.01;

const probe = async (scenario: FakeBoardScenario = {}) => {
  const board = new FakeBoard({ bootMs: 50, ...scenario });
  const link = await SerialLink.open(board.port);
  const result = await probeBoard(link, { timeScale: TIME_SCALE });
  await link.close();
  return { board, result };
};

describe("probeBoard", () => {
  it("asks our build once, past the log lines in between", async () => {
    const { board, result } = await probe({ forkVersion: "1.86-tema.7" });
    expect(result.forkVersion).toBe("1.86-tema.7");
    const asked = board.received.filter((frame) => frame.command === 0xef);
    expect(asked).toHaveLength(1);
    expect([...asked[0].payload]).toEqual([0x00]);
  });

  it("takes silence as firmware that is not ours", async () => {
    const { result } = await probe({ forkVersion: null });
    expect(result).toMatchObject({
      answered: true,
      firmware: { version: "1.85" },
      forkVersion: null,
      deviceInfo: { state: "valid" },
    });
  });

  it("prints the minor version with two digits", async () => {
    const { result } = await probe({ firmwareVersion: "1.5" });
    expect(result.firmware?.version).toBe("1.05");
  });

  it("reads what a working board says, and changes nothing", async () => {
    const { board, result } = await probe({
      radio: {
        frequency: 868_825_000,
        bandwidth: 125_000,
        txPower: 14,
        spreadingFactor: 7,
        codingRate: 7,
      },
    });
    expect(result).toMatchObject({
      answered: true,
      firmware: { version: "1.85", build: 1234 },
      forkVersion: "1.85-tema.1",
      boardModel: 0x3f,
      isHeltecV4: true,
      runningHash: toHex(FAKE_OLD_FIRMWARE_HASH),
      storedHash: toHex(FAKE_OLD_FIRMWARE_HASH),
      deviceInfo: { state: "valid" },
      radio: {
        frequencyHz: 868_825_000,
        bandwidthHz: 125_000,
        txPowerDbm: 14,
        spreadingFactor: 7,
        codingRate: 7,
      },
    });
    expect(board.bootCount).toBe(0);
    expect(board.savedRadio).toBeNull();
    expect(board.radio).toEqual({
      frequency: 868_825_000,
      bandwidth: 125_000,
      txPower: 14,
      spreadingFactor: 7,
      codingRate: 7,
    });
  });

  it("reports radio settings never set as zeros", async () => {
    const { result } = await probe();
    expect(result.radio).toEqual({
      frequencyHz: 0,
      bandwidthHz: 0,
      txPowerDbm: 0,
      spreadingFactor: 0,
      codingRate: 0,
    });
  });

  it("gets no answer from a blank board", async () => {
    const { result } = await probe({ blank: true, provisioned: false });
    expect(result).toMatchObject({ answered: false, firmware: null });
  });

  it("gets no answer while a Bluetooth app holds the board", async () => {
    const { result } = await probe({ bluetoothHostConnected: true });
    expect(result.answered).toBe(false);
  });

  it("recognises another board model", async () => {
    const { result } = await probe({ boardModel: 0x10 });
    expect(result).toMatchObject({ boardModel: 0x10, isHeltecV4: false });
  });

  it("knows a board without device info", async () => {
    const { result } = await probe({ provisioned: false });
    expect(result.deviceInfo).toEqual({ state: "missing" });
  });
});
