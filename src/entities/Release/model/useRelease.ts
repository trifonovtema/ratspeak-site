import { useEffect, useState } from "react";

import { RELEASE_INDEX_URL } from "@/shared/config/env.ts";

import { fetchRelease, ReleaseError } from "./download.ts";
import type { ReleaseManifest } from "./types.ts";

export type ReleaseState =
  | { status: "loading" }
  | { status: "ready"; manifest: ReleaseManifest }
  | { status: "missing" }
  | { status: "error"; message: string };

/** The published release manifest; loaded once per mount. */
export const useRelease = (
  indexUrl: string = RELEASE_INDEX_URL,
): ReleaseState => {
  const [state, setState] = useState<ReleaseState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    fetchRelease(indexUrl).then(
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
  }, [indexUrl]);

  return state;
};
