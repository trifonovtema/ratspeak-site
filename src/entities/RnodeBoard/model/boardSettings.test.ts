import { describe, expect, it } from "vitest";

import {
  createFakeSerialApi,
  FAKE_BT_PIN,
  FakeBoard,
  type FakeBoardScenario,
} from "@/shared/lib/fakeBoard";

import {
  readBoardSettings,
  startBluetoothPairing,
  unpairBluetooth,
} from "./boardLink.ts";
import { applyBoardSettings, BoardSession } from "./boardSession.ts";
import {
  boardSettingsProblems,
  displayTimeoutSeconds,
  parseBoardSettings,
  planBoardSettings,
  type BoardSettings,
  type BoardSettingsChange,
} from "./boardSettings.ts";
import {
  CMD_DIS_IA,
  CMD_DISP_INT,
  CMD_DISP_ROT,
  CMD_WIFI_MODE,
  CMD_WIFI_PSK,
  CMD_WIFI_SSID,
} from "./protocol.ts";

const TIME_SCALE = 0.01;

const setup = (scenario: FakeBoardScenario = {}) => {
  const board = new FakeBoard({ bootMs: 50, ...scenario });
  const session = new BoardSession({
    serial: createFakeSerialApi(board),
    port: board.port,
    timeScale: TIME_SCALE,
    askForPort: () => Promise.resolve(null),
  });
  return { board, session };
};

const erased = () => ({
  rom: new Uint8Array(200).fill(0xff),
  config: new Uint8Array(256).fill(0xff),
});

const asChange = (
  settings: BoardSettings,
  changes: Partial<BoardSettingsChange> = {},
): BoardSettingsChange => ({
  displayBrightness: settings.displayBrightness,
  displayTimeout: settings.displayTimeout,
  displayRotation: settings.displayRotation,
  bluetooth: settings.bluetooth,
  interferenceAvoidance: settings.interferenceAvoidance,
  wifiMode: settings.wifiMode,
  wifiChannel: settings.wifiChannel,
  wifiSsid: settings.wifiSsid,
  wifiPassword: null,
  ...changes,
});

describe("parseBoardSettings", () => {
  it("reads an erased board as the firmware's defaults", () => {
    const { rom, config } = erased();
    expect(parseBoardSettings(rom, config)).toEqual({
      displayBrightness: 255,
      displayTimeout: 15,
      displayRotation: null,
      bluetooth: false,
      interferenceAvoidance: false,
      wifiMode: "off",
      wifiChannel: 1,
      wifiSsid: "",
      wifiPasswordSet: false,
    });
  });

  it("reads stored values at the firmware's addresses", () => {
    const { rom, config } = erased();
    rom[0xb0] = 0x73;
    rom[0xb2] = 128;
    rom[0xb7] = 0x73;
    rom[0xb4] = 245;
    rom[0xb8] = 2;
    rom[0xb9] = 0x00;
    rom[0xba] = 0x02;
    rom[0xbb] = 6;
    config.set([...new TextEncoder().encode("Мой дом"), 0], 0x00);
    config.set([...new TextEncoder().encode("secret12"), 0], 0x21);
    expect(parseBoardSettings(rom, config)).toEqual({
      displayBrightness: 128,
      displayTimeout: 245,
      displayRotation: 2,
      bluetooth: true,
      interferenceAvoidance: true,
      wifiMode: "accessPoint",
      wifiChannel: 6,
      wifiSsid: "Мой дом",
      wifiPasswordSet: true,
    });
  });

  it("gives up on dumps too short to hold the settings", () => {
    const { rom, config } = erased();
    expect(parseBoardSettings(rom.slice(0, 40), config)).toBeNull();
    expect(parseBoardSettings(rom, config.slice(0, 10))).toBeNull();
  });
});

describe("displayTimeoutSeconds", () => {
  it("decodes the long stops like the firmware", () => {
    expect(displayTimeoutSeconds(30)).toBe(30);
    expect(displayTimeoutSeconds(240)).toBe(300);
    expect(displayTimeoutSeconds(250)).toBe(900);
    expect(displayTimeoutSeconds(255)).toBe(1800);
  });
});

