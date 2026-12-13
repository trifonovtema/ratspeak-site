import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BoardLogProvider, BoardLogStore } from "@/shared/lib/boardLog";

import { BoardLogPanel } from "./BoardLogPanel.tsx";

const at = (seconds: number) => new Date(2026, 11, 13, 9, 0, seconds).getTime();

const setup = () => {
  let now = at(0);
  const store = new BoardLogStore(() => now);
  const user = userEvent.setup();
  render(
    <BoardLogProvider store={store}>
      <BoardLogPanel about={{ release: "v1.2.0", firmware: "1.86-tema.2" }} />
    </BoardLogProvider>,
  );
  const tick = (seconds: number) => {
    now = at(seconds);
  };
  return { store, user, tick };
};

// jsdom has no object URLs: the download test puts them in, this takes them out.
const { createObjectURL, revokeObjectURL } = URL;

afterEach(() => {
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("BoardLogPanel", () => {
  it("says it is empty until something happens", () => {
    setup();
    expect(screen.getByText(/Nothing here yet/)).toBeInTheDocument();
    expect(screen.queryByRole("log")).toBeNull();
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
  });

  it("shows the lines with their time once opened, and folds on request", async () => {
    const { store, user, tick } = setup();
    act(() => {
      store.line("Port picked: USB 0x303a:0x1001");
      tick(3);
      store.output("Connecting...");
    });
    const toggle = screen.getByRole("button", { name: "Show the log" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("log")).toBeNull();

    await user.click(toggle);
    const log = screen.getByRole("log", { name: "Log lines" });
    expect(within(log).getByText("09:00:00")).toBeInTheDocument();
    expect(
      within(log).getByText("Port picked: USB 0x303a:0x1001"),
    ).toBeVisible();
    // Output still waiting for its newline shows as the last line.
    expect(within(log).getByText("Connecting...")).toBeVisible();
    expect(within(log).getByText("09:00:03")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Hide the log" }));
    expect(screen.queryByRole("log")).toBeNull();
    expect(store.getSnapshot().open).toBe(false);
  });

  it("opens by itself on an error and marks it", () => {
    const { store } = setup();
    act(() => store.error("Flash failed"));
    const line = within(screen.getByRole("log")).getByText("Flash failed");
    expect(line.closest("li")).toHaveAttribute("data-level", "error");
  });

  it("notes the lines it dropped", () => {
    const { store } = setup();
    act(() => {
      store.show();
      for (let index = 0; index < 405; index += 1) store.line(`line ${index}`);
    });
    expect(
      screen.getByText(
        "… 5 earlier lines dropped (the log keeps the last 400)",
      ),
    ).toBeInTheDocument();
  });

  it("copies the log as text and says so", async () => {
    const { store, user } = setup();
    act(() => {
      store.line("one");
      store.error("two");
    });
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(await navigator.clipboard.readText()).toBe(
      "[09:00:00] one\n[09:00:00] ERROR two",
    );
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
  });

  it("keeps saying a copy failed until the next try", async () => {
    const { store, user } = setup();
    act(() => store.line("one"));
    const write = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockRejectedValueOnce(new DOMException("denied", "NotAllowedError"));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(screen.getByRole("status")).toHaveTextContent(/Could not copy/);
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.getByRole("status")).toHaveTextContent(/Could not copy/);

    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(write).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("starts at the newest line again when an error opens it", () => {
    const { store } = setup();
    act(() => {
      store.show();
      for (let index = 0; index < 50; index += 1) store.line(`line ${index}`);
    });
    const log = screen.getByTestId("board-log-lines");
    Object.defineProperty(log, "scrollHeight", { value: 1000 });
    Object.defineProperty(log, "clientHeight", { value: 200 });
    // The user scrolls up to read, then folds the log.
    log.scrollTop = 100;
    fireEvent.scroll(log);
    act(() => store.line("while reading"));
    expect(log.scrollTop).toBe(100);
    act(() => store.fold());
    act(() => store.error("Flash failed"));
    expect(log.scrollTop).toBe(1000);
  });

  it("downloads a .txt with the header and clears", async () => {
    const { store, user } = setup();
    act(() => store.line("one"));
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return "blob:log";
    });
    URL.revokeObjectURL = vi.fn();
    let name = "";
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        name = this.download;
      });
    await user.click(screen.getByRole("button", { name: "Download .txt" }));
    expect(click).toHaveBeenCalledOnce();
    expect(name).toMatch(/^ratspeak-flash-log-\d{8}-\d{6}\.txt$/);
    const text = await blobs[0].text();
    expect(text).toContain("Release: v1.2.0");
    expect(text).toContain("Firmware: 1.86-tema.2");
    expect(text).toContain(`Browser: ${navigator.userAgent}`);
    expect(text).toContain("[09:00:00] one");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByText(/Nothing here yet/)).toBeInTheDocument();
  });
});
