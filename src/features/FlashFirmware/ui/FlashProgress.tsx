import { CheckIcon, CircleIcon, LoaderCircleIcon } from "lucide-react";

import { useTranslation } from "@/shared/config/i18n";
import { formatOffset } from "@/shared/lib/format.ts";
import { cn } from "@/shared/lib/utils.ts";
import { Progress } from "@/shared/ui/progress.tsx";

import type { FlashState, StepStatus } from "../model/flashState.ts";

const StepIcon = ({ status }: { status: StepStatus }) => {
  if (status === "done")
    return <CheckIcon aria-hidden className="size-4 text-success" />;
  if (status === "active")
    return (
      <LoaderCircleIcon
        aria-hidden
        className="size-4 animate-spin text-brand"
      />
    );
  return <CircleIcon aria-hidden className="size-3 text-muted-foreground" />;
};

export const FlashProgress = ({ state }: { state: FlashState }) => {
  const { t } = useTranslation();
  if (!state.plan) return null;
  const writing =
    state.steps.write === "active" || state.steps.write === "done";
  return (
    <section
      aria-labelledby="flash-progress-title"
      className="flex flex-col gap-4"
    >
      <h2 id="flash-progress-title" className="text-lg font-semibold">
        {t("flash.steps.title")}
      </h2>
      <ol className="flex flex-col gap-2" data-testid="flash-steps">
        {state.plan.steps.map((step) => {
          const status = state.steps[step] ?? "pending";
          return (
            <li
              key={step}
              data-step={step}
              data-status={status}
              aria-current={status === "active" ? "step" : undefined}
              className={cn(
                "flex items-center gap-3 text-sm",
                status === "pending" && "text-muted-foreground",
                status === "active" && "font-medium",
              )}
            >
              <span className="flex size-5 items-center justify-center">
                <StepIcon status={status} />
              </span>
              <span>{t(`flash.steps.${step}`)}</span>
              <span className="sr-only">
                ({t(`flash.steps.status.${status}`)})
              </span>
            </li>
          );
        })}
      </ol>
      {writing && (
        <ul className="flex flex-col gap-3">
          {state.images.map((image) => {
            const percent = image.total
              ? Math.min(100, Math.round((image.written / image.total) * 100))
              : 0;
            const offset = formatOffset(
              state.plan?.images.find((file) => file.role === image.role)
                ?.offset ?? 0,
            );
            // The percent changes many times a second: shown, not spoken
            // (the progress bar carries the value for screen readers).
            return (
              <li key={image.role} className="flex flex-col gap-1">
                <span aria-hidden className="text-xs text-muted-foreground">
                  {t("flash.imageProgress", {
                    name: image.name,
                    offset,
                    percent,
                  })}
                </span>
                <Progress
                  value={percent}
                  aria-label={t("flash.imageLabel", {
                    name: image.name,
                    offset,
                  })}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
