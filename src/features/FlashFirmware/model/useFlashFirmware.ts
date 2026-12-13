import { useEffect, useReducer, useRef } from "react";

import type { FirmwareRelease } from "@/entities/Release";
import { BOARD_PORT_FILTERS } from "@/entities/RnodeBoard";
import { useBusy } from "@/shared/lib/busy";
import { useDevices } from "@/shared/lib/device";
import {
  isPortPickerCancelled,
  type SerialPortLike,
} from "@/shared/lib/serial";

import { flashReducer, initialFlashState } from "./flashState.ts";
import { buildFlashPlan, type FlashMode } from "./plan.ts";
import { runFlash } from "./runFlash.ts";

/** The name this feature holds the board under (shared/lib/busy). */
export const FLASH_JOB = "flash";

const messageOf = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

export const useFlashFirmware = (firmware: FirmwareRelease) => {
  const devices = useDevices();
  const { job, claim } = useBusy();
  const [state, dispatch] = useReducer(flashReducer, initialFlashState);
  const portRequest = useRef<((port: SerialPortLike | null) => void) | null>(
    null,
  );
  const busy = state.status === "running" || state.status === "waitingForPort";
  /** Another job holds the board, or a flash started before this page was left and opened again still runs. */
  const blocked = job !== null && !busy;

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

  /** Must run from a click: the browser only opens the port picker then. */
  const start = async (mode: FlashMode) => {
    if (!devices.serial) return;
    const release = claim(FLASH_JOB);
    if (!release) return;
    try {
      let port: SerialPortLike;
      try {
        port = await devices.serial.requestPort({
          filters: BOARD_PORT_FILTERS,
        });
      } catch (error) {
        if (isPortPickerCancelled(error)) return;
        dispatch({
          type: "failed",
          failure: { code: "portPicker", detail: messageOf(error) },
        });
        return;
      }
      const plan = buildFlashPlan(firmware, mode);
      dispatch({ type: "started", plan });
      await runFlash({
        devices,
        firmware,
        plan,
        port,
        emit: dispatch,
        askForPort: () =>
          new Promise((resolve) => {
            portRequest.current = resolve;
            dispatch({ type: "waitingForPort" });
          }),
      });
    } finally {
      release();
    }
  };

  /** "Pick the port again" after a restart; from a click as well. */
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
        dispatch({ type: "log", line: messageOf(error) });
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
    start,
    pickPortAgain,
    stopWaitingForPort,
    reset,
  };
};
