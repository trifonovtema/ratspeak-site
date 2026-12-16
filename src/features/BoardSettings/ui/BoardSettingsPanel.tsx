import { useState } from "react";

import {
  boardSettingsProblems,
  DEFAULT_DISPLAY_ROTATION,
  DISPLAY_TIMEOUT_CODES,
  displayTimeoutSeconds,
  forkWriteRestarts,
  invalidRadioSettings,
  STANDARD_RADIO,
  TX_POWER_MAX_DBM,
  TX_POWER_MIN_DBM,
  WIFI_CHANNEL_SETTABLE_MAX,
  WIFI_MODES,
  type BoardErrorCode,
  type BoardSettings,
  type BoardSettingsChange,
  type BoardSettingsProblem,
  type ForkAction,
  type RadioSettings,
  type WifiMode,
} from "@/entities/RnodeBoard";
import { useTranslation } from "@/shared/config/i18n";
import { Alert, AlertDescription } from "@/shared/ui/alert.tsx";
import { Button } from "@/shared/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card.tsx";

import {
  useBoardSettings,
  type SettingsAction,
  type SettingsState,
} from "../model/useBoardSettings.ts";
import { BoardStatusCard } from "./BoardStatusCard.tsx";
import { Check, controlClass, Field, More } from "./fields.tsx";
import {
  ActionResult,
  ForkCheck,
  MessengerCard,
  NodeCard,
  StampsCard,
  TimeCard,
} from "./ForkSettingsCards.tsx";

const ERROR_KEYS = {
  "port-lost": "flash.errors.portLost",
  "board-silent": "flash.errors.boardSilent",
  "firmware-mismatch": "flash.errors.firmwareMismatch",
  "hash-not-kept": "flash.errors.hashNotKept",
  "settings-refused": "flash.errors.settingsRefused",
  unknown: "flash.errors.unknown",
} as const satisfies Record<BoardErrorCode | "unknown", string>;

/** LoRa bandwidths the SX1262 on the Heltec V4 supports, in Hz. */
const BANDWIDTHS = [
  7_800, 10_400, 15_600, 20_800, 31_250, 41_700, 62_500, 125_000, 250_000,
  500_000,
];
const SPREADING_FACTORS = [5, 6, 7, 8, 9, 10, 11, 12];
const CODING_RATES = [5, 6, 7, 8];

const Failure = ({
  state,
  action,
}: {
  state: SettingsState;
  action: SettingsAction | SettingsAction[];
}) => {
  const { t } = useTranslation();
  const actions = Array.isArray(action) ? action : [action];
  if (state.status !== "failed" || !actions.includes(state.action)) return null;
  return (
    <Alert variant="destructive">
      <AlertDescription>
        <p>
          {t("tools.errorPrefix")} {t(ERROR_KEYS[state.code])}
        </p>
        <p className="font-mono text-xs">{state.detail}</p>
      </AlertDescription>
    </Alert>
  );
};

const Notice = ({
  variant,
  children,
  testId,
}: {
  variant?: "success" | "destructive";
  children: string;
  testId?: string;
}) => (
  <Alert variant={variant} data-testid={testId}>
    <AlertDescription>
      <p>{children}</p>
    </AlertDescription>
  </Alert>
);

