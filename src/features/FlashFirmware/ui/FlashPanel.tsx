import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { FirmwareRelease } from "@/entities/Release";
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
import { useFlashFirmware } from "../model/useFlashFirmware.ts";
import { FlashModeChoice } from "./FlashModeChoice.tsx";
import { FlashProgress } from "./FlashProgress.tsx";
import { FlashResult } from "./FlashResult.tsx";

/** Mode choice, the start button and everything that happens after it. */
export const FlashPanel = ({ firmware }: { firmware: FirmwareRelease }) => {
  const { t } = useTranslation();
  const [mode, setMode] = useState<FlashMode>("update");
  const [confirmingFresh, setConfirmingFresh] = useState(false);
  const { state, busy, blocked, start, pickPortAgain, stopWaitingForPort } =
    useFlashFirmware(firmware);
  const finished = state.status === "done" || state.status === "failed";

  const onStart = () => {
    if (mode === "fresh") setConfirmingFresh(true);
    else void start("update");
  };

  return (
    <div className="flex flex-col gap-6">
      <FlashModeChoice
        value={mode}
        onChange={setMode}
        disabled={busy || blocked}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={onStart} disabled={busy || blocked}>
          {finished ? t("flash.startAgain") : t("flash.start")}
        </Button>
        {busy && (
          <p className="text-sm text-muted-foreground">{t("flash.keepOpen")}</p>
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
    </div>
  );
};
