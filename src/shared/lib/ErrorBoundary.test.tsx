import { render, screen } from "@testing-library/react";
import { lazy, Suspense } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ErrorBoundary } from "./ErrorBoundary.tsx";

const Broken = lazy(() =>
  Promise.reject(new Error("Failed to fetch dynamically imported module")),
);

afterEach(() => {
  vi.restoreAllMocks();
});

const tree = (resetKey: string, page: React.ReactNode) => (
  <ErrorBoundary resetKey={resetKey} fallback={<p>Reload the page</p>}>
    <Suspense fallback={<p>Loading</p>}>{page}</Suspense>
  </ErrorBoundary>
);

describe("ErrorBoundary", () => {
  it("shows its fallback for a chunk that will not load, and tries the next page", async () => {
    // React reports the caught error on the console.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { rerender } = render(tree("/help", <Broken />));
    expect(await screen.findByText("Reload the page")).toBeInTheDocument();

    rerender(tree("/", <h1>Home</h1>));
    expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument();
    expect(screen.queryByText("Reload the page")).toBeNull();
  });
});
