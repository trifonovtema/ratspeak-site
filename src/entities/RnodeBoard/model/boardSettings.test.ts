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
  changedSettings,
  displayTimeoutSeconds,
  parseBoardSettings,
  planBoardSettings,
  type BoardSettings,
  type BoardSettingsChange,
} from "./boardSettings.ts";
import { NO_FORK_SETTINGS } from "./forkSettings.ts";
import {
  CMD_BT_CTRL,
  CMD_DETECT,
  CMD_DIS_IA,
  CMD_DISP_INT,
  CMD_DISP_ROT,
  CMD_RESET,
  CMD_WIFI_CHN,
  CMD_WIFI_GW,
  CMD_WIFI_IP,
  CMD_WIFI_MODE,
  CMD_WIFI_NM,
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
): BoardSettingsChange => {
  const change: BoardSettingsChange & { wifiPasswordSet?: boolean } = {
    ...settings,
    wifiPassword: null,
    ...changes,
  };
  delete change.wifiPasswordSet;
  return change;
};

const NO_STATIC_ADDRESS = {
  wifiIp: "",
  wifiNetmask: "",
  wifiGateway: "",
  wifiDns: "",
};

describe("parseBoardSettings", () => {
  it("reads an erased board as the firmware's defaults", () => {
    const { rom, config } = erased();
    expect(parseBoardSettings(rom, config)).toEqual({
      ...NO_FORK_SETTINGS,
      displayBrightness: 255,
      // display_blanking_enabled starts false: no stored timeout, no blanking.
      displayTimeout: 0,
      displayRotation: null,
      bluetooth: false,
      interferenceAvoidance: false,
      wifiMode: "off",
      wifiChannel: 1,
      wifiSsid: "",
      wifiPasswordSet: false,
      ...NO_STATIC_ADDRESS,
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
      ...NO_FORK_SETTINGS,
      displayBrightness: 128,
      displayTimeout: 245,
      displayRotation: 2,
      bluetooth: true,
      interferenceAvoidance: true,
      wifiMode: "accessPoint",
      wifiChannel: 6,
      wifiSsid: "Мой дом",
      wifiPasswordSet: true,
      ...NO_STATIC_ADDRESS,
    });
  });

  it("reads the static address, all zeros or all 0xFF being none", () => {
    const { rom, config } = erased();
    config.set([192, 168, 1, 20], 0x42);
    config.set([255, 255, 255, 0], 0x46);
    config.set([0, 0, 0, 0], 0x52);
    config.set([1, 1, 1, 1], 0x56);
    expect(parseBoardSettings(rom, config)).toMatchObject({
      wifiIp: "192.168.1.20",
      wifiNetmask: "255.255.255.0",
      wifiGateway: "",
      wifiDns: "1.1.1.1",
    });
  });

  it("reads channel 14, which the board's menu offers", () => {
    const { rom, config } = erased();
    rom[0xbb] = 14;
    expect(parseBoardSettings(rom, config)?.wifiChannel).toBe(14);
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

  it("stores a static address before restarting WiFi, and zeros to clear one", () => {
    const set = planBoardSettings(
      current,
      asChange(current, { wifiIp: " 10.0.0.5", wifiNetmask: "255.0.0.0" }),
    );
    expect(
      set.live.map(([command, payload]) => [command, [...payload]]),
    ).toEqual([
      [CMD_WIFI_IP, [10, 0, 0, 5]],
      [CMD_WIFI_NM, [255, 0, 0, 0]],
      [CMD_WIFI_MODE, [0]],
    ]);
    const withGateway = { ...current, wifiGateway: "10.0.0.1" };
    expect(
      planBoardSettings(
        withGateway,
        asChange(withGateway, { wifiGateway: "" }),
      ).live.map(([command, payload]) => [command, [...payload]]),
    ).toEqual([
      [CMD_WIFI_GW, [0, 0, 0, 0]],
      [CMD_WIFI_MODE, [0]],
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

describe("changedSettings", () => {
  const { rom, config } = erased();
  const opened = parseBoardSettings(rom, config)!;

  it("sends only what the user changed, never the fields left alone", () => {
    // The board changed meanwhile (its menu, or pairing): brightness and
    // Bluetooth now differ from what the form was opened with.
    const now: BoardSettings = {
      ...opened,
      displayBrightness: 40,
      bluetooth: true,
    };
    const merged = changedSettings(
      opened,
      asChange(opened, { wifiChannel: 6 }),
      now,
    );
    expect(merged).toEqual(asChange(now, { wifiChannel: 6 }));
    expect(
      planBoardSettings(now, merged).live.map(([command]) => command),
    ).toEqual([CMD_WIFI_CHN, CMD_WIFI_MODE]);
  });

  it("sends nothing for an edit the board already has", () => {
    const now: BoardSettings = { ...opened, bluetooth: true };
    expect(
      planBoardSettings(
        now,
        changedSettings(opened, asChange(opened, { bluetooth: true }), now),
      ),
    ).toEqual({ live: [], restarting: [] });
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

  it("takes channels 1-14, as the board's menu does", () => {
    expect(
      boardSettingsProblems(asChange(current, { wifiChannel: 14 })),
    ).toEqual([]);
    expect(
      boardSettingsProblems(asChange(current, { wifiChannel: 15 })),
    ).toEqual(["wifiChannel"]);
  });

  it("takes dotted IPv4 addresses, and an address only with its netmask", () => {
    expect(
      boardSettingsProblems(
        asChange(current, { wifiIp: "192.168.1.300", wifiDns: "dns" }),
      ),
    ).toEqual(["wifiIp", "wifiDns", "wifiStaticPair"]);
    expect(
      boardSettingsProblems(asChange(current, { wifiIp: "192.168.1.20" })),
    ).toEqual(["wifiStaticPair"]);
    expect(
      boardSettingsProblems(
        asChange(current, {
          wifiIp: "192.168.1.20",
          wifiNetmask: "255.255.255.0",
        }),
      ),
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
    // The board answered DETECT after the live settings, before the first
    // one that restarts it.
    const commands = board.received.map(({ command }) => command);
    const rotation = commands.indexOf(CMD_DISP_ROT);
    expect(commands.lastIndexOf(CMD_WIFI_MODE)).toBeLessThan(rotation);
    expect(
      commands.slice(commands.lastIndexOf(CMD_WIFI_MODE), rotation),
    ).toContain(CMD_DETECT);
    expect(result.settings).toMatchObject({
      displayBrightness: 64,
      displayRotation: 3,
      wifiSsid: "ratspeak-board",
      wifiPasswordSet: true,
    });
    await session.close();
  });

  it("restarts the board itself when a first rotation of 0 does not", async () => {
    const { board, session } = setup();
    await session.connect();
    const before = (await readBoardSettings(session.link, {
      timeScale: TIME_SCALE,
    }))!;
    expect(before.displayRotation).toBeNull();
    const result = await applyBoardSettings(
      session,
      before,
      asChange(before, { displayRotation: 0, bluetooth: true }),
    );
    expect(result.notKept).toEqual([]);
    expect(result.settings.displayRotation).toBe(0);
    expect(result.restarts).toBe(1);
    expect(board.bootCount).toBe(1);
    // drot_conf_save() kept quiet (a never-set rotation counts as 0): the
    // restart was the site's CMD_RESET.
    const commands = board.received.map(({ command }) => command);
    expect(commands.indexOf(CMD_BT_CTRL)).toBeLessThan(
      commands.indexOf(CMD_DISP_ROT),
    );
    expect(commands.indexOf(CMD_RESET)).toBeGreaterThan(
      commands.indexOf(CMD_DISP_ROT),
    );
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
