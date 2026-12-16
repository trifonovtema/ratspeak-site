import { STANDARD_RADIO, type BoardErrorCode } from "@/entities/RnodeBoard";
import { useTranslation } from "@/shared/config/i18n";
import { formatRadio } from "@/shared/lib/format.ts";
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
  useBoardTool,
  type BoardTool,
  type BoardToolState,
} from "../model/useBoardTool.ts";

const ERROR_KEYS = {
  "port-lost": "flash.errors.portLost",
  "board-silent": "flash.errors.boardSilent",
  "firmware-mismatch": "flash.errors.firmwareMismatch",
  "hash-not-kept": "flash.errors.hashNotKept",
  "settings-refused": "flash.errors.settingsRefused",
  unknown: "flash.errors.unknown",
} as const satisfies Record<BoardErrorCode | "unknown", string>;

const ToolResult = ({
  state,
  tool,
}: {
  state: BoardToolState;
  tool: BoardTool;
}) => {
  const { t } = useTranslation();
  if (state.status === "done" && state.tool === tool) {
    return (
      <Alert variant="success">
        <AlertDescription>
          <p>{t(tool === "hash" ? "tools.hash.done" : "tools.radio.done")}</p>
        </AlertDescription>
      </Alert>
    );
  }
  if (state.status === "radioOff" && tool === "radio") {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          <p>{t("tools.radio.radioOff")}</p>
        </AlertDescription>
      </Alert>
    );
  }
  if (state.status === "failed" && state.tool === tool) {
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
  }
  return null;
};

export const BoardToolsPanel = () => {
  const { t, language } = useTranslation();
  const { state, blocked, connected, silent, run } = useBoardTool();
  const radio = formatRadio(STANDARD_RADIO, language);
  const busy = state.status === "busy";
  const disabled = busy || blocked || !connected || silent;
  const radioRows = [
    [
      t("tools.settings.frequency"),
      t("common.units.mhz", { value: radio.frequency }),
    ],
    [
      t("tools.settings.bandwidth"),
      t("common.units.khz", { value: radio.bandwidth }),
    ],
    [t("tools.settings.spreadingFactor"), radio.sf],
    [t("tools.settings.codingRate"), radio.cr],
    [
      t("tools.settings.txPower"),
      t("common.units.dbm", { value: radio.power }),
    ],
  ];

  return (
    <section
      aria-labelledby="board-tools-title"
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="board-tools-title" className="text-xl font-semibold">
          {t("tools.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("tools.lead")}</p>
        {!connected && !busy && !blocked && (
          <p
            className="text-sm text-muted-foreground"
            data-testid="tools-connect-first"
          >
            {t("tools.connectFirst")}
          </p>
        )}
        {silent && !busy && !blocked && (
          <p
            className="text-sm text-muted-foreground"
            data-testid="tools-no-answer"
          >
            {t("tools.noAnswer")}
          </p>
        )}
        {blocked && (
          <p
            className="text-sm text-muted-foreground"
            data-testid="tools-board-busy"
          >
            {t("common.boardBusy")}
          </p>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("tools.hash.title")}</CardTitle>
            <CardDescription>{t("tools.hash.text")}</CardDescription>
          </CardHeader>
          <CardFooter layout="stretch">
            <Button
              variant="outline"
              onClick={() => void run("hash")}
              disabled={disabled}
            >
              {busy && state.tool === "hash"
                ? t("tools.busy")
                : t("tools.hash.action")}
            </Button>
            <div aria-live="polite">
              <ToolResult state={state} tool="hash" />
            </div>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("tools.radio.title")}</CardTitle>
            <CardDescription>{t("tools.radio.text")}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              {radioRows.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
          <CardFooter layout="stretch">
            <Button
              variant="outline"
              onClick={() => void run("radio")}
              disabled={disabled}
            >
              {busy && state.tool === "radio"
                ? t("tools.busy")
                : t("tools.radio.action")}
            </Button>
            <div aria-live="polite">
              <ToolResult state={state} tool="radio" />
            </div>
          </CardFooter>
        </Card>
      </div>
    </section>
  );
};
