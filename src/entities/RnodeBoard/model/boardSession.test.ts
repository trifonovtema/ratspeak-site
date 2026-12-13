import { describe, expect, it } from "vitest";

import { toHex } from "@/shared/lib/bytes.ts";
import {
  createFakeSerialApi,
  FAKE_OLD_FIRMWARE_HASH,
  FakeBoard,
  type FakeBoardScenario,
} from "@/shared/lib/fakeBoard";

import {
  applyRadioSettings,
  readDeviceInfo,
  writeEeprom,
  EepromLockedError,
} from "./boardLink.ts";
import { BoardSession, storeFirmwareHash } from "./boardSession.ts";
import { buildDeviceInfoWrites } from "./deviceInfo.ts";
import { STANDARD_RADIO } from "./radio.ts";

const TIME_SCALE = 0.01;

const setup = (
  scenario: FakeBoardScenario = {},
  askForPort = () => Promise.resolve(null),
) => {
  const board = new FakeBoard({ bootMs: 50, ...scenario });
  const serial = createFakeSerialApi(board);
  const session = new BoardSession({
    serial,
    port: board.port,
    timeScale: TIME_SCALE,
    askForPort,
  });
  return { board, session };
};

describe("BoardSession", () => {
  it("connects and detects the board", async () => {
    const { session } = setup();
    await expect(session.connect()).resolves.toBeDefined();
    await session.close();
  });

  it("reports a board held by a Bluetooth host as silent", async () => {
    const { session } = setup({ bluetoothHostConnected: true });
    await expect(session.connect()).rejects.toMatchObject({
      code: "board-silent",
    });
    await session.close();
  });

  it("finds the board again after it restarts as a new USB device", async () => {
    const { board, session } = setup({ reenumerate: true });
    await session.connect();
    const before = board.ports.length;
    await session.restart();
    expect(board.ports.length).toBe(before + 1);
    expect(board.bootCount).toBe(1);
    await session.close();
  });

  it("asks for the port when it does not come back, and fails without one", async () => {
    let asked = 0;
    const { board, session } = setup({}, () => {
      asked += 1;
      return Promise.resolve(null);
    });
    await session.connect();
    board.port.lose(); // gone for good: no new port appears
    await expect(session.connect()).rejects.toMatchObject({
      code: "port-lost",
    });
    expect(asked).toBe(1);
  });
});

describe("storeFirmwareHash", () => {
  it("stores the hash of the running firmware and reads it back", async () => {
    const { board, session } = setup({ firmwareHashStored: false });
    await session.connect();
    const result = await storeFirmwareHash(session, FAKE_OLD_FIRMWARE_HASH);
    expect(result).toEqual({ runningMatches: true });
    expect(toHex(board.targetHash)).toBe(toHex(FAKE_OLD_FIRMWARE_HASH));
    expect(board.hwReady).toBe(true);
    await session.close();
  });

  it("refuses a hash for firmware the board does not run when asked to", async () => {
    const { session } = setup();
    await session.connect();
    await expect(
      storeFirmwareHash(session, new Uint8Array(32).fill(7), {
        requireRunning: true,
      }),
    ).rejects.toMatchObject({ code: "firmware-mismatch" });
    await session.close();
  });

  it("does not call a board that has not hashed its image yet a mismatch", async () => {
    // Without device info at boot the firmware reports a hash of zeros.
    const { session } = setup({
      provisioned: false,
      firmwareHashStored: false,
    });
    await session.connect();
    const result = await storeFirmwareHash(session, FAKE_OLD_FIRMWARE_HASH, {
      requireRunning: true,
    });
    expect(result).toEqual({ runningMatches: null });
    await session.close();
  });
});

describe("device info and radio over the link", () => {
  it("writes a device-info block to an erased board", async () => {
    const { board, session } = setup({ provisioned: false });
    const link = await session.connect();
    expect(await readDeviceInfo(link, { timeScale: TIME_SCALE })).toEqual({
      state: "missing",
    });
    await writeEeprom(link, buildDeviceInfoWrites(99, 1765584000), {
      timeScale: TIME_SCALE,
    });
    expect(await readDeviceInfo(link, { timeScale: TIME_SCALE })).toMatchObject(
      {
        state: "valid",
        serial: 99,
      },
    );
    expect(board.deviceInfoValid).toBe(true);
    await session.close();
  });

  it("asks again once when the ROM_READ reply is cut short", async () => {
    const { session } = setup({ shortRomReads: 1 });
    const link = await session.connect();
    expect(await readDeviceInfo(link, { timeScale: TIME_SCALE })).toMatchObject(
      { state: "valid" },
    );
    await session.close();
  });

  it("takes two cut-off ROM_READ replies as no answer", async () => {
    const { session } = setup({ shortRomReads: 2 });
    const link = await session.connect();
    expect(await readDeviceInfo(link, { timeScale: TIME_SCALE })).toBeNull();
    await session.close();
  });

  it("reports a locked EEPROM", async () => {
    const { session } = setup({ provisioned: true });
    const link = await session.connect();
    await expect(
      writeEeprom(link, buildDeviceInfoWrites(1, 1), { timeScale: TIME_SCALE }),
    ).rejects.toBeInstanceOf(EepromLockedError);
    await session.close();
  });

  it("saves the standard radio settings and restarts the board", async () => {
    const { board, session } = setup();
    const link = await session.connect();
    await expect(
      applyRadioSettings(link, STANDARD_RADIO, { timeScale: TIME_SCALE }),
    ).resolves.toBe("saved");
    expect(board.savedRadio).toEqual({
      frequency: 868_825_000,
      bandwidth: 125_000,
      txPower: 14,
      spreadingFactor: 7,
      codingRate: 7,
    });
    expect(board.bootCount).toBe(1);
    await session.close();
  });

  it("saves nothing when the radio does not start (hw=0)", async () => {
    const { board, session } = setup({ firmwareHashStored: false });
    const link = await session.connect();
    await expect(
      applyRadioSettings(link, STANDARD_RADIO, { timeScale: TIME_SCALE }),
    ).resolves.toBe("radio-off");
    expect(board.savedRadio).toBeNull();
    await session.close();
  });
});