describe("planBoardSettings", () => {
  const { rom, config } = erased();
  const current = parseBoardSettings(rom, config)!;

  it("sends nothing when nothing changed", () => {
    expect(planBoardSettings(current, asChange(current))).toEqual({
      live: [],
      restarting: [],
    });
  });

  it("ends a WiFi change with the mode, which restarts WiFi on it", () => {
    const plan = planBoardSettings(
      current,
      asChange(current, { wifiSsid: "home", wifiPassword: "password1" }),
    );
    expect(plan.live.map(([command]) => command)).toEqual([
      CMD_WIFI_SSID,
      CMD_WIFI_PSK,
      CMD_WIFI_MODE,
    ]);
    expect([...plan.live[0][1]]).toEqual([
      ...new TextEncoder().encode("home"),
      0,
    ]);
  });

  it("keeps the settings that restart the board apart, last", () => {
    const plan = planBoardSettings(
      current,
      asChange(current, {
        displayBrightness: 10,
        displayRotation: 1,
        interferenceAvoidance: true,
      }),
    );
    expect(plan.live.map(([command]) => command)).toEqual([CMD_DISP_INT]);
    expect(
      plan.restarting.map(([command, payload]) => [command, payload[0]]),
    ).toEqual([
      [CMD_DISP_ROT, 1],
      [CMD_DIS_IA, 0x00],
    ]);
  });
});

describe("boardSettingsProblems", () => {
  const { rom, config } = erased();
  const current = parseBoardSettings(rom, config)!;

  it("refuses a short password and a station without a network", () => {
    expect(
      boardSettingsProblems(
        asChange(current, { wifiMode: "station", wifiPassword: "short" }),
      ),
    ).toEqual(["wifiSsidMissing", "wifiPasswordShort"]);
  });

  it("counts the 32-byte limit in bytes, not characters", () => {
    expect(
      boardSettingsProblems(asChange(current, { wifiSsid: "ж".repeat(17) })),
    ).toEqual(["wifiSsidLong"]);
    expect(
      boardSettingsProblems(asChange(current, { wifiSsid: "ж".repeat(16) })),
    ).toEqual([]);
  });

  it("takes an empty password as an open network", () => {
    expect(
      boardSettingsProblems(asChange(current, { wifiPassword: "" })),
    ).toEqual([]);
  });
});

describe("board settings on a board", () => {
  it("saves every setting, restarting the board for the ones that need it", async () => {
    const { board, session } = setup();
    await session.connect();
    const before = await readBoardSettings(session.link, {
      timeScale: TIME_SCALE,
    });
    expect(before).not.toBeNull();
    const result = await applyBoardSettings(
      session,
      before!,
      asChange(before!, {
        displayBrightness: 64,
        displayTimeout: 240,
        displayRotation: 3,
        bluetooth: true,
        interferenceAvoidance: true,
        wifiMode: "accessPoint",
        wifiChannel: 11,
        wifiSsid: "ratspeak-board",
        wifiPassword: "long-enough",
      }),
    );
    expect(result.notKept).toEqual([]);
    expect(result.restarts).toBe(2);
    expect(board.bootCount).toBe(2);
    expect(board.wifiStarts).toBe(1);
    expect(result.settings).toMatchObject({
      displayBrightness: 64,
      displayRotation: 3,
      wifiSsid: "ratspeak-board",
      wifiPasswordSet: true,
    });
    await session.close();
  });

  it("removes the WiFi password when asked for an open network", async () => {
    const { session } = setup();
    await session.connect();
    const options = { timeScale: TIME_SCALE };
    let now = (await readBoardSettings(session.link, options))!;
    ({ settings: now } = await applyBoardSettings(
      session,
      now,
      asChange(now, { wifiPassword: "long-enough" }),
    ));
    expect(now.wifiPasswordSet).toBe(true);
    const result = await applyBoardSettings(
      session,
      now,
      asChange(now, { wifiPassword: "" }),
    );
    expect(result.settings.wifiPasswordSet).toBe(false);
    expect(result.notKept).toEqual([]);
    await session.close();
  });

  it("names the settings a board did not keep", async () => {
    const { session } = setup({ ignoresSettings: true });
    await session.connect();
    const before = (await readBoardSettings(session.link, {
      timeScale: TIME_SCALE,
    }))!;
    const result = await applyBoardSettings(
      session,
      before,
      asChange(before, { displayBrightness: 1, bluetooth: true }),
    );
    expect(result.notKept).toEqual(["displayBrightness", "bluetooth"]);
    await session.close();
  });

  it("returns the pairing PIN the board sends, or null when it shows it only", async () => {
    const options = { timeScale: TIME_SCALE };
    const sending = setup();
    await sending.session.connect();
    await expect(
      startBluetoothPairing(sending.session.link, options),
    ).resolves.toBe(String(FAKE_BT_PIN).padStart(6, "0"));
    await sending.session.close();

    const silent = setup({ silentPin: true });
    await silent.session.connect();
    await expect(
      startBluetoothPairing(silent.session.link, options),
    ).resolves.toBeNull();
    await silent.session.close();
  });

  it("asks the board to forget its phones", async () => {
    const { board, session } = setup();
    await session.connect();
    await unpairBluetooth(session.link);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(board.unpairCount).toBe(1);
    await session.close();
  });
});
