import { describe, expect, it } from "vitest";

import {
  createFakeSerialApi,
  FakeBoard,
  type FakeBoardScenario,
} from "@/shared/lib/fakeBoard";

import { readBoardSettings } from "./boardLink.ts";
import { applyBoardSettings, BoardSession } from "./boardSession.ts";
import {
  boardSettingsProblems,
  differingSettings,
  formatUtcOffset,
  NO_FORK_SETTINGS,
  parseBoardSettings,
  parseForkSettings,
  planBoardSettings,
  type BoardSettings,
  type BoardSettingsChange,
} from "./boardSettings.ts";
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
  messengerName: "RNode 1A2B",
  gnss: true,
  gnssInterval: 300,
  utcOffset: 12,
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
      urns: true,
      transport: false,
      gnss: true,
      gnssInterval: 900,
      utcOffset: -10,
      messengerName: "Узел",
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
          0x07,
          4,
          ...new TextEncoder().encode("Base"),
        ]),
      ],
    ]);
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

describe("differingSettings and the Messenger name", () => {
  it("does not count the name a board hides once URNS is off", () => {
    const wanted = withFork({ urns: false });
    const actual = withFork({ urns: false, messengerName: null });
    expect(differingSettings(wanted, actual)).toEqual([]);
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
});
