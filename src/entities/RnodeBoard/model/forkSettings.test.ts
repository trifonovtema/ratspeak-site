import { describe, expect, it } from "vitest";

import {
  createFakeSerialApi,
  FakeBoard,
  type FakeBoardScenario,
} from "@/shared/lib/fakeBoard";

import {
  readBoardSettings,
  readBoardStatus,
  runForkAction,
} from "./boardLink.ts";
import { applyBoardSettings, BoardSession } from "./boardSession.ts";
import {
  boardSettingsProblems,
  differingSettings,
  expectedBoardSettings,
  parseBoardSettings,
  planBoardSettings,
  type BoardSettings,
  type BoardSettingsChange,
} from "./boardSettings.ts";
import {
  formatUtcOffset,
  NO_FORK_SETTINGS,
  parseBoardStatus,
  parseForkSettings,
} from "./forkSettings.ts";
import { CMD_FORK_SETTINGS } from "./protocol.ts";

const TIME_SCALE = 0.01;
const options = { timeScale: TIME_SCALE };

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

const asChange = (
  settings: BoardSettings,
  changes: Partial<BoardSettingsChange> = {},
): BoardSettingsChange => {
  const rest: Omit<BoardSettings, "wifiPasswordSet"> &
    Partial<Pick<BoardSettings, "wifiPasswordSet">> = { ...settings };
  delete rest.wifiPasswordSet;
  return { ...rest, wifiPassword: null, ...changes };
};

const withFork = (fork: Partial<BoardSettings>): BoardSettings => ({
  ...parseBoardSettings(
    new Uint8Array(200).fill(0xff),
    new Uint8Array(256).fill(0xff),
  )!,
  urns: true,
  transport: false,
  probeDestination: false,
  messengerName: "RNode 1A2B",
  presets: "Hi\nBye\nSOS",
  gnss: true,
  gnssInterval: 300,
  utcOffset: 12,
  stampDestinationCost: 2350,
  messageRetryDelay: 10,
  ...fork,
});

const forkFrames = (board: FakeBoard) =>
  board.received.filter(({ command }) => command === CMD_FORK_SETTINGS);

describe("parseForkSettings", () => {
  it("reads every setting the board reports and skips the rest", () => {
    const name = [...new TextEncoder().encode("Узел")];
    const reply = new Uint8Array([
      0x00,
      0x01,
      0x01,
      1,
      1,
      0x02,
      1,
      0,
      0x03,
      1,
      1,
      0x04,
      4,
      0,
      0,
      0x03,
      0x84,
      0x05,
      8,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      60,
      0x06,
      1,
      0xf6,
      0x07,
      name.length,
      ...name,
      0x42,
      1,
      9,
    ]);
    expect(parseForkSettings(reply)).toEqual({
      ...NO_FORK_SETTINGS,
      urns: true,
      transport: false,
      gnss: true,
      gnssInterval: 900,
      utcOffset: -10,
      messengerName: "Узел",
    });
  });

  it("reads stamp hundredths, the preset messages and PIN protection", () => {
    const reply = new Uint8Array([
      0x00,
      0x01,
      0x15,
      2,
      0x09,
      0x2e,
      0x28,
      6,
      2,
      2,
      ...new TextEncoder().encode("Hi"),
      1,
      ...new TextEncoder().encode("!"),
      0x0c,
      1,
      1,
    ]);
    expect(parseForkSettings(reply)).toMatchObject({
      stampDestinationCost: 2350,
      presets: "Hi\n!",
      pinProtection: true,
    });
  });

  it("leaves out what the board does not report", () => {
    expect(parseForkSettings(new Uint8Array([0x00, 0x01, 0x06, 1, 0]))).toEqual(
      { ...NO_FORK_SETTINGS, utcOffset: 0 },
    );
  });

  it("refuses a cut-off reply and a write's answer", () => {
    expect(parseForkSettings(new Uint8Array([0x00, 0x01, 0x07, 9, 65]))).toBe(
      null,
    );
    expect(parseForkSettings(new Uint8Array([0x01, 0x00, 0x00]))).toBe(null);
  });
});

describe("formatUtcOffset", () => {
  it("writes hours and minutes with the sign", () => {
    expect(formatUtcOffset(0)).toBe("UTC+00:00");
    expect(formatUtcOffset(22)).toBe("UTC+05:30");
    expect(formatUtcOffset(23)).toBe("UTC+05:45");
    expect(formatUtcOffset(-38)).toBe("UTC−09:30");
  });
});

