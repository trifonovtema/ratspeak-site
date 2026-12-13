import { useState } from "react";

import {
  applyRadioSettings,
  BoardError,
  BoardSession,
  readRunningFirmwareHash,
  STANDARD_RADIO,
  storeFirmwareHash,
  useBoardConnection,
  type BoardErrorCode,
} from "@/entities/RnodeBoard";
import { useBusy } from "@/shared/lib/busy";
import { useDevices } from "@/shared/lib/device";
import type { SerialPortLike } from "@/shared/lib/serial";
import { errorMessage } from "@/shared/lib/errors.ts";

export type BoardTool = "hash" | "radio";

export type BoardToolState =
  | { status: "idle" }
  | { status: "busy"; tool: BoardTool }
  | { status: "done"; tool: BoardTool }
  | { status: "radioOff" }
  | {
      status: "failed";
      tool: BoardTool;
      code: BoardErrorCode | "unknown";
      detail: string;
    };

/** The name this feature holds the board under (shared/lib/busy). */
export const BOARD_TOOL_JOB = "board-tool";

/**
 * The fork's `make rs-hash` (store the hash of the firmware the board
 * runs) and `make rs-radio` (save the standard radio settings and
 * restart), on the board connected in step 1. Only for a board that
 * answered there: the tools talk to the running firmware.
 */
export const useBoardTool = () => {
  const devices = useDevices();
  const connection = useBoardConnection();
  const { job, claim } = useBusy();
  const [state, setState] = useState<BoardToolState>({ status: "idle" });
  /** Another job (a flash) holds the board, or a tool started before this page was left still runs. */
  const blocked = job !== null && state.status !== "busy";

  const connected = connection.state.status === "connected";
  /** Connected, but the firmware did not answer (blank board, or an app holds it). */
  const silent =
    connection.state.status === "connected" && !connection.state.probe.answered;

  const run = async (tool: BoardTool) => {
    if (!connected || silent) return;
    const release = claim(BOARD_TOOL_JOB);
    if (!release) return;
    try {
      const port = await connection.takePort();
      if (!port) return;
      const last = await runTool(tool, port);
      await connection.giveBack(last);
    } finally {
      release();
    }
  };

  const runTool = async (
    tool: BoardTool,
    port: SerialPortLike,
  ): Promise<SerialPortLike> => {
    setState({ status: "busy", tool });
    const session = new BoardSession({
      serial: devices.serial,
      port,
      timeScale: devices.timeScale,
      askForPort: () => Promise.resolve(null),
    });
    const options = { timeScale: devices.timeScale };
    try {
      const link = await session.connect();
      if (tool === "hash") {
        const running = await readRunningFirmwareHash(link, options);
        if (!running)
          throw new BoardError("board-silent", "no firmware hash reply");
        await storeFirmwareHash(session, running);
        setState({ status: "done", tool });
      } else {
        const result = await applyRadioSettings(link, STANDARD_RADIO, options);
        setState(
          result === "saved"
            ? { status: "done", tool }
            : { status: "radioOff" },
        );
      }
    } catch (error) {
      setState({
        status: "failed",
        tool,
        code: error instanceof BoardError ? error.code : "unknown",
        detail: errorMessage(error),
      });
    } finally {
      await session.close();
    }
    return session.currentPort;
  };

  return { state, blocked, connected, silent, run };
};
