import { PlugIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { BoardCard, useBoardConnection } from "@/entities/RnodeBoard";
import { useBusy } from "@/shared/lib/busy";
import { Alert, AlertDescription } from "@/shared/ui/alert.tsx";
import { Button } from "@/shared/ui/button.tsx";

/**
 * Step 1: pick the board's port and see what the board says about itself
 * (nothing is written, the board does not restart). The flash and the
 * board tools then use this board without asking for the port again.
 */
export const ConnectStep = ({
  releaseAppHash,
}: {
  releaseAppHash: string | null;
}) => {
  const { t } = useTranslation();
  const { state, connect, recheck, disconnect } = useBoardConnection();
  const { job } = useBusy();
  const otherJob = job !== null;
  const probe =
    state.status === "connected" || state.status === "inUse"
      ? state.probe
      : null;

  return (
    <section
      aria-labelledby="connect-title"
      className="flex flex-col gap-4"
      data-testid="connect-step"
      data-status={state.status}
    >
      <div className="flex flex-col gap-1">
        <h2 id="connect-title" className="text-xl font-semibold">
          {t("connect.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("connect.lead")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {state.status === "connected" ? (
          <>
            <Button
              variant="outline"
              onClick={() => void recheck()}
              disabled={otherJob}
            >
              {t("connect.recheck")}
            </Button>
            <Button
              variant="outline"
              onClick={() => void disconnect()}
              disabled={otherJob}
            >
              {t("connect.disconnect")}
            </Button>
          </>
        ) : (
          <Button
            size="lg"
            onClick={() => void connect()}
            disabled={otherJob || state.status === "inUse"}
          >
            <PlugIcon aria-hidden />
            {state.status === "connecting"
              ? t("connect.busy")
              : t("connect.action")}
          </Button>
        )}
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {state.status === "connecting" && t("connect.asking")}
          {state.status === "inUse" && t("connect.inUse")}
          {state.status === "idle" &&
            state.note === "unplugged" &&
            t("connect.unplugged")}
          {state.status === "idle" &&
            state.note === "notBack" &&
            t("connect.notBack")}
        </p>
      </div>

      {state.status === "failed" && (
        <Alert variant="destructive" data-testid="connect-failed">
          <AlertDescription>
            <p>
              {state.code === "portPicker"
                ? t("flash.errors.portPicker")
                : state.code === "portBusy"
                  ? t("flash.errors.portBusy")
                  : t("connect.probeFailed")}
            </p>
            <p className="font-mono text-xs">{state.detail}</p>
          </AlertDescription>
        </Alert>
      )}

      {probe && <BoardCard probe={probe} releaseAppHash={releaseAppHash} />}
    </section>
  );
};
