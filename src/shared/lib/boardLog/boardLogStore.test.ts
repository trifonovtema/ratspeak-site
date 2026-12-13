import { describe, expect, it, vi } from "vitest";

import { BoardLogStore } from "./boardLogStore.ts";

describe("BoardLogStore", () => {
  it("stamps lines with its clock and tells subscribers", () => {
    let now = 1000;
    const store = new BoardLogStore(() => now);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.line("Port picked");
    now = 2000;
    store.output("Connecting...");
    store.output("\n");
    expect(store.getSnapshot().lines).toEqual([
      { id: 1, at: 1000, text: "Port picked", level: "info" },
      { id: 2, at: 2000, text: "Connecting...", level: "info" },
    ]);
    expect(listener).toHaveBeenCalledTimes(3);
    unsubscribe();
    store.line("unheard");
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("opens on show and on an error, folds on fold", () => {
    const store = new BoardLogStore(() => 0);
    expect(store.getSnapshot().open).toBe(false);
    store.show();
    expect(store.getSnapshot().open).toBe(true);
    store.fold();
    expect(store.getSnapshot().open).toBe(false);
    store.error("Flash failed");
    expect(store.getSnapshot().open).toBe(true);
  });

  it("keeps the same snapshot when nothing changes", () => {
    const store = new BoardLogStore(() => 0);
    const before = store.getSnapshot();
    store.fold();
    store.output("");
    expect(store.getSnapshot()).toBe(before);
  });

  it("clears everything but the open state", () => {
    const store = new BoardLogStore(() => 0);
    store.show();
    for (let index = 0; index < 500; index += 1) store.line(`line ${index}`);
    store.output("Connecting...");
    store.clear();
    expect(store.getSnapshot()).toMatchObject({
      lines: [],
      dropped: 0,
      pending: null,
      open: true,
    });
  });
});