describe("planBoardSettings for the menu-only settings", () => {
  const current = withFork({});

  it("puts them in one live frame while nothing restarts the board", () => {
    const plan = planBoardSettings(
      current,
      asChange(current, {
        gnss: false,
        gnssInterval: 60,
        utcOffset: -20,
        messengerName: "Base",
      }),
    );
    expect(plan.restarting).toEqual([]);
    expect(plan.live).toEqual([
      [
        CMD_FORK_SETTINGS,
        new Uint8Array([
          0x01,
          0x07,
          4,
          ...new TextEncoder().encode("Base"),
          0x03,
          1,
          0,
          0x04,
          4,
          0,
          0,
          0,
          60,
          0x06,
          1,
          0xec,
        ]),
      ],
    ]);
  });

  it("sends stamps in hundredths and the presets without blank lines", () => {
    const plan = planBoardSettings(
      current,
      asChange(current, {
        stampDestinationCost: 2500,
        presets: "Hi\n\n  \nOK",
        messageRetryDelay: 30,
      }),
    );
    expect(plan.live).toEqual([
      [
        CMD_FORK_SETTINGS,
        new Uint8Array([
          0x01,
          0x15,
          2,
          0x09,
          0xc4,
          0x21,
          1,
          30,
          0x28,
          7,
          2,
          2,
          ...new TextEncoder().encode("Hi"),
          2,
          ...new TextEncoder().encode("OK"),
        ]),
      ],
    ]);
  });

  it("does not resend presets that differ only in blank lines", () => {
    expect(
      planBoardSettings(
        current,
        asChange(current, { presets: "Hi\n\nBye\nSOS\n" }),
      ).live,
    ).toEqual([]);
  });

  it("sends a change of URNS or Transport as a restarting one", () => {
    const plan = planBoardSettings(
      current,
      asChange(current, { transport: true, utcOffset: 0 }),
    );
    expect(plan.live).toEqual([]);
    expect(plan.restarting).toEqual([
      [CMD_FORK_SETTINGS, new Uint8Array([0x01, 0x02, 1, 1, 0x06, 1, 0])],
    ]);
  });

  it("restarts for the node's boot-time options, and never sends PIN protection", () => {
    const board = withFork({ linkMtuDiscovery: true, pinProtection: false });
    const plan = planBoardSettings(
      board,
      asChange(board, { linkMtuDiscovery: false, pinProtection: true }),
    );
    expect(plan.live).toEqual([]);
    expect(plan.restarting).toEqual([
      [CMD_FORK_SETTINGS, new Uint8Array([0x01, 0x08, 1, 0])],
    ]);
  });

  it("expects Probe Destination to go off with Transport", () => {
    const board = withFork({ transport: true, probeDestination: true });
    const change = asChange(board, { transport: false });
    expect(planBoardSettings(board, change).restarting).toHaveLength(1);
    expect(expectedBoardSettings(board, change)).toMatchObject({
      transport: false,
      probeDestination: false,
    });
  });

  it("sends nothing to a board that does not report them", () => {
    const older = { ...current, ...NO_FORK_SETTINGS };
    expect(planBoardSettings(older, asChange(older))).toEqual({
      live: [],
      restarting: [],
    });
  });
});

describe("boardSettingsProblems for the menu-only settings", () => {
  const current = withFork({});

  it("takes a name of 1-140 bytes without line breaks", () => {
    const problems = (messengerName: string) =>
      boardSettingsProblems(asChange(current, { messengerName }));
    expect(problems("Base")).toEqual([]);
    expect(problems("  ")).toEqual(["messengerNameMissing"]);
    expect(problems("я".repeat(71))).toEqual(["messengerNameLong"]);
    expect(problems("a\nb")).toEqual(["messengerNameChars"]);
  });

  it("takes Probe Destination only with Transport", () => {
    expect(
      boardSettingsProblems(asChange(current, { probeDestination: true })),
    ).toEqual(["probeNeedsTransport"]);
    expect(
      boardSettingsProblems(
        asChange(current, { probeDestination: true, transport: true }),
      ),
    ).toEqual([]);
  });

  it("takes stamps of 0-40 in steps of 0.05 and up to 5 short presets", () => {
    expect(
      boardSettingsProblems(
        asChange(current, { stampDestinationCost: 4005, messageRetryDelay: 0 }),
      ),
    ).toEqual(["messageRetryDelay", "stampDestinationCost"]);
    expect(
      boardSettingsProblems(asChange(current, { stampDestinationCost: 2352 })),
    ).toEqual(["stampDestinationCost"]);
    expect(
      boardSettingsProblems(asChange(current, { presets: "1\n2\n3\n4\n5\n6" })),
    ).toEqual(["presetsTooMany"]);
    expect(
      boardSettingsProblems(asChange(current, { presets: "ж".repeat(16) })),
    ).toEqual(["presetsLong"]);
    expect(
      boardSettingsProblems(asChange(current, { presets: "a\tb" })),
    ).toEqual(["presetsChars"]);
    expect(boardSettingsProblems(asChange(current, { presets: "" }))).toEqual(
      [],
    );
  });

  it("counts only what differs from the board, given the board's settings", () => {
    // A stamp value set another way (the app's DestStamps allows up to 100).
    const board = withFork({ stampDestinationValue: 5000 });
    expect(
      boardSettingsProblems(asChange(board, { displayBrightness: 10 }), board),
    ).toEqual([]);
    expect(
      boardSettingsProblems(
        asChange(board, { stampDestinationValue: 5005 }),
        board,
      ),
    ).toEqual(["stampDestinationValue"]);
    expect(
      boardSettingsProblems(asChange(board, { messengerName: " " }), board),
    ).toEqual(["messengerNameMissing"]);
  });

  it("takes only the board's intervals and UTC-12 to UTC+14", () => {
    expect(
      boardSettingsProblems(asChange(current, { gnssInterval: 120 })),
    ).toEqual(["gnssInterval"]);
    expect(boardSettingsProblems(asChange(current, { utcOffset: 57 }))).toEqual(
      ["utcOffset"],
    );
    expect(
      boardSettingsProblems(asChange(current, { utcOffset: -48 })),
    ).toEqual([]);
  });
});

