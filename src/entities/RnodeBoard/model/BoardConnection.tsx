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

import { useBoardLog } from "@/shared/lib/boardLog";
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
import { describePort, describeProbe } from "./probeLog.ts";

export type BoardConnectionState =
  /** No board chosen (or it was let go). */
  | { status: "idle"; note?: "unplugged" | "notBack" }
  /** Opening the port or asking the board; `boardId` as in "connected". */
  | { status: "connecting"; boardId: number; handovers: number }
  /**
   * The port is open in normal mode and the board was asked about itself.
   * `boardId` changes when the user connects or checks again, not when a
   * flash or a tool hands the board back: choices made for this board hold
   * across the job. `handovers` counts the jobs that took the port
   * (takePort()): what was read from the board before one may be stale.
   */
  | {
      status: "connected";
      probe: BoardProbe;
      boardId: number;
      handovers: number;
    }
  /** A flash or a board tool has the port; `probe` is from before. */
  | {
      status: "inUse";
      probe: BoardProbe | null;
      boardId: number;
      handovers: number;
    }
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
  const log = useBoardLog();
  const [state, setState] = useState<BoardConnectionState>({
    status: "idle",
  });
  const port = useRef<SerialPortLike | null>(null);
  const link = useRef<SerialLink | null>(null);
  const boardId = useRef(0);
  const handovers = useRef(0);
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
        log.error("The board's port went away (unplugged?)");
        update({ status: "idle", note: "unplugged" });
      });
    },
    [log, update],
  );

  /**
   * Asks the board about itself. Never throws: if the port goes away
   * meanwhile (cable pulled, page left) it ends quietly, the rest of the
   * provider has already said so; any other error is shown.
   */
  const probe = useCallback(
    async (open: SerialLink, detectMs?: number) => {
      update({
        status: "connecting",
        boardId: boardId.current,
        handovers: handovers.current,
      });
      log.line(
        "Asking the board about itself: DETECT, FW_VERSION, CMD_FORK_VERSION, BOARD, PLATFORM, HASHES, ROM_READ, radio settings",
      );
      try {
        const result = await probeBoard(open, { ...options, detectMs });
        if (link.current === open) {
          for (const line of describeProbe(result)) log.line(line);
          update({
            status: "connected",
            probe: result,
            boardId: boardId.current,
            handovers: handovers.current,
          });
        }
      } catch (error) {
        // A pulled cable fails the write before the read loop notices.
        await Promise.race([open.ended, sleep(100)]);
        if (link.current !== open || open.lost) return;
        link.current = null;
        port.current = null;
        await open.close();
        log.error(`The board stopped answering: ${errorMessage(error)}`);
        update({
          status: "failed",
          code: "probeFailed",
          detail: errorMessage(error),
        });
      }
    },
    [log, options, update],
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
        if (isPortPickerCancelled(error)) {
          log.line("Port picker closed without a choice");
        } else {
          log.error(`Port picker failed: ${errorMessage(error)}`);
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
      log.line(`Port picked: ${describePort(picked.getInfo())}`);
      update({
        status: "connecting",
        boardId: boardId.current,
        handovers: handovers.current,
      });
      let open: SerialLink;
      try {
        open = await SerialLink.open(picked);
      } catch (error) {
        log.error(`Could not open the port: ${errorMessage(error)}`);
        update({
          status: "failed",
          code: "portBusy",
          detail: errorMessage(error),
        });
        return;
      }
      log.line("Port open at 115200 baud (KISS, DTR and RTS untouched)");
      adopt(open);
      await probe(open);
    } finally {
      release();
    }
  }, [adopt, claim, closeLink, devices.serial, log, probe, update]);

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
    const wasOpen = link.current !== null;
    await closeLink(true);
    port.current = null;
    if (wasOpen)
      log.line("Disconnected: said goodbye (CMD_LEAVE), port closed");
    update({ status: "idle" });
  }, [closeLink, log, update]);

  const takePort = useCallback(async () => {
    const chosen = port.current;
    if (!chosen) return null;
    const before = state.status === "connected" ? state.probe : null;
    // No CMD_LEAVE: the job restarts the board (esptool, or the tool
    // itself), and Disconnect says goodbye later.
    await closeLink(false);
    handovers.current += 1;
    log.line("KISS connection closed; the port is handed over");
    update({
      status: "inUse",
      probe: before,
      boardId: boardId.current,
      handovers: handovers.current,
    });
    return chosen;
  }, [closeLink, log, state, update]);

  const giveBack = useCallback(
    async (last: SerialPortLike | null) => {
      port.current = null;
      if (!last || !mounted.current) {
        update({ status: "idle" });
        return;
      }
      update({
        status: "connecting",
        boardId: boardId.current,
        handovers: handovers.current,
      });
      log.line("Waiting for the board's port to come back");
      // The board may still be restarting: wait for its port, then for
      // the firmware to answer.
      const scale = devices.timeScale;
      const open = await reopenPort(devices.serial, last, {
        timeoutMs: Math.max(1, Math.round(15_000 * scale)),
        intervalMs: Math.max(1, Math.round(500 * scale)),
      });
      if (!open) {
        log.error("The board's port did not come back after the restart");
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
    [adopt, devices.serial, devices.timeScale, log, probe, update],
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
