import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { FirmwareRelease } from "@/entities/Release";
import { useBoardConnection, type BoardProbe } from "@/entities/RnodeBoard";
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
  const connection = useBoardConnection();
  const probe: BoardProbe | null =
    connection.state.status === "connected" ? connection.state.probe : null;
  const recommendation = probe ? recommendMode(probe, firmware.appHash) : null;
  // The user's own choice holds for the board as it was when they chose;
  // a new answer from the board brings the recommendation back.
  const [choice, setChoice] = useState<{
    probe: BoardProbe | null;
    mode: FlashMode;
  } | null>(null);
  const mode: FlashMode =
    choice && choice.probe === probe
      ? choice.mode
      : (recommendation?.mode ?? "update");
  const setMode = (next: FlashMode) => setChoice({ probe, mode: next });
  const [confirmingFresh, setConfirmingFresh] = useState(false);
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

  const onStart = () => {
    if (mode === "fresh") setConfirmingFresh(true);
    else void start("update");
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
          data-testid="flash-recommendation"
          data-mode={recommendation.mode}
          data-reason={recommendation.reason}
        >
          <AlertTitle>
            {t("flash.recommend.title", {
              mode: t(`flash.mode.${recommendation.mode}.title`),
            })}
          </AlertTitle>
          <AlertDescription>
            <p>{t(`flash.recommend.${recommendation.reason}`)}</p>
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
          disabled={busy || blocked || !connected}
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

      <AlertDialog open={confirmingFresh} onOpenChange={setConfirmingFresh}>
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
            <AlertDialogAction onClick={() => void start("fresh")}>
              {t("flash.confirmFresh.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};
