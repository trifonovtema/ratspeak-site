import { useEffect, useRef, useState, type ComponentType } from "react";

import { useTranslation } from "@/shared/config/i18n";
import { useBusy } from "@/shared/lib/busy";
import { useBlocker } from "@/shared/lib/router";

import type { LeaveQuestionProps } from "./LeaveDialog.tsx";

/**
 * The question without the dialog's chunk: the browser's own confirm(),
 * with the same words. Used until the chunk has loaded, and for good if it
 * cannot (a deploy replaced the site's files, the connection dropped): the
 * user is still asked, and the page never goes blank.
 */
const ConfirmLeave = ({ open, onStay, onLeave }: LeaveQuestionProps) => {
  const { t } = useTranslation();
  const asked = useRef(false);
  useEffect(() => {
    if (!open) {
      asked.current = false;
      return;
    }
    if (asked.current) return;
    asked.current = true;
    if (window.confirm(`${t("app.leave.title")}\n\n${t("app.leave.text")}`))
      onLeave();
    else onStay();
  }, [open, t, onLeave, onStay]);
  return null;
};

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
  // The dialog is a chunk of its own, loaded once the site works with the
  // board; a failed load is tried again at the next chance.
  const [Dialog, setDialog] =
    useState<ComponentType<LeaveQuestionProps> | null>(null);

  const blocker = useBlocker(
    ({ currentPath, nextPath }) => busy && currentPath !== nextPath,
  );

  useEffect(() => {
    if (Dialog || (!busy && blocker.state === "unblocked")) return;
    let live = true;
    import("./LeaveDialog.tsx").then(
      (module) => {
        if (live) setDialog(() => module.default);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [Dialog, busy, blocker.state]);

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
  const Question = Dialog ?? ConfirmLeave;
  return (
    <Question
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
  );
};
