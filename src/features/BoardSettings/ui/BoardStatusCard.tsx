import type { BoardStatus } from "@/entities/RnodeBoard";
import { useTranslation } from "@/shared/config/i18n";
import { Button } from "@/shared/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card.tsx";

/**
 * What the board's menu only shows (Hardware, GNSS, URNS pages), as of
 * the last read: CMD_FORK_SETTINGS STATUS. Nothing on older firmware.
 */
export const BoardStatusCard = ({
  status,
  disabled,
  busy,
  onRefresh,
}: {
  status: BoardStatus;
  disabled: boolean;
  busy: boolean;
  onRefresh: () => void;
}) => {
  const { t, language } = useTranslation();
  const number = (value: number, digits = 0) =>
    new Intl.NumberFormat(language, { maximumFractionDigits: digits }).format(
      value,
    );
  const bytes = (value: number) =>
    value >= 1024 * 1024
      ? t("boardSettings.status.megabytes", {
          value: number(value / (1024 * 1024), 1),
        })
      : t("boardSettings.status.kilobytes", { value: number(value / 1024) });
  const uptime = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const clock = [
      Math.floor((seconds % 86400) / 3600),
      Math.floor((seconds % 3600) / 60),
      seconds % 60,
    ]
      .map((part) => String(part).padStart(2, "0"))
      .join(":");
    return days > 0
      ? t("boardSettings.status.daysAnd", { days, clock })
      : clock;
  };
  const rows: Array<[string, string]> = [];
  const add = (
    key:
      | "uptime"
      | "clock"
      | "battery"
      | "temperature"
      | "heap"
      | "psram"
      | "gnss"
      | "position"
      | "paths",
    value: string | null,
  ) => {
    if (value !== null) rows.push([t(`boardSettings.status.${key}`), value]);
  };
  add(
    "uptime",
    status.uptimeSeconds === null ? null : uptime(status.uptimeSeconds),
  );
  add(
    "clock",
    status.time === null
      ? t("boardSettings.status.clockUnset")
      : new Date(status.time).toLocaleString(language, {
          dateStyle: "medium",
          timeStyle: "medium",
        }),
  );
  add(
    "battery",
    status.batteryPercent === null ? null : `${status.batteryPercent}%`,
  );
  add(
    "temperature",
    status.cpuTemperature === null
      ? null
      : t("boardSettings.status.celsius", {
          value: number(status.cpuTemperature, 1),
        }),
  );
  add("heap", status.heapFree === null ? null : bytes(status.heapFree));
  add("psram", status.psramFree === null ? null : bytes(status.psramFree));
  add(
    "gnss",
    status.gnssFix === null
      ? null
      : t(
          status.gnssFix
            ? "boardSettings.status.fix"
            : "boardSettings.status.noFix",
          { count: status.gnssSatellites ?? 0 },
        ),
  );
  add(
    "position",
    status.position === null
      ? null
      : `${number(status.position.latitude, 5)}, ${number(status.position.longitude, 5)} · ${t("boardSettings.status.meters", { value: number(status.position.altitude) })}`,
  );
  add("paths", status.paths === null ? null : number(status.paths));

  return (
    <Card data-testid="board-status">
      <CardHeader>
        <CardTitle>{t("boardSettings.status.title")}</CardTitle>
        <CardDescription>{t("boardSettings.status.text")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={onRefresh}
          >
            {busy ? t("tools.busy") : t("boardSettings.status.refresh")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
