/*
 * The site's browser history: what wouter reads the path from, and the one
 * place that can hold a navigation while the site works with the board.
 * Every entry the page creates carries its position (history.state.idx),
 * so a Back or Forward the guard holds can be undone and redone.
 */

export interface BlockerArgs {
  currentPath: string;
  nextPath: string;
}
export type ShouldBlock = (args: BlockerArgs) => boolean;
/** unblocked: nothing held; blocked: a navigation waits for proceed() or reset(). */
export type BlockerState = "unblocked" | "blocked" | "proceeding";

export interface NavigateOptions {
  replace?: boolean;
}

export interface AppHistory {
  path: () => string;
  blockerState: () => BlockerState;
  /** Path and blocker changes; listens to the browser while anyone listens. */
  subscribe: (listener: () => void) => () => void;
  navigate: (to: string, options?: NavigateOptions) => void;
  /** Sets the one blocker; returns its removal. */
  block: (shouldBlock: ShouldBlock) => () => void;
  proceed: () => void;
  reset: () => void;
}

const readIndex = (state: unknown): number | null => {
  const idx = (state as { idx?: unknown } | null)?.idx;
  return typeof idx === "number" ? idx : null;
};

const withIndex = (state: unknown, idx: number) => ({
  ...(typeof state === "object" ? state : null),
  idx,
});

export const createHistory = (win: Window = window): AppHistory => {
  const { history: browser, location } = win;
  let index = readIndex(browser.state);
  if (index === null) {
    index = 0;
    browser.replaceState(withIndex(browser.state, index), "");
  }
  let path = location.pathname;
  let shouldBlock: ShouldBlock | null = null;
  let held: (() => void) | null = null;
  let blockerState: BlockerState = "unblocked";
  // The next popstate is one this history caused itself.
  let ownPop: "revert" | "proceed" | null = null;
  const listeners = new Set<() => void>();

  const emit = () => {
    for (const listener of listeners) listener();
  };
  const arrive = () => {
    path = location.pathname;
    if (blockerState === "proceeding") {
      held = null;
      blockerState = "unblocked";
    }
    emit();
  };
  const hold = (retry: () => void) => {
    held = retry;
    blockerState = "blocked";
    emit();
  };

  const write = (to: string, replace: boolean) => {
    if (replace) {
      browser.replaceState(withIndex(null, index!), "", to);
    } else {
      index! += 1;
      browser.pushState(withIndex(null, index!), "", to);
    }
    arrive();
  };

  const onPop = () => {
    const next = readIndex(browser.state);
    if (ownPop === "revert") {
      ownPop = null;
      return;
    }
    if (next === null) {
      // An entry the page did not create (a #fragment link): number it.
      index! += 1;
      browser.replaceState(withIndex(browser.state, index!), "");
      arrive();
      return;
    }
    const delta = index! - next;
    if (ownPop === "proceed") {
      ownPop = null;
      index = next;
      arrive();
      return;
    }
    if (
      delta !== 0 &&
      shouldBlock?.({ currentPath: path, nextPath: location.pathname })
    ) {
      // Back where the user was until they decide.
      ownPop = "revert";
      browser.go(delta);
      hold(() => {
        ownPop = "proceed";
        browser.go(-delta);
      });
      return;
    }
    index = next;
    arrive();
  };

  return {
    path: () => path,
    blockerState: () => blockerState,
    subscribe: (listener) => {
      if (listeners.size === 0) win.addEventListener("popstate", onPop);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) win.removeEventListener("popstate", onPop);
      };
    },
    navigate: (to, { replace = false } = {}) => {
      const url = new URL(to, location.href);
      // A link to where the user already is replaces the entry, as
      // react-router did.
      const same =
        url.pathname === location.pathname &&
        url.search === location.search &&
        url.hash === location.hash;
      const go = () => write(to, replace || same);
      if (shouldBlock?.({ currentPath: path, nextPath: url.pathname })) {
        hold(go);
        return;
      }
      go();
    },
    block: (next) => {
      shouldBlock = next;
      return () => {
        if (shouldBlock !== next) return;
        shouldBlock = null;
        if (blockerState === "blocked") {
          held = null;
          blockerState = "unblocked";
          emit();
        }
      };
    },
    proceed: () => {
      if (blockerState !== "blocked" || !held) return;
      const retry = held;
      blockerState = "proceeding";
      emit();
      retry();
    },
    reset: () => {
      if (blockerState !== "blocked") return;
      held = null;
      blockerState = "unblocked";
      emit();
    },
  };
};
