import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { BusyProvider, useBusy } from "./BusyContext.tsx";

const wrapper = ({ children }: { children: ReactNode }) => (
  <BusyProvider>{children}</BusyProvider>
);

describe("useBusy", () => {
  it("gives the board to one job at a time", () => {
    const { result } = renderHook(() => useBusy(), { wrapper });
    let release: (() => void) | null = null;
    act(() => {
      release = result.current.claim("flash");
    });
    expect(result.current.job).toBe("flash");
    expect(result.current.claim("tool")).toBeNull();
    act(() => release?.());
    expect(result.current.job).toBeNull();
    act(() => {
      expect(result.current.claim("tool")).not.toBeNull();
    });
    expect(result.current.job).toBe("tool");
  });

  it("ignores a second release", () => {
    const { result } = renderHook(() => useBusy(), { wrapper });
    let first: (() => void) | null = null;
    act(() => {
      first = result.current.claim("flash");
    });
    act(() => first?.());
    act(() => {
      result.current.claim("tool");
    });
    act(() => first?.());
    expect(result.current.job).toBe("tool");
  });
});
