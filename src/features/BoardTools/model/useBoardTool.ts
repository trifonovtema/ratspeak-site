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
      code: BoardErrorCode | "unknown";
      detail: string;
    };

/**
 * The fork's `make rs-hash` (store the hash of the firmware the board runs)
 * and `make rs-radio` (save the standard radio settings and restart), for a
 * board that already runs the firmware.
 */
export const useBoardTool = () => {
  const devices = useDevices();
  const [state, setState] = useState<BoardToolState>({ status: "idle" });

  /** Must run from a click: the browser only opens the port picker then. */
  const run = async (tool: BoardTool) => {
    if (!devices.serial || state.status === "busy") return;
    let port;
    try {
      port = await devices.serial.requestPort({ filters: BOARD_PORT_FILTERS });
    } catch (error) {
      if (isPortPickerCancelled(error)) return;
      throw error;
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
        detail:
          error instanceof Error
            ? `${error.name}: ${error.message}`
            : String(error),
      });
    } finally {
      await session.close();
    }
  };

  return { state, run };
};
