import { CircleCheckIcon, CircleXIcon, ScrollTextIcon } from "lucide-react";

import { useTranslation } from "@/shared/config/i18n";
import { BOARD_LOG_ID, useBoardLog } from "@/shared/lib/boardLog";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert.tsx";
import { Button } from "@/shared/ui/button.tsx";

import type { FlashState } from "../model/flashState.ts";

export const FlashResult = ({ state }: { state: FlashState }) => {
  const { t } = useTranslation();
  const log = useBoardLog();
  /** The failure opened the log already; this brings it into view (and opens it again if folded). */
  const showLog = () => {
    log.show();
    requestAnimationFrame(() => {
      const panel = document.getElementById(BOARD_LOG_ID);
      panel?.scrollIntoView({ behavior: "smooth", block: "start" });
      panel?.focus({ preventScroll: true });
    });
  };
  if (state.status === "done" && state.outcome) {
    return (
      <Alert variant="success" data-testid="flash-done">
        <CircleCheckIcon aria-hidden />
        <AlertTitle>{t("flash.done.title")}</AlertTitle>
        <AlertDescription>
          {state.outcome.deviceInfo === "written" && (
            <p>{t("flash.done.deviceInfoWritten")}</p>
          )}
          <p>{t("flash.done.next")}</p>
          {state.plan?.steps.includes("radio") && (
            <p>{t("flash.done.radioSaved")}</p>
          )}
          {state.plan?.mode === "fresh" && <p>{t("flash.done.freshNext")}</p>}
        </AlertDescription>
      </Alert>
    );
  }
  if (state.status === "failed" && state.failure) {
    // The technical detail is in the log, once; the code stays here even
    // if the log is cleared.
    const { code, chip } = state.failure;
    return (
      <Alert variant="destructive" data-testid="flash-failed" data-code={code}>
        <CircleXIcon aria-hidden />
        <AlertTitle>{t("flash.failed.title")}</AlertTitle>
        <AlertDescription>
          <p>{t(`flash.errors.${code}`, { chip: chip ?? "" })}</p>
          <p>{t("flash.failed.boardSafe")}</p>
          <p className="font-mono text-xs" data-testid="flash-failed-code">
            {t("flash.failed.code", { code })}
          </p>
          <p>{t("flash.failed.log")}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-1 text-foreground"
            onClick={showLog}
            aria-controls={BOARD_LOG_ID}
          >
            <ScrollTextIcon aria-hidden />
            {t("flash.failed.showLog")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  return null;
};
