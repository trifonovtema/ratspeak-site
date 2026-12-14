import { useState } from "react";

import type { FirmwareRelease } from "@/entities/Release";
import { useBoardConnection, type BoardProbe } from "@/entities/RnodeBoard";
import { useTranslation } from "@/shared/config/i18n";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog.tsx";
import { Button } from "@/shared/ui/button.tsx";

import type { FlashMode } from "../model/plan.ts";
import { recommendMode } from "../model/recommend.ts";
import { useFlashFirmware } from "../model/useFlashFirmware.ts";
import { FlashModeChoice } from "./FlashModeChoice.tsx";
import { FlashProgress } from "./FlashProgress.tsx";
import { FlashResult } from "./FlashResult.tsx";

/**
 * Step 2: the mode (preselected from what the connected board said), the
 * flash button and everything that happens after it.
 */
export const FlashPanel = ({ firmware }: { firmware: FirmwareRelease }) => {
  const { t } = useTranslation();
  const { state: board } = useBoardConnection();
  const probe: BoardProbe | null =
    board.status === "connected" ? board.probe : null;
  const boardId =
    board.status === "connected" ||
    board.status === "inUse" ||
    board.status === "connecting"
      ? board.boardId
      : null;
  const recommendation = probe
    ? recommendMode(probe, {
        appHash: firmware.appHash,
        forkVersion: firmware.forkVersion,
      })
    : null;
  // A choice (the user's, or the mode a flash ran with) holds for the board
  // it was made for, through the flash's restarts and reconnects; Connect
  // or "Check again" brings the recommendation back.
  const [choice, setChoice] = useState<{
    boardId: number | null;
    mode: FlashMode;
  } | null>(null);
  const [confirming, setConfirming] = useState<"otherBoard" | "fresh" | null>(
    null,
  );
  const {
    state,
    busy,
    blocked,
    connected,
    start,
    pickPortAgain,
    stopWaitingForPort,
  } = useFlashFirmware(firmware);
  const finished = state.status === "done" || state.status === "failed";
  const chosen = choice?.boardId === boardId ? choice.mode : null;
  const mode: FlashMode | null =
    busy && state.plan
      ? state.plan.mode
      : (chosen ?? (recommendation ? recommendation.mode : "update"));
  const setMode = (next: FlashMode) => setChoice({ boardId, mode: next });
  const otherBoard = recommendation?.reason === "otherBoard";

  const run = (next: FlashMode) => {
    setChoice({ boardId, mode: next });
    void start(next);
  };
  const onStart = () => {
    if (!mode) return;
    if (otherBoard) setConfirming("otherBoard");
    else if (mode === "fresh") setConfirming("fresh");
    else run("update");
  };

  return (
    <section
      aria-labelledby="flash-step2-title"
      className="flex flex-col gap-6"
    >
      <h2 id="flash-step2-title" className="text-xl font-semibold">
        {t("flash.step2")}
      </h2>
      {recommendation && !busy && (
        <Alert
          variant={recommendation.mode ? "default" : "destructive"}
          data-testid="flash-recommendation"
          data-mode={recommendation.mode ?? "none"}
          data-reason={recommendation.reason}
        >
          <AlertTitle>
            {recommendation.mode
              ? t("flash.recommend.title", {
                  mode: t(`flash.mode.${recommendation.mode}.title`),
                })
              : t("flash.recommend.otherBoardTitle")}
          </AlertTitle>
          <AlertDescription>
            <p>
              {t(`flash.recommend.${recommendation.reason}`, {
                board: recommendation.versions?.board ?? "",
                release: recommendation.versions?.release ?? "",
              })}
            </p>
          </AlertDescription>
        </Alert>
      )}
      <FlashModeChoice
        value={mode}
        onChange={setMode}
        disabled={busy || blocked}
        recommended={recommendation?.mode ?? null}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="lg"
          onClick={onStart}
          disabled={busy || blocked || !connected || !mode}
        >
          {finished ? t("flash.startAgain") : t("flash.start")}
        </Button>
        {busy && (
          <p className="text-sm text-muted-foreground">{t("flash.keepOpen")}</p>
        )}
        {!connected && !busy && !blocked && (
          <p
            className="text-sm text-muted-foreground"
            data-testid="flash-connect-first"
          >
            {t("flash.connectFirst")}
          </p>
        )}
        {blocked && (
          <p
            className="text-sm text-muted-foreground"
            data-testid="flash-board-busy"
          >
            {t("common.boardBusy")}
          </p>
        )}
      </div>

      {state.status === "waitingForPort" && (
        <Alert variant="warning" data-testid="flash-port-again">
          <AlertTitle>{t("flash.portAgain.title")}</AlertTitle>
          <AlertDescription>
            <p>{t("flash.portAgain.text")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button onClick={() => void pickPortAgain()}>
                {t("flash.portAgain.pick")}
              </Button>
              <Button variant="outline" onClick={stopWaitingForPort}>
                {t("flash.portAgain.cancel")}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <div aria-live="polite" className="flex flex-col gap-6">
        <FlashProgress state={state} />
        <FlashResult state={state} />
      </div>

      <AlertDialog
        open={confirming === "otherBoard"}
        onOpenChange={(open) => !open && setConfirming(null)}
      >
        <AlertDialogContent data-testid="confirm-other-board">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("flash.confirmOtherBoard.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("flash.confirmOtherBoard.text")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t("flash.confirmOtherBoard.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                // A fresh install still asks its own question next.
                event.preventDefault();
                if (mode === "fresh") {
                  setConfirming("fresh");
                } else {
                  setConfirming(null);
                  run("update");
                }
              }}
            >
              {t("flash.confirmOtherBoard.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={confirming === "fresh"}
        onOpenChange={(open) => !open && setConfirming(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("flash.confirmFresh.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("flash.confirmFresh.text")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t("flash.confirmFresh.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => run("fresh")}>
              {t("flash.confirmFresh.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};
