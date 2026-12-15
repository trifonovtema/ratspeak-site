import { useState } from "react";

import {
  applyBoardSettings,
  applyRadioSettings,
  BoardError,
  BoardSession,
  readBoardSettings,
  startBluetoothPairing,
  unpairBluetooth,
  useBoardConnection,
  type BoardErrorCode,
  type BoardSettings,
  type BoardSettingsChange,
  type RadioSettings,
} from "@/entities/RnodeBoard";
import { useBoardLog } from "@/shared/lib/boardLog";
import { useBusy } from "@/shared/lib/busy";
import { useDevices } from "@/shared/lib/device";
import { errorMessage } from "@/shared/lib/errors.ts";

export type SettingsAction = "read" | "save" | "radio" | "pair" | "unpair";

export type SettingsState =
  | { status: "idle" }
  | { status: "busy"; action: SettingsAction }
  | { status: "read" }
  | { status: "saved"; notKept: Array<keyof BoardSettings>; restarts: number }
  | { status: "radioSaved" }
  | { status: "radioOff" }
  | { status: "paired"; pin: string | null }
  | { status: "unpaired" }
  | {
      status: "failed";
      action: SettingsAction;
      code: BoardErrorCode | "unknown";
      detail: string;
    };

/** The name this feature holds the board under (shared/lib/busy). */
export const BOARD_SETTINGS_JOB = "board-settings";

const ACTION_LINES: Record<SettingsAction, string> = {
  read: "Board settings: read them (CMD_ROM_READ, CMD_CFG_READ)",
  save: "Board settings: save the changed ones, then read them back",
  radio:
    "Board settings: apply the radio settings (RADIO_STATE, CONF_SAVE, restart)",
  pair: "Board settings: start Bluetooth pairing (CMD_BT_CTRL 0x02)",
  unpair: "Board settings: forget the paired phones (CMD_BT_UNPAIR)",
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
  const [settingsOf, setSettingsOf] = useState<number | null>(null);
  const blocked = job !== null && state.status !== "busy";

  const connected = connection.state.status === "connected";
  const silent =
    connection.state.status === "connected" && !connection.state.probe.answered;
  const boardId =
    connection.state.status === "connected" ||
    connection.state.status === "inUse" ||
    connection.state.status === "connecting"
      ? connection.state.boardId
      : null;
  const radio =
    connection.state.status === "connected" ||
    connection.state.status === "inUse"
      ? (connection.state.probe?.radio ?? null)
      : null;
  /** Settings read from another board (or none read yet) are not shown. */
  const current =
    settingsOf !== null && settingsOf === boardId ? settings : null;

  const run = async (
    action: SettingsAction,
    work: (session: BoardSession) => Promise<void>,
  ) => {
    if (!connected || silent) return;
    const release = claim(BOARD_SETTINGS_JOB);
    if (!release) return;
    const id = boardId;
    try {
      const port = await connection.takePort();
      if (!port) return;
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
        await work(session);
        setSettingsOf(id);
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

  const read = () =>
    run("read", async (session) => {
      const read = await readBoardSettings(session.link, options);
      if (!read) throw new BoardError("board-silent", "no settings reply");
      setSettings(read);
      log.line("Read the board's settings");
      setState({ status: "read" });
    });

  const save = (change: BoardSettingsChange) =>
    run("save", async (session) => {
      // Compared with what the board has now, not with an older read.
      const now = await readBoardSettings(session.link, options);
      if (!now) throw new BoardError("board-silent", "no settings reply");
      const result = await applyBoardSettings(session, now, change);
      setSettings(result.settings);
      if (result.notKept.length > 0)
        log.error(`The board did not keep: ${result.notKept.join(", ")}`);
      else log.line(`Saved the settings (${result.restarts} restart(s))`);
      setState({
        status: "saved",
        notKept: result.notKept,
        restarts: result.restarts,
      });
    });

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
      if (settings) setSettings({ ...settings, bluetooth: true });
      setState({ status: "paired", pin });
    });

  const unpair = () =>
    run("unpair", async (session) => {
      await unpairBluetooth(session.link);
      log.line("Asked the board to forget its paired phones");
      setState({ status: "unpaired" });
    });

  return {
    state,
    settings: current,
    radio,
    blocked,
    connected,
    silent,
    read,
    save,
    saveRadio,
    pair,
    unpair,
  };
};