describe("differingSettings and the URNS files", () => {
  it("does not count what a board hides once URNS is off", () => {
    const wanted = withFork({ urns: false, discoverable: true });
    const actual = withFork({
      urns: false,
      messengerName: null,
      presets: null,
      discoverable: null,
    });
    expect(differingSettings(wanted, actual)).toEqual([]);
  });
});

describe("parseBoardStatus", () => {
  it("reads what the menu only shows", () => {
    const status = parseBoardStatus(
      new Uint8Array([
        0x03, 0x01, 4, 0, 0, 0x0e, 0x8d, 0x02, 2, 0xff, 0x9c, 0x06, 1, 1, 0x07,
        1, 9, 0x08, 12, 0x1e, 0x0a, 0x6e, 0x00, 0xfe, 0xb0, 0x4e, 0x80, 0, 0, 0,
        0x96, 0x0a, 4, 0x67, 0x6e, 0x52, 0x00,
      ]),
    );
    expect(status).toMatchObject({
      uptimeSeconds: 3725,
      cpuTemperature: -10,
      gnssFix: true,
      gnssSatellites: 9,
      position: { latitude: 50.4, longitude: -2.2, altitude: 150 },
      time: 0x676e5200 * 1000,
      batteryPercent: null,
    });
  });

  it("refuses other replies", () => {
    expect(parseBoardStatus(new Uint8Array([0x00, 0x01]))).toBeNull();
    expect(parseBoardStatus(new Uint8Array([0x03, 0x01, 4, 0]))).toBeNull();
  });
});

