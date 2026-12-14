import { lazy, Suspense, useEffect, useRef } from "react";
import { useBlocker } from "react-router-dom";

import { useBusy } from "@/shared/lib/busy";

// Loaded once the site works with the board: only then can it be needed.
const LeaveDialog = lazy(() => import("./LeaveDialog.tsx"));

/**
 * While the site works with the board (Connect asking it, a flash or a
 * board tool), asks before leaving: the browser's own prompt for a
 * reload, a closed tab or another site, this dialog for the site's own
 * links and the Back button. Leaving mid-write is the one way to leave a
 * board half-flashed.
 */
export const LeaveGuard = () => {
  const { job } = useBusy();
  const busy = job !== null;
  // Closing the dialog also fires onOpenChange: it must not undo "Leave anyway".
  const leaving = useRef(false);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      busy && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  useEffect(() => {
    if (blocker.state === "unblocked") leaving.current = false;
  }, [blocker.state]);

  // The job ended while the dialog was open: nothing to protect any more.
  useEffect(() => {
    if (!busy && blocker.state === "blocked") blocker.proceed();
  }, [busy, blocker]);

  if (!busy && blocker.state === "unblocked") return null;
  return (
    <Suspense fallback={null}>
      <LeaveDialog
        open={blocker.state === "blocked"}
        onStay={() => {
          if (blocker.state === "blocked" && !leaving.current) blocker.reset();
        }}
        onLeave={() => {
          if (blocker.state !== "blocked") return;
          leaving.current = true;
          blocker.proceed();
        }}
      />
    </Suspense>
  );
};
