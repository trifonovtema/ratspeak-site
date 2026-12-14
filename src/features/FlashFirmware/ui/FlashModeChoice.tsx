import { TriangleAlertIcon } from "lucide-react";

import { useTranslation } from "@/shared/config/i18n";
import { Badge } from "@/shared/ui/badge.tsx";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/radio-group.tsx";

import type { FlashMode } from "../model/plan.ts";

export const FlashModeChoice = ({
  value,
  onChange,
  disabled,
  recommended,
}: {
  /** null: nothing chosen yet (nothing is preselected for another board). */
  value: FlashMode | null;
  onChange: (mode: FlashMode) => void;
  disabled?: boolean;
  /** The mode recommended for the connected board, marked with a badge. */
  recommended: FlashMode | null;
}) => {
  const { t } = useTranslation();
  const badge = (mode: FlashMode) =>
    recommended === mode && (
      <Badge variant="secondary">{t("flash.mode.recommended")}</Badge>
    );
  return (
    <fieldset className="flex flex-col gap-3" disabled={disabled}>
      <legend className="mb-3 text-lg font-semibold">
        {t("flash.mode.title")}
      </legend>
      <RadioGroup
        aria-label={t("flash.mode.legend")}
        value={value ?? ""}
        onValueChange={(mode) => onChange(mode as FlashMode)}
        disabled={disabled}
        className="gap-3 md:grid-cols-2"
      >
        <label
          htmlFor="flash-mode-update"
          className="flex cursor-pointer gap-3 rounded-lg border p-4 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
        >
          <RadioGroupItem
            id="flash-mode-update"
            value="update"
            className="mt-1"
          />
          <span className="flex flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2 font-medium">
              {t("flash.mode.update.title")}
              {badge("update")}
            </span>
            <span className="text-sm text-muted-foreground">
              {t("flash.mode.update.text")}
            </span>
          </span>
        </label>
        <label
          htmlFor="flash-mode-fresh"
          className="flex cursor-pointer gap-3 rounded-lg border p-4 has-[[data-state=checked]]:border-destructive has-[[data-state=checked]]:bg-accent"
        >
          <RadioGroupItem
            id="flash-mode-fresh"
            value="fresh"
            className="mt-1"
          />
          <span className="flex flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2 font-medium">
              {t("flash.mode.fresh.title")}
              {badge("fresh")}
            </span>
            <span className="text-sm text-muted-foreground">
              {t("flash.mode.fresh.text")}
            </span>
            <span className="mt-1 flex gap-2 text-sm text-destructive">
              <TriangleAlertIcon
                aria-hidden
                className="mt-0.5 size-4 shrink-0"
              />
              {t("flash.mode.fresh.warning")}
            </span>
          </span>
        </label>
      </RadioGroup>
    </fieldset>
  );
};
