import {
  formatUtcOffset,
  GNSS_INTERVALS,
  MESSENGER_NAME_MAX,
  UTC_OFFSET_MAX,
  UTC_OFFSET_MIN,
  type BoardSettings,
  type BoardSettingsChange,
  type BoardSettingsProblem,
} from "@/entities/RnodeBoard";
import { useTranslation } from "@/shared/config/i18n";
import { Button } from "@/shared/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card.tsx";

import { Check, controlClass, Field } from "./fields.tsx";

/**
 * The UTC offsets in use somewhere, in quarter-hours: every whole hour
 * from UTC-12 to UTC+14 and the half and three-quarter ones.
 */
const UTC_OFFSETS = [
  ...Array.from({ length: 27 }, (_, i) => (i - 12) * 4),
  -38,
  -14,
  14,
  18,
  22,
  23,
  26,
  35,
  38,
  42,
  51,
  55,
].sort((a, b) => a - b);

/** This computer's UTC offset now, in quarter-hours, when the board takes it. */
const computerUtcOffset = (): number | null => {
  const quarterHours = -new Date().getTimezoneOffset() / 15;
  return Number.isInteger(quarterHours) &&
    quarterHours >= UTC_OFFSET_MIN &&
    quarterHours <= UTC_OFFSET_MAX
    ? quarterHours
    : null;
};

/**
 * URNS, Transport, the Messenger name, GNSS and the UTC offset: what only
 * the board's menu set before CMD_FORK_SETTINGS. A setting the board does
 * not report (older firmware, no GNSS, the name while URNS is off) is not
 * offered.
 */
export const ForkSettingsCards = ({
  settings,
  form,
  disabled,
  problems,
  set,
}: {
  settings: BoardSettings;
  form: BoardSettingsChange;
  disabled: boolean;
  problems: BoardSettingsProblem[];
  set: <K extends keyof BoardSettingsChange>(
    key: K,
    value: BoardSettingsChange[K],
  ) => void;
}) => {
  const { t } = useTranslation();
  const problem = (key: BoardSettingsProblem) =>
    problems.includes(key) ? t(`boardSettings.problems.${key}`) : null;
  const intervalLabel = (seconds: number) =>
    seconds === 0
      ? t("boardSettings.gnss.continuous")
      : seconds < 3600
        ? t("boardSettings.display.minutes", { value: seconds / 60 })
        : t("boardSettings.gnss.hours", { value: seconds / 3600 });
  const offsets =
    settings.utcOffset === null || UTC_OFFSETS.includes(settings.utcOffset)
      ? UTC_OFFSETS
      : [...UTC_OFFSETS, settings.utcOffset].sort((a, b) => a - b);
  const computerOffset = computerUtcOffset();
  const older = (
    <p className="text-sm text-muted-foreground">
      {t("boardSettings.needsNewerFirmware")}
    </p>
  );

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t("boardSettings.node.title")}</CardTitle>
          <CardDescription>{t("boardSettings.node.text")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {settings.urns === null ? (
            older
          ) : (
            <>
              <Check
                id="setting-urns"
                label={t("boardSettings.node.urns")}
                hint={t("boardSettings.restartHint")}
                checked={form.urns ?? false}
                disabled={disabled}
                onChange={(value) => set("urns", value)}
              />
              {settings.transport !== null && (
                <Check
                  id="setting-transport"
                  label={t("boardSettings.node.transport")}
                  hint={`${t("boardSettings.node.transportHint")} ${t("boardSettings.restartHint")}`}
                  checked={form.transport ?? false}
                  disabled={disabled}
                  onChange={(value) => set("transport", value)}
                />
              )}
              {settings.messengerName !== null ? (
                <Field
                  id="setting-messenger-name"
                  label={t("boardSettings.node.name")}
                  hint={t("boardSettings.node.nameHint")}
                  error={
                    problem("messengerNameMissing") ??
                    problem("messengerNameLong") ??
                    problem("messengerNameChars")
                  }
                >
                  <input
                    id="setting-messenger-name"
                    className={controlClass}
                    autoComplete="off"
                    maxLength={MESSENGER_NAME_MAX}
                    value={form.messengerName ?? ""}
                    disabled={disabled}
                    aria-invalid={problems.some((key) =>
                      key.startsWith("messengerName"),
                    )}
                    onChange={(event) =>
                      set("messengerName", event.target.value)
                    }
                  />
                </Field>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("boardSettings.node.nameNeedsUrns")}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("boardSettings.gnss.title")}</CardTitle>
          <CardDescription>{t("boardSettings.gnss.text")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {settings.utcOffset === null ? (
            older
          ) : (
            <>
              {settings.gnss !== null && (
                <Check
                  id="setting-gnss"
                  label={t("boardSettings.gnss.enabled")}
                  checked={form.gnss ?? false}
                  disabled={disabled}
                  onChange={(value) => set("gnss", value)}
                />
              )}
              {settings.gnssInterval !== null && (
                <Field
                  id="setting-gnss-interval"
                  label={t("boardSettings.gnss.interval")}
                  hint={t("boardSettings.gnss.intervalHint")}
                  error={problem("gnssInterval")}
                >
                  <select
                    id="setting-gnss-interval"
                    className={controlClass}
                    value={form.gnssInterval ?? 0}
                    disabled={disabled || form.gnss === false}
                    onChange={(event) =>
                      set("gnssInterval", Number(event.target.value))
                    }
                  >
                    {GNSS_INTERVALS.map((seconds) => (
                      <option key={seconds} value={seconds}>
                        {intervalLabel(seconds)}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <Field
                id="setting-utc-offset"
                label={t("boardSettings.gnss.utcOffset")}
                hint={t("boardSettings.gnss.utcOffsetHint")}
                error={problem("utcOffset")}
              >
                <select
                  id="setting-utc-offset"
                  className={controlClass}
                  value={form.utcOffset ?? 0}
                  disabled={disabled}
                  onChange={(event) =>
                    set("utcOffset", Number(event.target.value))
                  }
                >
                  {offsets.map((quarterHours) => (
                    <option key={quarterHours} value={quarterHours}>
                      {formatUtcOffset(quarterHours)}
                    </option>
                  ))}
                </select>
              </Field>
              {computerOffset !== null && computerOffset !== form.utcOffset && (
                <div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={disabled}
                    onClick={() => set("utcOffset", computerOffset)}
                  >
                    {t("boardSettings.gnss.useComputer", {
                      value: formatUtcOffset(computerOffset),
                    })}
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
};
