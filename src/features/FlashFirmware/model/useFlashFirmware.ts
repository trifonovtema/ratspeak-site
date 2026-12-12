import { useEffect, useReducer, useRef } from "react";

import type { FirmwareRelease } from "@/entities/Release";
import { BOARD_PORT_FILTERS } from "@/entities/RnodeBoard";
import { useDevices } from "@/shared/lib/device";
import {
  isPortPickerCancelled,
  type SerialPortLike,
} from "@/shared/lib/serial";

import { flashReducer, initialFlashState } from "./flashState.ts";
import { buildFlashPlan, type FlashMode } from "./plan.ts";
import { runFlash } from "./runFlash.ts";

export const useFlashFirmware = (firmware: FirmwareRelease) => {
  const devices = useDevices();
  const [state, dispatch] = useReducer(flashReducer, initialFlashState);
  const portRequest = useRef<((port: SerialPortLike | null) => void) | null>(
    null,
  );
  const busy = state.status === "running" || state.status === "waitingForPort";

  // Leaving mid-write is the one way to leave a board half-flashed.
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  /** Must run from a click: the browser only opens the port picker then. */
  const start = async (mode: FlashMode) => {
    if (!devices.serial || busy) return;
    let port: SerialPortLike;
    try {
      port = await devices.serial.requestPort({ filters: BOARD_PORT_FILTERS });
    } catch (error) {
      if (isPortPickerCancelled(error)) return;
      throw error;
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
      if (!isPortPickerCancelled(error)) throw error;
    }
  };

  const stopWaitingForPort = () => {
    const resolve = portRequest.current;
    portRequest.current = null;
    dispatch({ type: "portPicked" });
    resolve?.(null);
  };

  const reset = () => dispatch({ type: "reset" });

  return { state, busy, start, pickPortAgain, stopWaitingForPort, reset };
};
