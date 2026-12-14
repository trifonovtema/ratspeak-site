import {
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";

import { useAppHistory } from "./BrowserRouter.tsx";
import type { BlockerState, ShouldBlock } from "./history.ts";

export interface Blocker {
  state: BlockerState;
  /** Lets the held navigation happen. */
  proceed: () => void;
  /** Drops the held navigation: the user stays. */
  reset: () => void;
}

/**
 * Holds the site's own navigations (links, Back, Forward) while
 * `shouldBlock` says so, like react-router's useBlocker.
 */
export const useBlocker = (shouldBlock: ShouldBlock): Blocker => {
  const history = useAppHistory();
  const latest = useRef(shouldBlock);
  useLayoutEffect(() => {
    latest.current = shouldBlock;
  });
  useEffect(() => history.block((args) => latest.current(args)), [history]);
  const state = useSyncExternalStore(
    history.subscribe,
    history.blockerState,
    history.blockerState,
  );
  return { state, proceed: history.proceed, reset: history.reset };
};