describe("the menu-only settings on a board", () => {
  it("reads them with the rest of the settings", async () => {
    const { session } = setup();
    await session.connect();
    const settings = await readBoardSettings(session.link, options);
    expect(settings).toMatchObject({
      urns: true,
      transport: false,
      messengerName: "RNode 1A2B",
      gnss: true,
      gnssInterval: 300,
      utcOffset: 12,
      presets: "Hi\nBye\nSOS",
      stampPathRequestValue: 1580,
      btBatteryService: true,
      pinProtection: false,
    });
    await session.close();
  });

  it("shows none of them for firmware without the command", async () => {
    const { session } = setup({ forkSettings: false });
    await session.connect();
    const settings = await readBoardSettings(session.link, options);
    expect(settings).toMatchObject(NO_FORK_SETTINGS);
    expect(settings?.displayBrightness).toBe(255);
    await session.close();
  });

  it("stops at a write the board refuses and names the setting", async () => {
    const { board, session } = setup();
    await session.connect();
    const before = (await readBoardSettings(session.link, options))!;
    // Not a 0.05 step: the board refuses the whole write.
    const saving = applyBoardSettings(
      session,
      before,
      asChange(before, { messageRetries: 2, stampDestinationCost: 2352 }),
    );
    await expect(saving).rejects.toMatchObject({
      code: "settings-refused",
      message: expect.stringContaining("stampDestinationCost") as string,
    });
    const after = (await readBoardSettings(session.link, options))!;
    expect(after.messageRetries).toBe(before.messageRetries);
    // One write, and no second try.
    expect(
      forkFrames(board).filter(({ payload }) => payload[0] === 0x01),
    ).toHaveLength(1);
    await session.close();
  });

  it("saves the live ones without a restart", async () => {
    const { board, session } = setup();
    await session.connect();
    const before = (await readBoardSettings(session.link, options))!;
    const result = await applyBoardSettings(
      session,
      before,
      asChange(before, {
        messengerName: "Дача",
        utcOffset: 22,
        gnssInterval: 3600,
        displayBrightness: 10,
      }),
    );
    expect(result.notKept).toEqual([]);
    expect(result.restarts).toBe(0);
    expect(board.bootCount).toBe(0);
    expect(board.forkSettings).toMatchObject({
      messengerName: "Дача",
      utcOffset: 22,
      gnssIntervalS: 3600,
    });
    expect(forkFrames(board).length).toBeGreaterThanOrEqual(2);
    await session.close();
  });

  it("reconnects after Transport restarts the board", async () => {
    const { board, session } = setup();
    await session.connect();
    const before = (await readBoardSettings(session.link, options))!;
    const result = await applyBoardSettings(
      session,
      before,
      asChange(before, { transport: true, gnss: false }),
    );
    expect(result.notKept).toEqual([]);
    expect(result.restarts).toBe(1);
    expect(board.bootCount).toBe(1);
    expect(result.settings).toMatchObject({ transport: true, gnss: false });
    await session.close();
  });

  it("turns URNS off, and the name goes with it", async () => {
    const { session } = setup();
    await session.connect();
    const before = (await readBoardSettings(session.link, options))!;
    const result = await applyBoardSettings(
      session,
      before,
      asChange(before, { urns: false }),
    );
    expect(result.notKept).toEqual([]);
    expect(result.settings).toMatchObject({ urns: false, messengerName: null });
    await session.close();
  });

  it("saves the messenger, stamps, Bluetooth and the presets live", async () => {
    const { board, session } = setup();
    await session.connect();
    const before = (await readBoardSettings(session.link, options))!;
    const result = await applyBoardSettings(
      session,
      before,
      asChange(before, {
        messageRetries: 5,
        announceInterval: 3600,
        syncInterval: 86400,
        requiredStampCost: 825,
        stampLinkRequestCost: 1305,
        stampEnforce: false,
        btJustWorks: true,
        wardrive: true,
        ntpAtBoot: true,
        discoverable: true,
        presets: "На месте\nВыезжаю",
      }),
    );
    expect(result.notKept).toEqual([]);
    expect(result.restarts).toBe(0);
    expect(board.bootCount).toBe(0);
    expect(board.forkSettings).toMatchObject({
      messageRetries: 5,
      announceIntervalS: 3600,
      syncIntervalS: 86400,
      requiredStampCost: 825,
      stampLinkRequestCost: 1305,
      presets: ["На месте", "Выезжаю"],
    });
    await session.close();
  });

  it("restarts for Remote Management and turns Probe Destination off with Transport", async () => {
    const { board, session } = setup({
      forkSettings: { transport: true, probeDestination: true },
    });
    await session.connect();
    const before = (await readBoardSettings(session.link, options))!;
    const result = await applyBoardSettings(
      session,
      before,
      asChange(before, { transport: false, remoteManagement: false }),
    );
    expect(result.notKept).toEqual([]);
    expect(result.restarts).toBe(1);
    expect(result.settings).toMatchObject({
      transport: false,
      probeDestination: false,
      remoteManagement: false,
    });
    expect(board.forkSettings?.probeDestination).toBe(false);
    await session.close();
  });

  it("reads the board's status, and sets its clock from NTP once WiFi is up", async () => {
    const { session } = setup();
    await session.connect();
    expect(await readBoardStatus(session.link, options)).toMatchObject({
      uptimeSeconds: 3725,
      batteryPercent: 87,
      gnssFix: false,
      paths: 12,
      time: null,
    });
    // No network yet: NTP_SYNC_ERR_NO_NET.
    expect(await runForkAction(session.link, "syncNtp", options)).toBe(2);
    const before = (await readBoardSettings(session.link, options))!;
    await applyBoardSettings(
      session,
      before,
      asChange(before, { wifiMode: "station", wifiSsid: "home" }),
    );
    expect(await runForkAction(session.link, "syncNtp", options)).toBe(0);
    const status = await readBoardStatus(session.link, options);
    expect(status?.time).not.toBeNull();
    // The fake receiver has no fix: GPS_SYNC_ERR_NO_FIX.
    expect(await runForkAction(session.link, "syncGnss", options)).toBe(3);
    await session.close();
  });

  it("clears the stored radio settings, as the radio menu does", async () => {
    const { board, session } = setup({
      radio: { frequency: 868_825_000, bandwidth: 125_000 },
    });
    board.savedRadio = { ...board.radio };
    await session.connect();
    expect(await runForkAction(session.link, "clearRadio", options)).toBe(0);
    expect(board.savedRadio).toBeNull();
    expect(board.radio).toEqual({});
    await session.close();
  });

  it("gets no answer to the status or an action from older firmware", async () => {
    const { session } = setup({ forkSettings: false });
    await session.connect();
    expect(await readBoardStatus(session.link, options)).toBeNull();
    await session.close();
  });
});
