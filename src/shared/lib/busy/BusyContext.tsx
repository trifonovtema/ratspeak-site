import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

/**
 * One board job at a time in the whole app (a flash, a board tool), and
 * what the app needs to warn before the user leaves during one. A job
 * holds the board from the click that starts it until its last step
 * returns, even if its page has been left meanwhile.
 */
export interface Busy {
  /** The job holding the board, or null. */
  job: string | null;
  /** Takes the board for `job`; null if another job holds it. Call the returned function when done (more calls do nothing). */
  claim: (job: string) => (() => void) | null;
}

const BusyContext = createContext<Busy | null>(null);

export const BusyProvider = ({ children }: { children: ReactNode }) => {
  // The ref answers at once: two clicks in one frame must not both win.
  const holder = useRef<string | null>(null);
  const [job, setJob] = useState<string | null>(null);
  const claim = useCallback((next: string) => {
    if (holder.current !== null) return null;
    holder.current = next;
    setJob(next);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      holder.current = null;
      setJob(null);
    };
  }, []);
  const value = useMemo(() => ({ job, claim }), [job, claim]);
  return <BusyContext.Provider value={value}>{children}</BusyContext.Provider>;
};

export const useBusy = (): Busy => {
  const busy = useContext(BusyContext);
  if (!busy) throw new Error("useBusy needs a BusyProvider");
  return busy;
};
