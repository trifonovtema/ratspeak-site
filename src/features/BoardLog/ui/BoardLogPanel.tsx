import {
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  DownloadIcon,
  EraserIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { useTranslation } from "@/shared/config/i18n";
import {
  BOARD_LOG_ID,
  formatLogText,
  formatLogTime,
  isLogEmpty,
  maskMac,
  MAX_LOG_LINES,
  useBoardLogState,
} from "@/shared/lib/boardLog";
import { cn } from "@/shared/lib/utils.ts";
import { Button } from "@/shared/ui/button.tsx";

import {
  buildLogFile,
  logFileName,
  saveTextFile,
  type LogFileAbout,
} from "../model/logFile.ts";

const LINES_ID = "board-log-lines";

/** How close to the bottom (px) still counts as "at the end": new lines scroll into view. */
const STICK_PX = 24;

/**
 * The page's log: what the site asked the board, its answers, esptool's
 * output and every failure, with the time of each line. Opens while a
 * flash runs and on a failure, folds after a flash that went well; Copy
 * and Download give it for a bug report.
 */
export const BoardLogPanel = ({
  about,
}: {
  about: Pick<LogFileAbout, "release" | "firmware">;
}) => {
  const { t } = useTranslation();
  const log = useBoardLogState();
  const empty = isLogEmpty(log);
  const scroller = useRef<HTMLDivElement>(null);
  /** False while the user has scrolled up to read: new lines then leave the view alone. */
  const stick = useRef(true);
  const wasOpen = useRef(log.open);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");

  useLayoutEffect(() => {
    // Opened (by the user, a flash starting or an error): start at the end.
    if (log.open && !wasOpen.current) stick.current = true;
    wasOpen.current = log.open;
    const element = scroller.current;
    if (element && stick.current) element.scrollTop = element.scrollHeight;
  }, [log.lines, log.pending, log.open]);

  // "Copied" goes after a moment; a failure stays until the next click.
  useEffect(() => {
    if (copy !== "copied") return;
    const timer = setTimeout(() => setCopy("idle"), 2000);
    return () => clearTimeout(timer);
  }, [copy]);

  const onScroll = () => {
    const element = scroller.current;
    if (!element) return;
    stick.current =
      element.scrollHeight - element.scrollTop - element.clientHeight <=
      STICK_PX;
  };

  const toggle = () => log.setOpen(!log.open);

  const copyLog = async () => {
    setCopy("idle");
    try {
      await navigator.clipboard.writeText(formatLogText(log));
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  };

  const download = () => {
    const now = new Date();
    saveTextFile(
      logFileName(now),
      buildLogFile(
        log,
        {
          ...about,
          site: window.location.origin,
          userAgent: navigator.userAgent,
        },
        now,
      ),
    );
  };

  return (
    <section
      id={BOARD_LOG_ID}
      tabIndex={-1}
      aria-labelledby="board-log-title"
      className="flex scroll-mt-4 flex-col gap-3 outline-none"
      data-testid="board-log"
      data-open={log.open && !empty}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <h2 id="board-log-title" className="text-xl font-semibold">
            {t("log.title")}
          </h2>
          {!empty && (
            <Button
              variant="ghost"
              size="sm"
              onClick={toggle}
              aria-expanded={log.open}
              aria-controls={LINES_ID}
            >
              <ChevronDownIcon
                aria-hidden
                className={cn("transition-transform", log.open && "rotate-180")}
              />
              {log.open ? t("log.hide") : t("log.show")}
            </Button>
          )}
        </div>
        {!empty && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void copyLog()}>
              {copy === "copied" ? (
                <CheckIcon aria-hidden />
              ) : (
                <CopyIcon aria-hidden />
              )}
              {copy === "copied" ? t("log.copied") : t("log.copy")}
            </Button>
            <Button variant="outline" size="sm" onClick={download}>
              <DownloadIcon aria-hidden />
              {t("log.download")}
            </Button>
            <Button variant="outline" size="sm" onClick={log.clear}>
              <EraserIcon aria-hidden />
              {t("log.clear")}
            </Button>
          </div>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {empty ? t("log.empty") : t("log.lead")}
      </p>
      <p role="status" className="sr-only">
        {copy === "copied" && t("log.copied")}
        {copy === "failed" && t("log.copyFailed")}
      </p>
      {copy === "failed" && (
        <p className="text-sm text-destructive" aria-hidden>
          {t("log.copyFailed")}
        </p>
      )}
      {!empty && (
        <div
          ref={scroller}
          id={LINES_ID}
          hidden={!log.open}
          role="log"
          aria-label={t("log.label")}
          // Not read out line by line: the flash's steps and result have
          // their own live regions; the log is there to look through.
          aria-live="off"
          // Scrollable: reachable by keyboard to scroll with the arrows.
          tabIndex={0}
          onScroll={onScroll}
          className="max-h-72 overflow-y-auto rounded-md border bg-muted/40 p-3 font-mono text-xs leading-relaxed focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:max-h-96"
          data-testid="board-log-lines"
        >
          {log.dropped > 0 && (
            <p className="text-muted-foreground">
              {t("log.dropped", { number: log.dropped, max: MAX_LOG_LINES })}
            </p>
          )}
          <ol>
            {log.lines.map((line) => (
              <li key={line.id} className="flex gap-3" data-level={line.level}>
                <time
                  dateTime={new Date(line.at).toISOString()}
                  className="shrink-0 text-muted-foreground tabular-nums"
                >
                  {formatLogTime(line.at)}
                </time>
                <span
                  className={cn(
                    "min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]",
                    line.level === "error" && "text-destructive",
                  )}
                >
                  {line.text}
                </span>
              </li>
            ))}
            {log.pending && (
              <li className="flex gap-3" data-level="pending">
                <time
                  dateTime={new Date(log.pending.at).toISOString()}
                  className="shrink-0 text-muted-foreground tabular-nums"
                >
                  {formatLogTime(log.pending.at)}
                </time>
                <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {maskMac(log.pending.text)}
                </span>
              </li>
            )}
          </ol>
        </div>
      )}
    </section>
  );
};
