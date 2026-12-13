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
import { errorMessage } from "@/shared/lib/errors.ts";
import {
  isPortPickerCancelled,
  reopenPort,
  SerialLink,
  type SerialPortLike,
} from "@/shared/lib/serial";
import { sleep } from "@/shared/lib/sleep.ts";

import { leaveBoard } from "./boardLink.ts";
import { BOARD_PORT_FILTERS } from "./boardSession.ts";
import { probeBoard, type BoardProbe } from "./probe.ts";

export type BoardConnectionState =
  /** No board chosen (or it was let go). */
  | { status: "idle"; note?: "unplugged" | "notBack" }
  /** Opening the port or asking the board; `boardId` as in "connected". */
  | { status: "connecting"; boardId: number }
  /**
   * The port is open in normal mode and the board was asked about itself.
   * `boardId` changes when the user connects or checks again, not when a
   * flash or a tool hands the board back: choices made for this board hold
   * across the job.
   */
  | { status: "connected"; probe: BoardProbe; boardId: number }
  /** A flash or a board tool has the port; `probe` is from before. */
  | { status: "inUse"; probe: BoardProbe | null; boardId: number }
  | {
      status: "failed";
      code: "portPicker" | "portBusy" | "probeFailed";
      detail: string;
    };

export interface BoardConnection {
  state: BoardConnectionState;
  /** Step 1, from a click: pick the port, open it and ask the board about itself. */
  connect: () => Promise<void>;
  /** Asks the connected board again (e.g. after disconnecting the app). */
  recheck: () => Promise<void>;
  /** Says goodbye to the firmware (CMD_LEAVE) and closes the port: the board is free for other programs. */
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
  const boardId = useRef(0);
  const mounted = useRef(true);
  const options = useMemo(
    () => ({ timeScale: devices.timeScale }),
    [devices.timeScale],
  );

  const update = useCallback((next: BoardConnectionState) => {
    if (mounted.current) setState(next);
  }, []);

  /** `leave`: tell the firmware the host is gone first (not before esptool takes the port). */
  const closeLink = useCallback(async (leave: boolean) => {
    const open = link.current;
    link.current = null;
    if (!open) return;
    if (leave) await leaveBoard(open);
    await open.close();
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

  /**
   * Asks the board about itself. Never throws: if the port goes away
   * meanwhile (cable pulled, page left) it ends quietly, the rest of the
   * provider has already said so; any other error is shown.
   */
  const probe = useCallback(
    async (open: SerialLink, detectMs?: number) => {
      update({ status: "connecting", boardId: boardId.current });
      try {
        const result = await probeBoard(open, { ...options, detectMs });
        if (link.current === open)
          update({
            status: "connected",
            probe: result,
            boardId: boardId.current,
          });
      } catch (error) {
        // A pulled cable fails the write before the read loop notices.
        await Promise.race([open.ended, sleep(100)]);
        if (link.current !== open || open.lost) return;
        link.current = null;
        port.current = null;
        await open.close();
        update({
          status: "failed",
          code: "probeFailed",
          detail: errorMessage(error),
        });
      }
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
            detail: errorMessage(error),
          });
        }
        return;
      }
      await closeLink(true);
      port.current = null;
      boardId.current += 1;
      update({ status: "connecting", boardId: boardId.current });
      let open: SerialLink;
      try {
        open = await SerialLink.open(picked);
      } catch (error) {
        update({
          status: "failed",
          code: "portBusy",
          detail: errorMessage(error),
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
      boardId.current += 1;
      await probe(open);
    } finally {
      release();
    }
  }, [claim, probe]);

  const disconnect = useCallback(async () => {
    await closeLink(true);
    port.current = null;
    update({ status: "idle" });
  }, [closeLink, update]);

  const takePort = useCallback(async () => {
    const chosen = port.current;
    if (!chosen) return null;
    const before = state.status === "connected" ? state.probe : null;
    // No CMD_LEAVE: the job restarts the board (esptool, or the tool
    // itself), and Disconnect says goodbye later.
    await closeLink(false);
    update({ status: "inUse", probe: before, boardId: boardId.current });
    return chosen;
  }, [closeLink, state, update]);

  const giveBack = useCallback(
    async (last: SerialPortLike | null) => {
      port.current = null;
      if (!last || !mounted.current) {
        update({ status: "idle" });
        return;
      }
      update({ status: "connecting", boardId: boardId.current });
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
      void closeLink(true);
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
