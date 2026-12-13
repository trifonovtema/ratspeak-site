import { useState } from "react";

import {
  applyRadioSettings,
  BOARD_PORT_FILTERS,
  BoardError,
  BoardSession,
  readRunningFirmwareHash,
  STANDARD_RADIO,
  storeFirmwareHash,
  type BoardErrorCode,
} from "@/entities/RnodeBoard";
import { useBusy } from "@/shared/lib/busy";
import { useDevices } from "@/shared/lib/device";
import { isPortPickerCancelled } from "@/shared/lib/serial";

export type BoardTool = "hash" | "radio";

export type BoardToolState =
  | { status: "idle" }
  | { status: "busy"; tool: BoardTool }
  | { status: "done"; tool: BoardTool }
  | { status: "radioOff" }
  | {
      status: "failed";
      tool: BoardTool;
      code: BoardErrorCode | "portPicker" | "unknown";
      detail: string;
    };

/**
 * The fork's `make rs-hash` (store the hash of the firmware the board runs)
 * and `make rs-radio` (save the standard radio settings and restart), for a
 * board that already runs the firmware.
 */
/** The name this feature holds the board under (shared/lib/busy). */
export const BOARD_TOOL_JOB = "board-tool";

const messageOf = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

export const useBoardTool = () => {
  const devices = useDevices();
  const { job, claim } = useBusy();
  const [state, setState] = useState<BoardToolState>({ status: "idle" });
  /** Another job (a flash) holds the board, or a tool started before this page was left still runs. */
  const blocked = job !== null && state.status !== "busy";

  /** Must run from a click: the browser only opens the port picker then. */
  const run = async (tool: BoardTool) => {
    if (!devices.serial) return;
    const release = claim(BOARD_TOOL_JOB);
    if (!release) return;
    try {
      await runTool(tool);
    } finally {
      release();
    }
  };

  const runTool = async (tool: BoardTool) => {
    if (!devices.serial) return;
    let port;
    try {
      port = await devices.serial.requestPort({ filters: BOARD_PORT_FILTERS });
    } catch (error) {
      if (isPortPickerCancelled(error)) return;
      setState({
        status: "failed",
        tool,
        code: "portPicker",
        detail: messageOf(error),
      });
      return;
    }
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
        detail: messageOf(error),
      });
    } finally {
      await session.close();
    }
  };

  return { state, blocked, run };
};
