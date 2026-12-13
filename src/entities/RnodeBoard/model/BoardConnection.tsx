import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useBusy } from "@/shared/lib/busy";
import { useDevices } from "@/shared/lib/device";
import {
  isPortPickerCancelled,
  reopenPort,
  SerialLink,
  type SerialPortLike,
} from "@/shared/lib/serial";

import { BOARD_PORT_FILTERS } from "./boardSession.ts";
import { probeBoard, type BoardProbe } from "./probe.ts";

export type BoardConnectionState =
  /** No board chosen (or it was let go). */
  | { status: "idle"; note?: "unplugged" | "notBack" }
  | { status: "connecting" }
  /** The port is open in normal mode and the board was asked about itself. */
  | { status: "connected"; probe: BoardProbe }
  /** A flash or a board tool has the port; `probe` is from before. */
  | { status: "inUse"; probe: BoardProbe | null }
  | { status: "failed"; code: "portPicker" | "portBusy"; detail: string };

export interface BoardConnection {
  state: BoardConnectionState;
  /** Step 1, from a click: pick the port, open it and ask the board about itself. */
  connect: () => Promise<void>;
  /** Asks the connected board again (e.g. after disconnecting the app). */
  recheck: () => Promise<void>;
  /** Closes the port: the board is free for other programs. */
  disconnect: () => Promise<void>;
  /**
   * For a job holding the board (shared/lib/busy): closes the normal-mode
   * connection and hands over the port (esptool and the board session open
   * it themselves). Null when no board is connected.
   */
  takePort: () => Promise<SerialPortLike | null>;
  /** After the job: opens the board's port again (it may be a new object after a restart) and asks the board about itself. */
  giveBack: (port: SerialPortLike | null) => Promise<void>;
}

/** The name the connect step holds the board under (shared/lib/busy). */
export const CONNECT_JOB = "connect";

const messageOf = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

const BoardConnectionContext = createContext<BoardConnection | null>(null);

/**
 * One board for the Flash page: chosen once ("Connect"), then used by the
 * flash and the board tools without asking for the port again. Leaving
 * the page closes the port.
 */
export const BoardConnectionProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const devices = useDevices();
  const { claim } = useBusy();
  const [state, setState] = useState<BoardConnectionState>({
    status: "idle",
  });
  const port = useRef<SerialPortLike | null>(null);
  const link = useRef<SerialLink | null>(null);
  const mounted = useRef(true);
  const options = useMemo(
    () => ({ timeScale: devices.timeScale }),
    [devices.timeScale],
  );

  const update = useCallback((next: BoardConnectionState) => {
    if (mounted.current) setState(next);
  }, []);

  const closeLink = useCallback(async () => {
    const open = link.current;
    link.current = null;
    await open?.close();
  }, []);

  /** Keeps `open` as the connection and notices when the cable goes. */
  const adopt = useCallback(
    (open: SerialLink) => {
      link.current = open;
      port.current = open.port;
      void open.ended.then(() => {
        if (link.current !== open || !open.lost) return;
        link.current = null;
        port.current = null;
        update({ status: "idle", note: "unplugged" });
      });
    },
    [update],
  );

  const probe = useCallback(
    async (open: SerialLink, detectMs?: number) => {
      update({ status: "connecting" });
      const result = await probeBoard(open, { ...options, detectMs });
      if (link.current === open) update({ status: "connected", probe: result });
    },
    [options, update],
  );

  const connect = useCallback(async () => {
    if (!devices.serial) return;
    const release = claim(CONNECT_JOB);
    if (!release) return;
    try {
      let picked: SerialPortLike;
      try {
        picked = await devices.serial.requestPort({
          filters: BOARD_PORT_FILTERS,
        });
      } catch (error) {
        if (!isPortPickerCancelled(error)) {
          update({
            status: "failed",
            code: "portPicker",
            detail: messageOf(error),
          });
        }
        return;
      }
      await closeLink();
      port.current = null;
      update({ status: "connecting" });
      let open: SerialLink;
      try {
        open = await SerialLink.open(picked);
      } catch (error) {
        update({
          status: "failed",
          code: "portBusy",
          detail: messageOf(error),
        });
        return;
      }
      adopt(open);
      await probe(open);
    } finally {
      release();
    }
  }, [adopt, claim, closeLink, devices.serial, probe, update]);

  const recheck = useCallback(async () => {
    const open = link.current;
    if (!open) return;
    const release = claim(CONNECT_JOB);
    if (!release) return;
    try {
      await probe(open);
    } finally {
      release();
    }
  }, [claim, probe]);

  const disconnect = useCallback(async () => {
    await closeLink();
    port.current = null;
    update({ status: "idle" });
  }, [closeLink, update]);

  const takePort = useCallback(async () => {
    const chosen = port.current;
    if (!chosen) return null;
    const before = state.status === "connected" ? state.probe : null;
    await closeLink();
    update({ status: "inUse", probe: before });
    return chosen;
  }, [closeLink, state, update]);

  const giveBack = useCallback(
    async (last: SerialPortLike | null) => {
      port.current = null;
      if (!last || !mounted.current) {
        update({ status: "idle" });
        return;
      }
      update({ status: "connecting" });
      // The board may still be restarting: wait for its port, then for
      // the firmware to answer.
      const scale = devices.timeScale;
      const open = await reopenPort(devices.serial, last, {
        timeoutMs: Math.max(1, Math.round(15_000 * scale)),
        intervalMs: Math.max(1, Math.round(500 * scale)),
      });
      if (!open) {
        update({ status: "idle", note: "notBack" });
        return;
      }
      if (!mounted.current) {
        await open.close();
        return;
      }
      adopt(open);
      await probe(open, 20_000);
    },
    [adopt, devices.serial, devices.timeScale, probe, update],
  );

  // Leaving the page lets go of the board.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      void closeLink();
    };
  }, [closeLink]);

  const value = useMemo(
    () => ({ state, connect, recheck, disconnect, takePort, giveBack }),
    [state, connect, recheck, disconnect, takePort, giveBack],
  );
  return (
    <BoardConnectionContext.Provider value={value}>
      {children}
    </BoardConnectionContext.Provider>
  );
};

export const useBoardConnection = (): BoardConnection => {
  const connection = useContext(BoardConnectionContext);
  if (!connection)
    throw new Error("useBoardConnection needs a BoardConnectionProvider");
  return connection;
};
