import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BusyProvider, useBusy } from "@/shared/lib/busy";
import { BrowserRouter, createHistory, Link } from "@/shared/lib/router";

import { LeaveGuard } from "./LeaveGuard.tsx";

// The dialog's chunk cannot be loaded (a deploy replaced it, or offline).
vi.mock("./LeaveDialog.tsx", () => {
  throw new Error("Failed to fetch dynamically imported module");
});

const Flashing = () => {
  const { claim } = useBusy();
  useEffect(() => claim("flash") ?? undefined, [claim]);
  return null;
};

afterEach(() => {
  vi.restoreAllMocks();
});

const setup = async () => {
  window.history.replaceState(null, "", "/flash");
  render(
    <BrowserRouter history={createHistory(window)}>
      <BusyProvider>
        <Flashing />
        <Link to="/downloads">Downloads</Link>
        <LeaveGuard />
      </BusyProvider>
    </BrowserRouter>,
  );
  // Let the failed import settle.
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  return userEvent.setup();
};

describe("LeaveGuard without its dialog's chunk", () => {
  it("still asks, with the browser's confirm and the same words", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = await setup();
    await user.click(screen.getByRole("link", { name: "Downloads" }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(confirm.mock.calls[0][0]).toMatch(
      /^Leave while the site is working with the board\?\n\nThe site is working/,
    );
    expect(window.location.pathname).toBe("/flash");

    confirm.mockReturnValue(true);
    await user.click(screen.getByRole("link", { name: "Downloads" }));
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(window.location.pathname).toBe("/downloads");
  });
});
