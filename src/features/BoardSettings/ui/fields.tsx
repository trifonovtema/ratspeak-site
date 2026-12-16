import { cloneElement, type ReactElement, type ReactNode } from "react";

import { useTranslation, type TranslationKey } from "@/shared/config/i18n";

/*
 * Plain form controls for the board settings, styled like the site's
 * buttons and cards (no extra UI library for a handful of fields).
 */

export const controlClass =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive";

/** A setting with a longer explanation under boardSettings.more. */
export type MoreTopic = TranslationKey extends infer Key
  ? Key extends `boardSettings.more.${infer Topic}`
    ? Topic
    : never
  : never;

/**
 * "More": the setting explained in full, with examples and advice, folded
 * away so the short hint stays the first thing read. Paragraphs are split
 * on blank lines; a single newline is a line break.
 */
export const More = ({
  topic,
  label,
}: {
  topic: MoreTopic;
  /** The setting's name: screen readers tell the many "More"s apart by it. */
  label: string;
}) => {
  const { t } = useTranslation();
  return (
    <details className="text-xs text-muted-foreground" data-more={topic}>
      <summary className="w-fit cursor-pointer text-brand select-none hover:underline">
        {t("boardSettings.moreLabel")}
        <span className="sr-only">: {label}</span>
      </summary>
      <div className="mt-1.5 flex flex-col gap-1.5 whitespace-pre-line">
        {t(`boardSettings.more.${topic}`)
          .split("\n\n")
          .map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
      </div>
    </details>
  );
};

/** A labelled control; its hint and error are tied to it (aria-describedby). */
export const Field = ({
  id,
  label,
  hint,
  error,
  more,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string | null;
  more?: MoreTopic;
  /** The control, with `id` as its id. */
  children: ReactElement<{ "aria-describedby"?: string }>;
}) => {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {cloneElement(children, {
        "aria-describedby": describedBy || undefined,
      })}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
      {more && <More topic={more} label={label} />}
    </div>
  );
};

export const Check = ({
  id,
  label,
  hint,
  more,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  more?: MoreTopic;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) => (
  <div className="flex items-start gap-3">
    <input
      id={id}
      type="checkbox"
      className="mt-0.5 size-4 shrink-0 accent-brand disabled:cursor-not-allowed disabled:opacity-50"
      checked={checked}
      disabled={disabled}
      aria-describedby={hint ? `${id}-hint` : undefined}
      onChange={(event) => onChange(event.target.checked)}
    />
    <div className="flex flex-col gap-0.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {more && <More topic={more} label={label} />}
    </div>
  </div>
);

/**
 * A number input that keeps an empty or half-typed field as NaN (a
 * problem the form shows) instead of turning it into 0. `scale` shows
 * hundredths as decimals: the value stays in hundredths, rounded to `step`.
 */
export const NumberInput = ({
  id,
  value,
  min,
  max,
  step = 1,
  scale = 1,
  disabled,
  invalid,
  onChange,
}: {
  id: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  scale?: number;
  disabled?: boolean;
  invalid?: boolean;
  onChange: (value: number) => void;
}) => (
  <input
    id={id}
    type="number"
    inputMode={scale === 1 ? "numeric" : "decimal"}
    className={controlClass}
    min={min / scale}
    max={max / scale}
    step={step / scale}
    value={Number.isNaN(value) ? "" : value / scale}
    disabled={disabled}
    aria-invalid={invalid}
    onChange={(event) =>
      onChange(
        event.target.value === ""
          ? Number.NaN
          : Math.round((Number(event.target.value) * scale) / step) * step,
      )
    }
  />
);
