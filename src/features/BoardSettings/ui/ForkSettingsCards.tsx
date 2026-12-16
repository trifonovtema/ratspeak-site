import type { ReactNode } from "react";

import {
  ANNOUNCE_INTERVALS,
  FORK_ACTION_UNSUPPORTED,
  formatUtcOffset,
  GNSS_INTERVALS,
  MESSAGE_RETRIES_MAX,
  MESSAGE_RETRY_DELAY_MAX,
  MESSAGE_RETRY_DELAY_MIN,
  MESSENGER_NAME_MAX,
  REQUIRED_STAMP_COST_MAX,
  STAMP_FIELDS,
  STAMP_STEP,
  STAMP_VALUE_MAX,
  SYNC_INTERVALS,
  SYNC_LIMIT_MAX,
  UTC_OFFSET_MAX,
  UTC_OFFSET_MIN,
  type BoardSettings,
  type BoardSettingsChange,
  type BoardSettingsProblem,
  type ForkAction,
} from "@/entities/RnodeBoard";
import { useTranslation } from "@/shared/config/i18n";
import { Alert, AlertDescription } from "@/shared/ui/alert.tsx";
import { Button } from "@/shared/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card.tsx";

import type {
  SettingsAction,
  SettingsState,
} from "../model/useBoardSettings.ts";
import { Check, controlClass, Field, More, NumberInput } from "./fields.tsx";

/*
 * The settings only the board's menu set before CMD_FORK_SETTINGS. A
 * setting the board does not report (older firmware, a board without the
 * feature, a URNS file while URNS is off) is not offered.
 */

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

export interface ForkCardProps {
  settings: BoardSettings;
  form: BoardSettingsChange;
  disabled: boolean;
  problems: BoardSettingsProblem[];
  set: <K extends keyof BoardSettingsChange>(
    key: K,
    value: BoardSettingsChange[K],
  ) => void;
}

type BooleanField = {
  [K in keyof BoardSettings]: BoardSettings[K] extends boolean | null
    ? null extends BoardSettings[K]
      ? K
      : never
    : never;
}[keyof BoardSettings];

const useProblem = (problems: BoardSettingsProblem[]) => {
  const { t } = useTranslation();
  return (key: BoardSettingsProblem) =>
    problems.includes(key) ? t(`boardSettings.problems.${key}`) : null;
};

const Older = () => {
  const { t } = useTranslation();
  return <Muted>{t("boardSettings.needsNewerFirmware")}</Muted>;
};

