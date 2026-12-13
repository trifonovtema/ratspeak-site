import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  BoardLogStore,
  type BoardLog,
  type BoardLogSnapshot,
} from "./boardLogStore.ts";

const BoardLogContext = createContext<BoardLogStore | null>(null);

/**
 * One log for the app's session: the connect step, a flash and the board
 * tools write to it without knowing about each other, and it outlives the
 * Flash page being left while a flash still runs.
 */
export const BoardLogProvider = ({
  store,
  children,
}: {
  /** For tests: a store with its own clock. */
  store?: BoardLogStore;
  children: ReactNode;
}) => {
  const [value] = useState(() => store ?? new BoardLogStore());
  return (
    <BoardLogContext.Provider value={value}>
      {children}
    </BoardLogContext.Provider>
  );
};

const useStore = (): BoardLogStore => {
  const store = useContext(BoardLogContext);
  if (!store) throw new Error("useBoardLog needs a BoardLogProvider");
  return store;
};

/** Writing to the log; stable, does not re-render on new lines. */
export const useBoardLog = (): BoardLog => useStore();

/** The log as it is now, and the panel's open state; re-renders on every change. */
export const useBoardLogState = (): BoardLogSnapshot & {
  setOpen: (open: boolean) => void;
  clear: () => void;
} => {
  const store = useStore();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return { ...snapshot, setOpen: store.setOpen, clear: store.clear };
};

/** The log panel's element id, for "see the log" links elsewhere on the page. */
export const BOARD_LOG_ID = "board-log";
