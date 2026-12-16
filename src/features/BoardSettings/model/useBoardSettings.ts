import { useState } from "react";

import {
  applyBoardSettings,
  applyRadioSettings,
  BoardError,
  BoardSession,
  changedSettings,
  readBoardSettings,
  readBoardStatus,
  runForkAction,
  startBluetoothPairing,
  unpairBluetooth,
  useBoardConnection,
  type BoardErrorCode,
  type BoardSettings,
  type BoardSettingsChange,
  type BoardStatus,
  type ForkAction,
  type RadioSettings,
} from "@/entities/RnodeBoard";
import { useBoardLog } from "@/shared/lib/boardLog";
import { useBusy } from "@/shared/lib/busy";
import { useDevices } from "@/shared/lib/device";
import { errorMessage } from "@/shared/lib/errors.ts";

export type SettingsAction =
  | "read"
  | "save"
  | "radio"
  | "pair"
  | "unpair"
  | "status"
  | ForkAction;

export type SettingsState =
  | { status: "idle" }
  | { status: "busy"; action: SettingsAction }
  | { status: "read" }
  | { status: "saved"; notKept: Array<keyof BoardSettings>; restarts: number }
  | { status: "radioSaved" }
  | { status: "radioOff" }
  | { status: "paired"; pin: string | null }
  | { status: "unpaired" }
  | { status: "statusRead" }
  /** code: the board's result, 0 when done; null when it did not answer. */
  | { status: "actionDone"; action: ForkAction; code: number | null }
  | {
      status: "failed";
      action: SettingsAction;
      code: BoardErrorCode | "unknown";
      detail: string;
    };

interface SettingsStamp {
  boardId: number;
  handovers: number;
}

const sameStamp = (a: SettingsStamp | null, b: SettingsStamp | null) =>
  a !== null &&
  b !== null &&
  a.boardId === b.boardId &&
  a.handovers === b.handovers;

/** The name this feature holds the board under (shared/lib/busy). */
export const BOARD_SETTINGS_JOB = "board-settings";

const ACTION_LINES: Record<SettingsAction, string> = {
  read: "Board settings: read them (CMD_ROM_READ, CMD_CFG_READ, CMD_FORK_SETTINGS)",
  save: "Board settings: save the changed ones, then read them back",
  radio:
    "Board settings: apply the radio settings (RADIO_STATE, CONF_SAVE, restart)",
  pair: "Board settings: start Bluetooth pairing (CMD_BT_CTRL 0x02)",
  unpair: "Board settings: forget the paired phones (CMD_BT_UNPAIR)",
  status: "Board settings: read the board's status (CMD_FORK_SETTINGS 0x03)",
  syncNtp: "Board settings: set the clock from NTP (CMD_FORK_SETTINGS 0x02 01)",
  syncGnss:
    "Board settings: set the clock from GNSS (CMD_FORK_SETTINGS 0x02 02)",
  clearRadio:
    "Board settings: clear the stored radio settings (CMD_FORK_SETTINGS 0x02 03)",
};

/**
 * The board's settings page: reads the settings of the board connected in
 * step 1 and saves the ones changed, over the same USB link (the
 * connection hands its port over for each action and probes the board
 * again afterwards).
 */