const Muted = ({ children }: { children: ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);

/** A switch for a boolean menu-only setting, when the board reports it. */
export const ForkCheck = ({
  field,
  id,
  label,
  hint,
  props,
  disabled,
}: {
  field: Exclude<BooleanField, "pinProtection">;
  id: string;
  label: string;
  hint?: string;
  props: ForkCardProps;
  disabled?: boolean;
}) =>
  props.settings[field] === null ? null : (
    <Check
      id={id}
      label={label}
      hint={hint}
      more={field}
      checked={props.form[field] ?? false}
      disabled={props.disabled || disabled}
      onChange={(value) => props.set(field, value)}
    />
  );

/** URNS and its boot-time options: what the menu's URNS page sets. */
export const NodeCard = (props: ForkCardProps) => {
  const { t } = useTranslation();
  const problem = useProblem(props.problems);
  const { settings, form } = props;
  const restart = t("boardSettings.restartHint");
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("boardSettings.node.title")}</CardTitle>
        <CardDescription>{t("boardSettings.node.text")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {settings.urns === null ? (
          <Older />
        ) : (
          <>
            <ForkCheck
              field="urns"
              id="setting-urns"
              label={t("boardSettings.node.urns")}
              hint={restart}
              props={props}
            />
            <ForkCheck
              field="transport"
              id="setting-transport"
              label={t("boardSettings.node.transport")}
              hint={`${t("boardSettings.node.transportHint")} ${restart}`}
              props={props}
            />
            <ForkCheck
              field="probeDestination"
              id="setting-probe-destination"
              label={t("boardSettings.node.probe")}
              hint={`${t("boardSettings.node.probeHint")} ${restart}`}
              props={props}
              disabled={form.transport === false}
            />
            {problem("probeNeedsTransport") && (
              <p className="text-xs text-destructive" role="alert">
                {problem("probeNeedsTransport")}
              </p>
            )}
            <ForkCheck
              field="linkMtuDiscovery"
              id="setting-link-mtu"
              label={t("boardSettings.node.linkMtu")}
              hint={`${t("boardSettings.node.linkMtuHint")} ${restart}`}
              props={props}
            />
            <ForkCheck
              field="remoteManagement"
              id="setting-remote-management"
              label={t("boardSettings.node.remoteManagement")}
              hint={`${t("boardSettings.node.remoteManagementHint")} ${restart}`}
              props={props}
            />
            {settings.discoverable !== null ? (
              <ForkCheck
                field="discoverable"
                id="setting-discoverable"
                label={t("boardSettings.node.discoverable")}
                hint={t("boardSettings.node.discoverableHint")}
                props={props}
              />
            ) : (
              settings.urns && (
                <Muted>{t("boardSettings.node.needsUrns")}</Muted>
              )
            )}
            {settings.pinProtection !== null && (
              <div className="flex flex-col gap-0.5">
                <p
                  className="text-sm text-muted-foreground"
                  data-testid="pin-protection"
                >
                  {t(
                    settings.pinProtection
                      ? "boardSettings.node.pinOn"
                      : "boardSettings.node.pinOff",
                  )}{" "}
                  {t("boardSettings.node.pinOnBoard")}
                </p>
                <More
                  topic="pinProtection"
                  label={t("boardSettings.names.pinProtection")}
                />
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};

const STAMP_IDS: Record<(typeof STAMP_FIELDS)[number], string> = {
  stampDestinationValue: "setting-stamp-dest-value",
  stampDestinationCost: "setting-stamp-dest-cost",
  stampPathRequestValue: "setting-stamp-pr-value",
  stampPathRequestCost: "setting-stamp-pr-cost",
  stampLinkRequestCost: "setting-stamp-lr-cost",
};

/** The network's proof-of-work stamps (RNS [stamps]): applied at once. */
export const StampsCard = (props: ForkCardProps) => {
  const { t } = useTranslation();
  const problem = useProblem(props.problems);
  const { settings, form, set, disabled, problems } = props;
  if (settings.stampEnforce === null) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("boardSettings.stamps.title")}</CardTitle>
        <CardDescription>{t("boardSettings.stamps.text")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ForkCheck
          field="stampEnforce"
          id="setting-stamp-enforce"
          label={t("boardSettings.stamps.enforce")}
          hint={t("boardSettings.stamps.enforceHint")}
          props={props}
        />
        <ForkCheck
          field="stampDestinations"
          id="setting-stamp-destinations"
          label={t("boardSettings.stamps.destinations")}
          hint={t("boardSettings.stamps.destinationsHint")}
          props={props}
        />
        <ForkCheck
          field="stampPathRequests"
          id="setting-stamp-path-requests"
          label={t("boardSettings.stamps.pathRequests")}
          hint={t("boardSettings.stamps.pathRequestsHint")}
          props={props}
        />
        <ForkCheck
          field="stampAutoMine"
          id="setting-stamp-auto-mine"
          label={t("boardSettings.stamps.autoMine")}
          hint={t("boardSettings.stamps.autoMineHint")}
          props={props}
        />
        <Muted>{t("boardSettings.stamps.costsHint")}</Muted>
        <div className="flex flex-col gap-4">
          {STAMP_FIELDS.map((field) =>
            settings[field] === null ? null : (
              <Field
                key={field}
                id={STAMP_IDS[field]}
                label={t(`boardSettings.stamps.${field}`)}
                error={problem(field)}
                more={field}
              >
                <NumberInput
                  id={STAMP_IDS[field]}
                  value={form[field] ?? 0}
                  min={0}
                  max={STAMP_VALUE_MAX}
                  step={STAMP_STEP}
                  scale={100}
                  disabled={disabled}
                  invalid={problems.includes(field)}
                  onChange={(value) => set(field, value)}
                />
              </Field>
            ),
          )}
        </div>
      </CardContent>
    </Card>
  );
};

/** "Off", "every 15 min", "every 2 h", "every day". */
const useEvery = () => {
  const { t } = useTranslation();
  return (seconds: number) =>
    seconds === 0
      ? t("boardSettings.messenger.off")
      : seconds < 3600
        ? t("boardSettings.messenger.everyMinutes", { value: seconds / 60 })
        : seconds < 86400
          ? t("boardSettings.messenger.everyHours", { value: seconds / 3600 })
          : t("boardSettings.messenger.everyDay");
};

/** The board's own Messenger: its name, delivery and the preset messages. */
export const MessengerCard = (props: ForkCardProps) => {
  const { t } = useTranslation();
  const problem = useProblem(props.problems);
  const every = useEvery();
  const { settings, form, set, disabled, problems } = props;
  if (settings.messageRetries === null) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("boardSettings.messenger.title")}</CardTitle>
        <CardDescription>{t("boardSettings.messenger.text")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {settings.messengerName !== null ? (
          <Field
            id="setting-messenger-name"
            more="messengerName"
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
              onChange={(event) => set("messengerName", event.target.value)}
            />
          </Field>
        ) : (
          <Muted>{t("boardSettings.node.nameNeedsUrns")}</Muted>
        )}
        <ForkCheck
          field="announceAtStart"
          id="setting-announce-at-start"
          label={t("boardSettings.messenger.announceAtStart")}
          props={props}
        />
        <Field
          id="setting-announce-interval"
          more="announceInterval"
          label={t("boardSettings.messenger.announceInterval")}
          hint={t("boardSettings.messenger.announceIntervalHint")}
          error={problem("announceInterval")}
        >
          <select
            id="setting-announce-interval"
            className={controlClass}
            value={form.announceInterval ?? 0}
            disabled={disabled}
            onChange={(event) =>
              set("announceInterval", Number(event.target.value))
            }
          >
            {ANNOUNCE_INTERVALS.map((seconds) => (
              <option key={seconds} value={seconds}>
                {every(seconds)}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field
            id="setting-message-retries"
            more="messageRetries"
            label={t("boardSettings.messenger.retries")}
            error={problem("messageRetries")}
          >
            <select
              id="setting-message-retries"
              className={controlClass}
              value={form.messageRetries ?? 0}
              disabled={disabled}
              onChange={(event) =>
                set("messageRetries", Number(event.target.value))
              }
            >
              {Array.from({ length: MESSAGE_RETRIES_MAX + 1 }, (_, i) => (
                <option key={i} value={i}>
                  {i === 0 ? t("boardSettings.messenger.noRetries") : i}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id="setting-message-retry-delay"
            more="messageRetryDelay"
            label={t("boardSettings.messenger.retryDelay")}
            error={problem("messageRetryDelay")}
          >
            <NumberInput
              id="setting-message-retry-delay"
              value={form.messageRetryDelay ?? MESSAGE_RETRY_DELAY_MIN}
              min={MESSAGE_RETRY_DELAY_MIN}
              max={MESSAGE_RETRY_DELAY_MAX}
              disabled={disabled || form.messageRetries === 0}
              invalid={problems.includes("messageRetryDelay")}
              onChange={(value) => set("messageRetryDelay", value)}
            />
          </Field>
        </div>
        <ForkCheck
          field="propagateOnFail"
          id="setting-propagate-on-fail"
          label={t("boardSettings.messenger.propagateOnFail")}
          hint={t("boardSettings.messenger.propagateOnFailHint")}
          props={props}
        />
        <Field
          id="setting-sync-interval"
          more="syncInterval"
          label={t("boardSettings.messenger.syncInterval")}
          error={problem("syncInterval")}
        >
          <select
            id="setting-sync-interval"
            className={controlClass}
            value={form.syncInterval ?? 0}
            disabled={disabled}
            onChange={(event) =>
              set("syncInterval", Number(event.target.value))
            }
          >
            {SYNC_INTERVALS.map((seconds) => (
              <option key={seconds} value={seconds}>
                {every(seconds)}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="setting-sync-limit"
          more="syncLimit"
          label={t("boardSettings.messenger.syncLimit")}
          hint={t("boardSettings.messenger.syncLimitHint")}
          error={problem("syncLimit")}
        >
          <NumberInput
            id="setting-sync-limit"
            value={form.syncLimit ?? 0}
            min={0}
            max={SYNC_LIMIT_MAX}
            disabled={disabled}
            invalid={problems.includes("syncLimit")}
            onChange={(value) => set("syncLimit", value)}
          />
        </Field>
        <Field
          id="setting-required-stamp-cost"
          more="requiredStampCost"
          label={t("boardSettings.messenger.stampCost")}
          hint={t("boardSettings.messenger.stampCostHint")}
          error={problem("requiredStampCost")}
        >
          <NumberInput
            id="setting-required-stamp-cost"
            value={form.requiredStampCost ?? 0}
            min={0}
            max={REQUIRED_STAMP_COST_MAX}
            step={STAMP_STEP}
            scale={100}
            disabled={disabled}
            invalid={problems.includes("requiredStampCost")}
            onChange={(value) => set("requiredStampCost", value)}
          />
        </Field>
        {settings.presets !== null && (
          <Field
            id="setting-presets"
            more="presets"
            label={t("boardSettings.messenger.presets")}
            hint={t("boardSettings.messenger.presetsHint")}
            error={
              problem("presetsTooMany") ??
              problem("presetsLong") ??
              problem("presetsChars")
            }
          >
            <textarea
              id="setting-presets"
              className={`${controlClass} h-auto py-2`}
              rows={5}
              value={form.presets ?? ""}
              disabled={disabled}
              aria-invalid={problems.some((key) => key.startsWith("presets"))}
              onChange={(event) => set("presets", event.target.value)}
            />
          </Field>
        )}
      </CardContent>
    </Card>
  );
};

/** time_sync_ntp() / time_sync_gps() reason codes (TimeSync.h). */
type SyncError =
  | "noClock"
  | "noNetwork"
  | "timeout"
  | "clockWrite"
  | "gnssOff"
  | "noFix";
const SYNC_ERRORS: Record<
  "syncNtp" | "syncGnss",
  Partial<Record<number, SyncError>>
> = {
  syncNtp: { 1: "noClock", 2: "noNetwork", 3: "timeout", 4: "clockWrite" },
  syncGnss: { 1: "noClock", 2: "gnssOff", 3: "noFix", 4: "clockWrite" },
};

/** How an action ended, in words; nothing until it has run. */
export const ActionResult = ({
  state,
  action,
}: {
  state: SettingsState;
  action: ForkAction;
}) => {
  const { t } = useTranslation();
  if (state.status !== "actionDone" || state.action !== action) return null;
  const { code } = state;
  const reason =
    code === null || action === "clearRadio"
      ? undefined
      : SYNC_ERRORS[action][code];
  const text =
    code === 0
      ? t(`boardSettings.actions.${action}Done`)
      : code === null
        ? t("boardSettings.actions.noAnswer")
        : code === FORK_ACTION_UNSUPPORTED
          ? t("boardSettings.actions.unsupported")
          : reason
            ? t(`boardSettings.actions.errors.${reason}`)
            : t("boardSettings.actions.failed", { code });
  return (
    <Alert
      variant={code === 0 ? "success" : "destructive"}
      data-testid={`action-${action}`}
    >
      <AlertDescription>
        <p>{text}</p>
      </AlertDescription>
    </Alert>
  );
};

/** GNSS, the clock's time zone and setting the clock now. */
export const TimeCard = ({
  busyAction,
  state,
  onAction,
  ...props
}: ForkCardProps & {
  busyAction: SettingsAction | null;
  state: SettingsState;
  onAction: (action: ForkAction) => void;
}) => {
  const { t } = useTranslation();
  const problem = useProblem(props.problems);
  const { settings, form, set, disabled } = props;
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
  const actionButton = (action: ForkAction, label: string) => (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled}
      onClick={() => onAction(action)}
    >
      {busyAction === action ? t("tools.busy") : label}
    </Button>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("boardSettings.gnss.title")}</CardTitle>
        <CardDescription>{t("boardSettings.gnss.text")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {settings.utcOffset === null ? (
          <Older />
        ) : (
          <>
            <ForkCheck
              field="gnss"
              id="setting-gnss"
              label={t("boardSettings.gnss.enabled")}
              props={props}
            />
            {settings.gnssInterval !== null && (
              <Field
                id="setting-gnss-interval"
                more="gnssInterval"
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
              more="utcOffset"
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
            <ForkCheck
              field="ntpAtBoot"
              id="setting-ntp-at-boot"
              label={t("boardSettings.gnss.ntpAtBoot")}
              hint={t("boardSettings.gnss.ntpAtBootHint")}
              props={props}
            />
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">
                {t("boardSettings.gnss.setClock")}
              </p>
              <div className="flex flex-wrap gap-2">
                {actionButton("syncNtp", t("boardSettings.gnss.syncNtp"))}
                {settings.gnss !== null &&
                  actionButton("syncGnss", t("boardSettings.gnss.syncGnss"))}
              </div>
              <p className="text-xs text-muted-foreground">
                {t("boardSettings.gnss.setClockHint")}
              </p>
              <More topic="setClock" label={t("boardSettings.gnss.setClock")} />
              <div aria-live="polite" className="flex flex-col gap-2">
                <ActionResult state={state} action="syncNtp" />
                <ActionResult state={state} action="syncGnss" />
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
