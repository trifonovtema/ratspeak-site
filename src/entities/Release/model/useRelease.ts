import { useEffect, useState } from "react";

import { RELEASES_BASE_URL } from "@/shared/config/env.ts";

import { fetchManifest, ReleaseError } from "./download.ts";
import type { ReleaseManifest } from "./types.ts";

export type ReleaseState =
  | { status: "loading" }
  | { status: "ready"; manifest: ReleaseManifest }
  | { status: "missing" }
  | { status: "error"; message: string };

/** The published release manifest; loaded once per mount. */
export const useRelease = (
  baseUrl: string = RELEASES_BASE_URL,
): ReleaseState => {
  const [state, setState] = useState<ReleaseState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    fetchManifest(baseUrl).then(
      (manifest) => {
        if (active) setState({ status: "ready", manifest });
      },
      (error: unknown) => {
        if (!active) return;
        if (error instanceof ReleaseError && error.kind === "not-found") {
          setState({ status: "missing" });
        } else {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : String(error),
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [baseUrl]);

  return state;
};
