import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { BrowserRouter } from "./BrowserRouter.tsx";
import { createHistory } from "./history.ts";
import { NavLink } from "./NavLink.tsx";
import { useBlocker } from "./useBlocker.ts";
import { Link, Route, Switch } from "./index.ts";

const Guard = ({ on }: { on: boolean }) => {
  const blocker = useBlocker(
    ({ currentPath, nextPath }) => on && currentPath !== nextPath,
  );
  return blocker.state === "blocked" ? (
    <div role="dialog">
      <button onClick={blocker.reset}>Stay</button>
      <button onClick={blocker.proceed}>Leave</button>
    </div>
  ) : null;
};

const setup = (path: string, guard = false) => {
  window.history.replaceState(null, "", path);
  const history = createHistory(window);
  render(
    <BrowserRouter history={history}>
      <nav>
        {(
          [
            ["/", "Home"],
            ["/flash", "Flash"],
          ] as const
        ).map(([to, label]) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) => (isActive ? "on" : "off")}
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Switch>
        <Route path="/">
          <h1>Home page</h1>
          <Link to="/nowhere">Broken link</Link>
        </Route>
        <Route path="/flash">
          <h1>Flash page</h1>
        </Route>
        <Route path="*">
          <h1>Page not found</h1>
        </Route>
      </Switch>
      <Guard on={guard} />
    </BrowserRouter>,
  );
  return { user: userEvent.setup(), history };
};

describe("BrowserRouter", () => {
  it("shows the page for the address, with a trailing slash too", () => {
    setup("/flash/");
    expect(screen.getByRole("heading")).toHaveTextContent("Flash page");
  });

  it("shows the 404 page for an unknown address", () => {
    setup("/no-such-page");
    expect(screen.getByRole("heading")).toHaveTextContent("Page not found");
  });

  it("follows links and marks the current page in the nav", async () => {
    const { user } = setup("/");
    const home = screen.getByRole("link", { name: "Home" });
    const flash = screen.getByRole("link", { name: "Flash" });
    expect(home).toHaveAttribute("aria-current", "page");
    expect(home).toHaveClass("on");
    expect(flash).not.toHaveAttribute("aria-current");
    expect(flash).toHaveAttribute("href", "/flash");

    await user.click(flash);
    expect(await screen.findByText("Flash page")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/flash");
    expect(flash).toHaveAttribute("aria-current", "page");
    expect(home).toHaveClass("off");

    await act(async () => {
      const pop = new Promise((resolve) =>
        window.addEventListener("popstate", resolve, { once: true }),
      );
      window.history.back();
      await pop;
    });
    expect(await screen.findByText("Home page")).toBeInTheDocument();
  });

  it("holds a link while the guard is on, until Leave", async () => {
    const { user } = setup("/flash", true);
    await user.click(screen.getByRole("link", { name: "Home" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading")).toHaveTextContent("Flash page");

    await user.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.location.pathname).toBe("/flash");

    await user.click(screen.getByRole("link", { name: "Home" }));
    await user.click(screen.getByRole("button", { name: "Leave" }));
    expect(await screen.findByText("Home page")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.location.pathname).toBe("/");
  });

  it("leaves a modified click to the browser", async () => {
    const { user } = setup("/");
    const flash = screen.getByRole("link", { name: "Flash" });
    // jsdom does not open tabs: the page just must not navigate itself.
    flash.addEventListener("click", (event) => event.preventDefault());
    await user.keyboard("{Control>}");
    await user.click(flash);
    await user.keyboard("{/Control}");
    expect(window.location.pathname).toBe("/");
  });
});
