import { useEffect, useReducer, useRef } from "react";

import type { FirmwareRelease } from "@/entities/Release";
import { BOARD_PORT_FILTERS, useBoardConnection } from "@/entities/RnodeBoard";
import { useBoardLog } from "@/shared/lib/boardLog";
import { useBusy } from "@/shared/lib/busy";
import { useDevices } from "@/shared/lib/device";
import { errorMessage } from "@/shared/lib/errors.ts";
import {
  isPortPickerCancelled,
  type SerialPortLike,
} from "@/shared/lib/serial";

import { flashReducer, initialFlashState } from "./flashState.ts";
import { buildFlashPlan, type FlashMode } from "./plan.ts";
import { runFlash } from "./runFlash.ts";

/** The name this feature holds the board under (shared/lib/busy). */
export const FLASH_JOB = "flash";

/** Step 2: flash the board connected in step 1 (entities/RnodeBoard connection). */
export const useFlashFirmware = (firmware: FirmwareRelease) => {
  const devices = useDevices();
  const connection = useBoardConnection();
  const { job, claim } = useBusy();
  const log = useBoardLog();
  const [state, dispatch] = useReducer(flashReducer, initialFlashState);
  const portRequest = useRef<((port: SerialPortLike | null) => void) | null>(
    null,
  );
  const busy = state.status === "running" || state.status === "waitingForPort";
  /** Another job holds the board, or a flash started before this page was left and opened again still runs. */
  const blocked = job !== null && !busy;
  const connected = connection.state.status === "connected";

  // Leaving the page while asked for the port again: stop waiting, so the
  // flash ends (and lets go of the board) instead of waiting for ever.
  useEffect(
    () => () => {
      const resolve = portRequest.current;
      portRequest.current = null;
      resolve?.(null);
    },
    [],
  );

  const start = async (mode: FlashMode) => {
    if (!connected) return;
    const release = claim(FLASH_JOB);
    if (!release) return;
    try {
      const port = await connection.takePort();
      if (!port) return;
      const plan = buildFlashPlan(firmware, mode);
      dispatch({ type: "started", plan });
      // Watch it live; folded again once it went well (a failure keeps it open).
      log.show();
      const last = await runFlash({
        devices,
        firmware,
        plan,
        port,
        emit: (event) => {
          dispatch(event);
          if (event.type === "finished") log.fold();
        },
        log,
        askForPort: () =>
          new Promise((resolve) => {
            portRequest.current = resolve;
            log.line(
              "The board did not come back on its own after restarting: waiting for its port to be picked again",
            );
            dispatch({ type: "waitingForPort" });
          }),
      });
      // Show the board as it is now (it restarted with the new firmware).
      await connection.giveBack(last);
    } finally {
      release();
    }
  };

  /** "Pick the port again" after a restart; must run from a click. */
  const pickPortAgain = async () => {
    const resolve = portRequest.current;
    if (!resolve || !devices.serial) return;
    try {
      const port = await devices.serial.requestPort({
        filters: BOARD_PORT_FILTERS,
      });
      portRequest.current = null;
      dispatch({ type: "portPicked" });
      resolve(port);
    } catch (error) {
      // Cancelled, or the browser refused: the same choice stays open.
      if (!isPortPickerCancelled(error))
        log.error(`Port picker failed: ${errorMessage(error)}`);
    }
  };

  const stopWaitingForPort = () => {
    const resolve = portRequest.current;
    portRequest.current = null;
    dispatch({ type: "portPicked" });
    resolve?.(null);
  };

  const reset = () => dispatch({ type: "reset" });

  return {
    state,
    busy,
    blocked,
    connected,
    start,
    pickPortAgain,
    stopWaitingForPort,
    reset,
  };
};
