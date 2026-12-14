import { afterEach, describe, expect, it, vi } from "vitest";

import { createHistory, type AppHistory } from "./history.ts";

const popped = () =>
  new Promise<void>((resolve) =>
    window.addEventListener("popstate", () => resolve(), { once: true }),
  );

/** Waits until the browser has settled after the guard's own go(). */
const settled = () => new Promise((resolve) => setTimeout(resolve, 50));

let stop: (() => void) | null = null;
const start = (path = "/") => {
  window.history.replaceState(null, "", path);
  const history = createHistory(window);
  const listener = vi.fn();
  stop = history.subscribe(listener);
  return { history, listener };
};

const back = async (history: AppHistory) => {
  const pop = popped();
  window.history.back();
  await pop;
  await settled();
  return history;
};

afterEach(() => {
  stop?.();
  stop = null;
});

describe("createHistory", () => {
  it("numbers the entry it starts on and the ones it pushes", () => {
    const { history, listener } = start("/");
    expect(window.history.state).toEqual({ idx: 0 });
    history.navigate("/flash");
    expect(window.location.pathname).toBe("/flash");
    expect(window.history.state).toEqual({ idx: 1 });
    expect(history.path()).toBe("/flash");
    expect(listener).toHaveBeenCalled();
  });

  it("replaces the entry for a link to the current page", () => {
    const { history } = start("/");
    history.navigate("/help");
    const length = window.history.length;
    history.navigate("/help");
    expect(window.history.length).toBe(length);
    expect(window.history.state).toEqual({ idx: 1 });
  });

  it("follows Back", async () => {
    const { history } = start("/");
    history.navigate("/downloads");
    await back(history);
    expect(history.path()).toBe("/");
    expect(window.history.state).toEqual({ idx: 0 });
  });

  it("holds a link while blocked, then follows it on proceed", () => {
    const { history } = start("/flash");
    const shouldBlock = vi.fn(() => true);
    const unblock = history.block(shouldBlock);
    history.navigate("/downloads");
    expect(shouldBlock).toHaveBeenCalledWith({
      currentPath: "/flash",
      nextPath: "/downloads",
    });
    expect(history.blockerState()).toBe("blocked");
    expect(window.location.pathname).toBe("/flash");

    history.proceed();
    expect(window.location.pathname).toBe("/downloads");
    expect(history.path()).toBe("/downloads");
    expect(history.blockerState()).toBe("unblocked");
    unblock();
  });

  it("drops a held link on reset", () => {
    const { history } = start("/flash");
    const unblock = history.block(() => true);
    history.navigate("/downloads");
    history.reset();
    expect(history.blockerState()).toBe("unblocked");
    expect(window.location.pathname).toBe("/flash");
    expect(history.path()).toBe("/flash");
    unblock();
  });

  it("undoes a held Back, and goes back on proceed", async () => {
    const { history } = start("/");
    history.navigate("/flash");
    const unblock = history.block(
      ({ currentPath, nextPath }) => currentPath !== nextPath,
    );
    await back(history);
    expect(history.blockerState()).toBe("blocked");
    expect(window.location.pathname).toBe("/flash");
    expect(history.path()).toBe("/flash");

    const pop = popped();
    history.proceed();
    await pop;
    expect(window.location.pathname).toBe("/");
    expect(history.path()).toBe("/");
    expect(history.blockerState()).toBe("unblocked");
    unblock();
  });

  it("lets a #fragment link through and numbers its entry", async () => {
    const { history } = start("/help");
    const unblock = history.block(
      ({ currentPath, nextPath }) => currentPath !== nextPath,
    );
    const pop = popped();
    window.location.hash = "#main";
    await pop;
    expect(history.blockerState()).toBe("unblocked");
    expect(window.history.state).toEqual({ idx: 1 });
    expect(history.path()).toBe("/help");
    unblock();
  });

  it("forgets a held navigation when its blocker goes", () => {
    const { history } = start("/flash");
    const unblock = history.block(() => true);
    history.navigate("/help");
    unblock();
    expect(history.blockerState()).toBe("unblocked");
    history.navigate("/help");
    expect(window.location.pathname).toBe("/help");
  });
});
