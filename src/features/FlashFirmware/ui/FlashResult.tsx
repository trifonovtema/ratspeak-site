import { CircleCheckIcon, CircleXIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert.tsx";

import type { FlashState } from "../model/flashState.ts";

export const FlashResult = ({ state }: { state: FlashState }) => {
  const { t } = useTranslation();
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
    const { code, chip, detail } = state.failure;
    return (
      <Alert variant="destructive" data-testid="flash-failed" data-code={code}>
        <CircleXIcon aria-hidden />
        <AlertTitle>{t("flash.failed.title")}</AlertTitle>
        <AlertDescription>
          <p>{t(`flash.errors.${code}`, { chip: chip ?? "" })}</p>
          <p>{t("flash.failed.boardSafe")}</p>
          <details className="mt-1 w-full">
            <summary className="cursor-pointer">
              {t("flash.failed.details")}
            </summary>
            <pre className="mt-2 max-h-60 overflow-auto rounded bg-muted p-2 text-xs whitespace-pre-wrap text-foreground">
              {[...state.log.slice(-40), detail].join("\n")}
            </pre>
          </details>
        </AlertDescription>
      </Alert>
    );
  }
  return null;
};