const SettingsForm = ({
  settings,
  radio,
  disabled,
  busyAction,
  state,
  onSave,
  onSaveRadio,
  onPair,
  onUnpair,
  onAction,
}: {
  settings: BoardSettings;
  /** The radio settings the board reported when it connected. */
  radio: RadioSettings | null;
  disabled: boolean;
  busyAction: SettingsAction | null;
  state: SettingsState;
  onSave: (change: BoardSettingsChange) => void;
  onSaveRadio: (radio: RadioSettings) => void;
  onPair: () => void;
  onUnpair: () => void;
  onAction: (action: ForkAction) => void;
}) => {
  const { t, language } = useTranslation();
  const { wifiPasswordSet, ...initial } = settings;
  // Only what the user edited; the rest follows `settings` (pairing turns
  // Bluetooth on there without dropping the edits).
  const [edits, setEdits] = useState<Partial<BoardSettingsChange>>({});
  const form: BoardSettingsChange = {
    ...initial,
    wifiPassword: null,
    ...edits,
  };
  const [removePassword, setRemovePassword] = useState(false);
  const set = <K extends keyof BoardSettingsChange>(
    key: K,
    value: BoardSettingsChange[K],
  ) =>
    setEdits((previous) => ({
      ...previous,
      [key]: value,
      // Probe Destination works only with Transport, and the board turns
      // it off with Transport: show that, so the form is not left stuck.
      ...(key === "transport" &&
      value === false &&
      (previous.probeDestination ?? settings.probeDestination)
        ? { probeDestination: false }
        : {}),
    }));

  const change: BoardSettingsChange = {
    ...form,
    wifiPassword: removePassword
      ? ""
      : form.wifiPassword === ""
        ? null
        : form.wifiPassword,
  };
  const problems = boardSettingsProblems(change, settings);
  const problem = (key: BoardSettingsProblem) =>
    problems.includes(key) ? t(`boardSettings.problems.${key}`) : null;
  const restarts =
    (change.displayRotation !== null &&
      change.displayRotation !== settings.displayRotation) ||
    change.interferenceAvoidance !== settings.interferenceAvoidance ||
    forkWriteRestarts(settings, change);
  const passwordAfter =
    change.wifiPassword === null
      ? wifiPasswordSet
      : change.wifiPassword.length > 0;
  const openAccessPoint = change.wifiMode === "accessPoint" && !passwordAfter;
  const fork = { settings, form, disabled, problems, set };
  const staticAddress = (
    field: "wifiIp" | "wifiNetmask" | "wifiGateway" | "wifiDns",
    id: string,
  ) => (
    <Field
      id={id}
      label={t(`boardSettings.wifi.${field}`)}
      error={problem(field)}
    >
      <input
        id={id}
        className={controlClass}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        placeholder={t("boardSettings.wifi.dhcp")}
        value={form[field]}
        disabled={disabled}
        aria-invalid={problems.includes(field)}
        onChange={(event) => set(field, event.target.value)}
      />
    </Field>
  );

  const timeoutCodes: number[] = DISPLAY_TIMEOUT_CODES.includes(
    settings.displayTimeout as (typeof DISPLAY_TIMEOUT_CODES)[number],
  )
    ? [...DISPLAY_TIMEOUT_CODES]
    : [...DISPLAY_TIMEOUT_CODES, settings.displayTimeout].sort((a, b) => a - b);
  const timeoutLabel = (code: number) => {
    if (code === 0) return t("boardSettings.display.timeoutNever");
    const seconds = displayTimeoutSeconds(code);
    return seconds < 60
      ? t("boardSettings.display.seconds", { value: seconds })
      : t("boardSettings.display.minutes", {
          value: new Intl.NumberFormat(language, {
            maximumFractionDigits: 1,
          }).format(seconds / 60),
        });
  };
  const percent = Math.round((form.displayBrightness / 255) * 100);
  // CMD_WIFI_CHN stores 1-13; a 14 set in the board's menu stays offered.
  const channels = Array.from(
    { length: Math.max(WIFI_CHANNEL_SETTABLE_MAX, settings.wifiChannel) },
    (_, i) => i + 1,
  );

  return (
    <form
      className="flex flex-col gap-4"
      data-testid="board-settings-form"
      // The site checks the values itself (boardSettingsProblems()); the
      // browser's own bubbles would block saving over the radio card's.
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (problems.length === 0) onSave(change);
      }}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("boardSettings.display.title")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field
              id="setting-brightness"
              label={t("boardSettings.display.brightness", { value: percent })}
              more="displayBrightness"
            >
              <input
                id="setting-brightness"
                type="range"
                min={0}
                max={255}
                step={1}
                className="accent-brand"
                value={form.displayBrightness}
                aria-valuetext={`${percent}%`}
                disabled={disabled}
                onChange={(event) =>
                  set("displayBrightness", Number(event.target.value))
                }
              />
            </Field>
            <Field
              id="setting-timeout"
              label={t("boardSettings.display.timeout")}
              more="displayTimeout"
            >
              <select
                id="setting-timeout"
                className={controlClass}
                value={form.displayTimeout}
                disabled={disabled}
                onChange={(event) =>
                  set("displayTimeout", Number(event.target.value))
                }
              >
                {timeoutCodes.map((code) => (
                  <option key={code} value={code}>
                    {timeoutLabel(code)}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              id="setting-rotation"
              label={t("boardSettings.display.rotation")}
              hint={t("boardSettings.restartHint")}
              more="displayRotation"
            >
              <select
                id="setting-rotation"
                className={controlClass}
                value={form.displayRotation ?? "default"}
                disabled={disabled}
                onChange={(event) =>
                  set(
                    "displayRotation",
                    event.target.value === "default"
                      ? null
                      : Number(event.target.value),
                  )
                }
              >
                {settings.displayRotation === null && (
                  <option value="default">
                    {t("boardSettings.display.rotationDefault", {
                      value: DEFAULT_DISPLAY_ROTATION * 90,
                    })}
                  </option>
                )}
                {[0, 1, 2, 3].map((rotation) => (
                  <option key={rotation} value={rotation}>
                    {t("boardSettings.display.degrees", {
                      value: rotation * 90,
                    })}
                  </option>
                ))}
              </select>
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("boardSettings.bluetooth.title")}</CardTitle>
            <CardDescription>
              {t("boardSettings.bluetooth.text")}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Check
              id="setting-bluetooth"
              label={t("boardSettings.bluetooth.enabled")}
              more="bluetooth"
              checked={form.bluetooth}
              disabled={disabled}
              onChange={(value) => set("bluetooth", value)}
            />
            <ForkCheck
              field="btAutoStart"
              id="setting-bt-auto-start"
              label={t("boardSettings.bluetooth.autoStart")}
              hint={t("boardSettings.bluetooth.autoStartHint")}
              props={fork}
            />
            <ForkCheck
              field="btLegacyPairing"
              id="setting-bt-legacy"
              label={t("boardSettings.bluetooth.legacy")}
              hint={t("boardSettings.bluetooth.legacyHint")}
              props={fork}
            />
            <ForkCheck
              field="btJustWorks"
              id="setting-bt-just-works"
              label={t("boardSettings.bluetooth.justWorks")}
              hint={t("boardSettings.bluetooth.justWorksHint")}
              props={fork}
            />
            <ForkCheck
              field="btBatteryService"
              id="setting-bt-battery"
              label={t("boardSettings.bluetooth.battery")}
              hint={t("boardSettings.bluetooth.batteryHint")}
              props={fork}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={disabled}
                onClick={onPair}
              >
                {busyAction === "pair"
                  ? t("tools.busy")
                  : t("boardSettings.bluetooth.pair")}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={disabled}
                onClick={onUnpair}
              >
                {busyAction === "unpair"
                  ? t("tools.busy")
                  : t("boardSettings.bluetooth.unpair")}
              </Button>
            </div>
            <div aria-live="polite" className="flex flex-col gap-2">
              {state.status === "paired" && (
                <Notice variant="success" testId="bluetooth-pin">
                  {state.pin
                    ? t("boardSettings.bluetooth.pinIs", { pin: state.pin })
                    : t("boardSettings.bluetooth.pinOnScreen")}
                </Notice>
              )}
              {state.status === "unpaired" && (
                <Notice variant="success">
                  {t("boardSettings.bluetooth.unpaired")}
                </Notice>
              )}
              <Failure state={state} action={["pair", "unpair"]} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("boardSettings.wifi.title")}</CardTitle>
            <CardDescription>{t("boardSettings.wifi.text")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field
              id="setting-wifi-mode"
              label={t("boardSettings.wifi.mode")}
              more="wifiMode"
            >
              <select
                id="setting-wifi-mode"
                className={controlClass}
                value={form.wifiMode}
                disabled={disabled}
                onChange={(event) =>
                  set("wifiMode", event.target.value as WifiMode)
                }
              >
                {WIFI_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {t(`boardSettings.wifi.modes.${mode}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              id="setting-wifi-ssid"
              label={t(
                form.wifiMode === "accessPoint"
                  ? "boardSettings.wifi.ssidOwn"
                  : "boardSettings.wifi.ssid",
              )}
              hint={
                form.wifiMode === "accessPoint"
                  ? t("boardSettings.wifi.ssidOwnHint")
                  : undefined
              }
              error={problem("wifiSsidLong") ?? problem("wifiSsidMissing")}
              more="wifiSsid"
            >
              <input
                id="setting-wifi-ssid"
                className={controlClass}
                autoComplete="off"
                spellCheck={false}
                value={form.wifiSsid}
                disabled={disabled}
                aria-invalid={
                  problems.includes("wifiSsidLong") ||
                  problems.includes("wifiSsidMissing")
                }
                onChange={(event) => set("wifiSsid", event.target.value)}
              />
            </Field>
            <Field
              id="setting-wifi-password"
              label={t("boardSettings.wifi.password")}
              hint={
                wifiPasswordSet
                  ? t("boardSettings.wifi.passwordKept")
                  : t("boardSettings.wifi.passwordNone")
              }
              error={
                problem("wifiPasswordShort") ?? problem("wifiPasswordLong")
              }
              more="wifiPassword"
            >
              <input
                id="setting-wifi-password"
                type="password"
                className={controlClass}
                autoComplete="new-password"
                value={form.wifiPassword ?? ""}
                disabled={disabled || removePassword}
                aria-invalid={
                  problems.includes("wifiPasswordShort") ||
                  problems.includes("wifiPasswordLong")
                }
                onChange={(event) => set("wifiPassword", event.target.value)}
              />
            </Field>
            {wifiPasswordSet && (
              <Check
                id="setting-wifi-open"
                label={t("boardSettings.wifi.removePassword")}
                checked={removePassword}
                disabled={disabled}
                onChange={setRemovePassword}
              />
            )}
            <Field
              id="setting-wifi-channel"
              label={t("boardSettings.wifi.channel")}
              hint={t("boardSettings.wifi.channelHint")}
              error={problem("wifiChannel")}
              more="wifiChannel"
            >
              <select
                id="setting-wifi-channel"
                className={controlClass}
                value={form.wifiChannel}
                disabled={disabled}
                aria-invalid={problems.includes("wifiChannel")}
                onChange={(event) =>
                  set("wifiChannel", Number(event.target.value))
                }
              >
                {channels.map((channel) => (
                  <option key={channel} value={channel}>
                    {channel}
                  </option>
                ))}
              </select>
            </Field>
            <fieldset className="flex flex-col gap-4">
              <legend className="mb-1 text-sm font-medium">
                {t("boardSettings.wifi.static")}
              </legend>
              <div className="-mt-2 flex flex-col gap-0.5">
                <p className="text-xs text-muted-foreground">
                  {t("boardSettings.wifi.staticHint")}
                </p>
                <More
                  topic="wifiStatic"
                  label={t("boardSettings.wifi.static")}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {staticAddress("wifiIp", "setting-wifi-ip")}
                {staticAddress("wifiNetmask", "setting-wifi-netmask")}
                {staticAddress("wifiGateway", "setting-wifi-gateway")}
                {staticAddress("wifiDns", "setting-wifi-dns")}
              </div>
              {problem("wifiStaticPair") && (
                <p className="text-xs text-destructive" role="alert">
                  {problem("wifiStaticPair")}
                </p>
              )}
              {(form.wifiIp ||
                form.wifiNetmask ||
                form.wifiGateway ||
                form.wifiDns) && (
                <div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={disabled}
                    onClick={() => {
                      set("wifiIp", "");
                      set("wifiNetmask", "");
                      set("wifiGateway", "");
                      set("wifiDns", "");
                    }}
                  >
                    {t("boardSettings.wifi.clearStatic")}
                  </Button>
                </div>
              )}
            </fieldset>
            {openAccessPoint && (
              <Notice variant="destructive" testId="wifi-open-warning">
                {t("boardSettings.wifi.openWarning")}
              </Notice>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("boardSettings.radio.title")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Check
              id="setting-interference"
              label={t("boardSettings.radio.interference")}
              hint={`${t("boardSettings.radio.interferenceHint")} ${t("boardSettings.restartHint")}`}
              more="interferenceAvoidance"
              checked={form.interferenceAvoidance}
              disabled={disabled}
              onChange={(value) => set("interferenceAvoidance", value)}
            />
            <ForkCheck
              field="radioAutoStart"
              id="setting-radio-auto-start"
              label={t("boardSettings.radio.autoStart")}
              hint={t("boardSettings.radio.autoStartHint")}
              props={fork}
            />
            <ForkCheck
              field="wardrive"
              id="setting-wardrive"
              label={t("boardSettings.radio.wardrive")}
              hint={t("boardSettings.radio.wardriveHint")}
              props={fork}
            />
          </CardContent>
        </Card>

        <RadioCard
          key={JSON.stringify(radio)}
          radio={radio}
          disabled={disabled}
          busyAction={busyAction}
          state={state}
          canClear={settings.urns !== null}
          onSave={onSaveRadio}
          onClear={() => onAction("clearRadio")}
        />
        <NodeCard {...fork} />
        <MessengerCard {...fork} />
        <TimeCard
          {...fork}
          busyAction={busyAction}
          state={state}
          onAction={onAction}
        />
        <StampsCard {...fork} />
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={disabled || problems.length > 0}>
            {busyAction === "save" ? t("tools.busy") : t("boardSettings.save")}
          </Button>
          {restarts && (
            <p className="text-sm text-muted-foreground">
              {t("boardSettings.saveRestarts")}
            </p>
          )}
        </div>
        <div aria-live="polite" className="flex flex-col gap-2">
          {state.status === "saved" && state.notKept.length === 0 && (
            <Notice variant="success" testId="settings-saved">
              {t("boardSettings.saved")}
            </Notice>
          )}
          {state.status === "saved" && state.notKept.length > 0 && (
            <Notice variant="destructive" testId="settings-not-kept">
              {t("boardSettings.notKept", {
                names: state.notKept
                  .map((key) => t(`boardSettings.names.${key}`))
                  .join(", "),
              })}
            </Notice>
          )}
          <Failure state={state} action="save" />
        </div>
      </div>
    </form>
  );
};

/**
 * The LoRa radio: saved on its own (RADIO_STATE, CONF_SAVE, restart), not
 * with the settings form it sits in, so it has no <form>: Enter in one of
 * its fields saves the radio instead of submitting the settings.
 */
const RadioCard = ({
  radio,
  disabled,
  busyAction,
  state,
  canClear,
  onSave,
  onClear,
}: {
  radio: RadioSettings | null;
  disabled: boolean;
  busyAction: SettingsAction | null;
  state: SettingsState;
  /** The board's firmware has the menu's Clear Settings (CMD_FORK_SETTINGS). */
  canClear: boolean;
  onSave: (radio: RadioSettings) => void;
  onClear: () => void;
}) => {
  const { t } = useTranslation();
  const busy = busyAction === "radio";
  const [confirmClear, setConfirmClear] = useState(false);
  const usable =
    radio && invalidRadioSettings(radio).length === 0 ? radio : STANDARD_RADIO;
  const [frequency, setFrequency] = useState(String(usable.frequencyHz / 1e6));
  const [power, setPower] = useState(String(usable.txPowerDbm));
  const [values, setValues] = useState(usable);
  const wanted: RadioSettings = {
    ...values,
    frequencyHz: Math.round(Number(frequency.replace(",", ".")) * 1e6),
    // An empty field is no value (Number("") would be 0 dBm).
    txPowerDbm: power.trim() === "" ? Number.NaN : Number(power),
  };
  const invalid = invalidRadioSettings(wanted);
  const standard = (
    Object.keys(STANDARD_RADIO) as Array<keyof RadioSettings>
  ).every((key) => STANDARD_RADIO[key] === wanted[key]);
  const number = (key: keyof RadioSettings, value: string) =>
    setValues((previous) => ({ ...previous, [key]: Number(value) }));
  const submit = () => {
    if (!disabled && invalid.length === 0) onSave(wanted);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("boardSettings.lora.title")}</CardTitle>
        <CardDescription>{t("boardSettings.lora.text")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div
          className="flex flex-col gap-4"
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              event.target instanceof HTMLInputElement
            ) {
              event.preventDefault();
              submit();
            }
          }}
        >
          <Field
            id="radio-frequency"
            label={t("boardSettings.lora.frequency")}
            more="frequency"
            error={
              invalid.includes("frequencyHz")
                ? t("boardSettings.problems.frequency")
                : null
            }
          >
            <input
              id="radio-frequency"
              inputMode="decimal"
              className={controlClass}
              value={frequency}
              disabled={disabled}
              aria-invalid={invalid.includes("frequencyHz")}
              onChange={(event) => setFrequency(event.target.value)}
            />
          </Field>
          <Field
            id="radio-bandwidth"
            label={t("boardSettings.lora.bandwidth")}
            more="bandwidth"
          >
            <select
              id="radio-bandwidth"
              className={controlClass}
              value={values.bandwidthHz}
              disabled={disabled}
              onChange={(event) => number("bandwidthHz", event.target.value)}
            >
              {BANDWIDTHS.map((hz) => (
                <option key={hz} value={hz}>
                  {t("common.units.khz", { value: hz / 1000 })}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id="radio-sf"
            label={t("tools.settings.spreadingFactor")}
            more="spreadingFactor"
          >
            <select
              id="radio-sf"
              className={controlClass}
              value={values.spreadingFactor}
              disabled={disabled}
              onChange={(event) =>
                number("spreadingFactor", event.target.value)
              }
            >
              {SPREADING_FACTORS.map((sf) => (
                <option key={sf} value={sf}>
                  {sf}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id="radio-cr"
            label={t("tools.settings.codingRate")}
            more="codingRate"
          >
            <select
              id="radio-cr"
              className={controlClass}
              value={values.codingRate}
              disabled={disabled}
              onChange={(event) => number("codingRate", event.target.value)}
            >
              {CODING_RATES.map((cr) => (
                <option key={cr} value={cr}>
                  4/{cr}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id="radio-power"
            label={t("boardSettings.lora.power")}
            more="txPower"
            error={
              invalid.includes("txPowerDbm")
                ? t("boardSettings.problems.power", {
                    min: TX_POWER_MIN_DBM,
                    max: TX_POWER_MAX_DBM,
                  })
                : null
            }
          >
            <input
              id="radio-power"
              type="number"
              min={TX_POWER_MIN_DBM}
              max={TX_POWER_MAX_DBM}
              step={1}
              className={controlClass}
              value={power}
              disabled={disabled}
              aria-invalid={invalid.includes("txPowerDbm")}
              onChange={(event) => setPower(event.target.value)}
            />
          </Field>
        </div>
      </CardContent>
      <CardFooter layout="stretch">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={disabled || invalid.length > 0}
            onClick={submit}
          >
            {busy ? t("tools.busy") : t("boardSettings.lora.save")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={disabled || standard}
            onClick={() => {
              setValues(STANDARD_RADIO);
              setFrequency(String(STANDARD_RADIO.frequencyHz / 1e6));
              setPower(String(STANDARD_RADIO.txPowerDbm));
            }}
          >
            {t("boardSettings.lora.standard")}
          </Button>
          {canClear && !confirmClear && (
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              onClick={() => setConfirmClear(true)}
            >
              {busyAction === "clearRadio"
                ? t("tools.busy")
                : t("boardSettings.lora.clear")}
            </Button>
          )}
        </div>
        {confirmClear && (
          <Alert variant="destructive" data-testid="radio-clear-confirm">
            <AlertDescription>
              <p>{t("boardSettings.lora.clearConfirm")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={disabled}
                  onClick={() => {
                    setConfirmClear(false);
                    onClear();
                  }}
                >
                  {t("boardSettings.lora.clearYes")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmClear(false)}
                >
                  {t("boardSettings.lora.clearNo")}
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}
        {!standard && (
          <p className="text-sm text-muted-foreground">
            {t("boardSettings.lora.notStandard")}
          </p>
        )}
        <div aria-live="polite" className="flex flex-col gap-2">
          {state.status === "radioSaved" && (
            <Notice variant="success" testId="radio-saved">
              {t("tools.radio.done")}
            </Notice>
          )}
          {state.status === "radioOff" && (
            <Notice variant="destructive">{t("tools.radio.radioOff")}</Notice>
          )}
          <ActionResult state={state} action="clearRadio" />
          <Failure state={state} action={["radio", "clearRadio"]} />
        </div>
      </CardFooter>
    </Card>
  );
};

/**
 * Board settings: what the board's own menu sets (screen, Bluetooth, WiFi,
 * radio), read from the board and saved over the USB link of step 1.
 */
export const BoardSettingsPanel = () => {
  const { t } = useTranslation();
  const {
    state,
    settings,
    formKey,
    radio,
    blocked,
    connected,
    silent,
    read,
    save,
    saveRadio,
    pair,
    unpair,
    status,
    readStatus,
    action,
  } = useBoardSettings();
  const busy = state.status === "busy";
  const busyAction = state.status === "busy" ? state.action : null;
  const disabled = busy || blocked || !connected || silent;

  return (
    <section
      aria-labelledby="board-settings-title"
      className="flex flex-col gap-4"
      data-testid="board-settings"
    >
      <div className="flex flex-col gap-1">
        <h2 id="board-settings-title" className="text-xl font-semibold">
          {t("boardSettings.title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("boardSettings.lead")}
        </p>
        {!connected && !busy && !blocked && (
          <p className="text-sm text-muted-foreground">
            {t("tools.connectFirst")}
          </p>
        )}
        {silent && !busy && !blocked && (
          <p className="text-sm text-muted-foreground">{t("tools.noAnswer")}</p>
        )}
        {blocked && (
          <p className="text-sm text-muted-foreground">
            {t("common.boardBusy")}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={settings ? "outline" : "default"}
          disabled={disabled}
          onClick={() => void read()}
        >
          {busyAction === "read"
            ? t("tools.busy")
            : settings
              ? t("boardSettings.readAgain")
              : t("boardSettings.read")}
        </Button>
        {!settings && (
          <p className="text-sm text-muted-foreground">
            {t("boardSettings.readHint")}
          </p>
        )}
      </div>
      <Failure state={state} action={["read", "status"]} />

      {status && (
        <BoardStatusCard
          status={status}
          disabled={disabled}
          busy={busyAction === "status"}
          onRefresh={() => void readStatus()}
        />
      )}

      {settings && (
        <SettingsForm
          key={formKey}
          settings={settings}
          radio={radio}
          disabled={disabled}
          busyAction={busyAction}
          state={state}
          onSave={(change) => void save(change)}
          onSaveRadio={(wanted) => void saveRadio(wanted)}
          onPair={() => void pair()}
          onUnpair={() => void unpair()}
          onAction={(name) => void action(name)}
        />
      )}
    </section>
  );
};