export const useBoardSettings = () => {
  const devices = useDevices();
  const connection = useBoardConnection();
  const { job, claim } = useBusy();
  const log = useBoardLog();
  const [state, setState] = useState<SettingsState>({ status: "idle" });
  const [settings, setSettings] = useState<BoardSettings | null>(null);
  /** What the menu only shows; null before a read or on older firmware. */
  const [status, setStatus] = useState<BoardStatus | null>(null);
  /** Which board the settings are from, as of which handover of its port. */
  const [settingsOf, setSettingsOf] = useState<SettingsStamp | null>(null);
  /** Changes with every read and save: the form starts over from them. */
  const [loaded, setLoaded] = useState(0);
  const blocked = job !== null && state.status !== "busy";

  const connected = connection.state.status === "connected";
  const silent =
    connection.state.status === "connected" && !connection.state.probe.answered;
  const stamp: SettingsStamp | null =
    connection.state.status === "connected" ||
    connection.state.status === "inUse" ||
    connection.state.status === "connecting"
      ? {
          boardId: connection.state.boardId,
          handovers: connection.state.handovers,
        }
      : null;
  const radio =
    connection.state.status === "connected" ||
    connection.state.status === "inUse"
      ? (connection.state.probe?.radio ?? null)
      : null;
  /**
   * Settings read from another board, or before another job (a flash, a
   * board tool) had the port, are not shown; nor before any read. While
   * this feature's own job runs, its handover may show up before or after
   * the stamp moves on with it (see run()).
   */
  const current =
    settingsOf !== null &&
    stamp !== null &&
    settingsOf.boardId === stamp.boardId &&
    (job === BOARD_SETTINGS_JOB || settingsOf.handovers === stamp.handovers)
      ? settings
      : null;

  const run = async (
    action: SettingsAction,
    work: (session: BoardSession, mine: SettingsStamp) => Promise<void>,
  ) => {
    if (!connected || silent || !stamp) return;
    const release = claim(BOARD_SETTINGS_JOB);
    if (!release) return;
    const before = stamp;
    // claim() keeps every other job out, so this job's takePort() is the
    // next handover; it leaves the settings shown as they are (stale ones
    // go).
    const mine = { ...before, handovers: before.handovers + 1 };
    setSettingsOf((previous) => (sameStamp(previous, before) ? mine : null));
    try {
      const port = await connection.takePort();
      if (!port) {
        setSettingsOf((previous) => (previous === mine ? before : previous));
        return;
      }
      setState({ status: "busy", action });
      log.line(ACTION_LINES[action]);
      const session = new BoardSession({
        serial: devices.serial,
        port,
        timeScale: devices.timeScale,
        askForPort: () => Promise.resolve(null),
      });
      try {
        await session.connect();
        await work(session, mine);
      } catch (error) {
        const code = error instanceof BoardError ? error.code : "unknown";
        log.error(`Board settings failed (${code}): ${errorMessage(error)}`);
        setState({
          status: "failed",
          action,
          code,
          detail: errorMessage(error),
        });
      } finally {
        await session.close();
      }
      await connection.giveBack(session.currentPort);
    } finally {
      release();
    }
  };

  const options = { timeScale: devices.timeScale };

  const show = (read: BoardSettings, mine: SettingsStamp) => {
    setSettings(read);
    setSettingsOf(mine);
    setLoaded((count) => count + 1);
  };

  const read = () =>
    run("read", async (session, mine) => {
      const read = await readBoardSettings(session.link, options);
      if (!read) throw new BoardError("board-silent", "no settings reply");
      setStatus(
        read.urns === null
          ? null
          : await readBoardStatus(session.link, options),
      );
      show(read, mine);
      log.line("Read the board's settings");
      setState({ status: "read" });
    });

  /** `change` is the whole form; only what the user changed in it is sent. */
  const save = (change: BoardSettingsChange) => {
    const baseline = current;
    if (!baseline) return Promise.resolve();
    return run("save", async (session, mine) => {
      // Compared with what the board has now, not with an older read.
      const now = await readBoardSettings(session.link, options);
      if (!now) throw new BoardError("board-silent", "no settings reply");
      const result = await applyBoardSettings(
        session,
        now,
        changedSettings(baseline, change, now),
      );
      show(result.settings, mine);
      if (result.notKept.length > 0)
        log.error(`The board did not keep: ${result.notKept.join(", ")}`);
      else log.line(`Saved the settings (${result.restarts} restart(s))`);
      setState({
        status: "saved",
        notKept: result.notKept,
        restarts: result.restarts,
      });
    });
  };

  const saveRadio = (wanted: RadioSettings) =>
    run("radio", async (session) => {
      const result = await applyRadioSettings(session.link, wanted, options);
      if (result === "saved") {
        log.line("Saved the radio settings, board restarting");
        setState({ status: "radioSaved" });
      } else {
        log.error("RADIO_STATE stayed off after the settings: nothing saved");
        setState({ status: "radioOff" });
      }
    });

  const pair = () =>
    run("pair", async (session) => {
      const pin = await startBluetoothPairing(session.link, options);
      log.line(
        pin
          ? "Pairing started; the board sent its PIN"
          : "Pairing started; no PIN frame (it is on the board's screen)",
      );
      // Pairing switches Bluetooth on; the form keeps the user's edits.
      setSettings((previous) =>
        previous ? { ...previous, bluetooth: true } : previous,
      );
      setState({ status: "paired", pin });
    });

  const unpair = () =>
    run("unpair", async (session) => {
      await unpairBluetooth(session.link);
      log.line("Asked the board to forget its paired phones");
      setState({ status: "unpaired" });
    });

  const readStatus = () =>
    run("status", async (session) => {
      const read = await readBoardStatus(session.link, options);
      if (!read) throw new BoardError("board-silent", "no status reply");
      setStatus(read);
      log.line("Read the board's status");
      setState({ status: "statusRead" });
    });

  const action = (name: ForkAction) =>
    run(name, async (session) => {
      const code = await runForkAction(session.link, name, options);
      if (code === null)
        log.error(`The board did not answer the ${name} action`);
      else log.line(`The ${name} action finished with code ${code}`);
      setState({ status: "actionDone", action: name, code });
      // The clock or the radio changed: show the board as it is now.
      if (code === 0) setStatus(await readBoardStatus(session.link, options));
    });

  return {
    state,
    settings: current,
    status: current ? status : null,
    formKey: loaded,
    radio,
    blocked,
    connected,
    silent,
    read,
    save,
    saveRadio,
    pair,
    unpair,
    readStatus,
    action,
  };
};
