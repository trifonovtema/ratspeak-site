import type { ReactNode } from "react";

import { useTranslation } from "@/shared/config/i18n";
import { formatRadio } from "@/shared/lib/format.ts";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert.tsx";
import { Badge } from "@/shared/ui/badge.tsx";

import {
  boardFirmwareVersion,
  compareFirmwareBuild,
  type ReleaseBuild,
} from "../model/firmwareBuild.ts";
import type { BoardProbe } from "../model/probe.ts";
import { STANDARD_RADIO, type RadioSettings } from "../model/radio.ts";

const sameRadio = (a: RadioSettings, b: RadioSettings) =>
  a.frequencyHz === b.frequencyHz &&
  a.bandwidthHz === b.bandwidthHz &&
  a.spreadingFactor === b.spreadingFactor &&
  a.codingRate === b.codingRate &&
  a.txPowerDbm === b.txPowerDbm;

const Row = ({
  label,
  testId,
  children,
}: {
  label: string;
  testId: string;
  children: ReactNode;
}) => (
  <div className="contents">
    <dt className="text-muted-foreground">{label}</dt>
    <dd data-testid={testId} className="mb-1.5 sm:mb-0">
      {children}
    </dd>
  </div>
);

/**
 * What the connected board said about itself, compared with the release
 * the site offers (its app hash and our build's version).
 */
export const BoardCard = ({
  probe,
  release,
}: {
  probe: BoardProbe;
  release: ReleaseBuild;
}) => {
  const { t, language } = useTranslation();

  if (!probe.answered) {
    return (
      <Alert variant="warning" data-testid="board-card" data-answered="false">
        <AlertTitle>{t("board.noAnswer.title")}</AlertTitle>
        <AlertDescription>
          <p>{t("board.noAnswer.app")}</p>
          <p>{t("board.noAnswer.blank")}</p>
        </AlertDescription>
      </Alert>
    );
  }

  const hash = probe.runningHash;
  const version = boardFirmwareVersion(probe);
  const build = compareFirmwareBuild(probe, release);
  const checkStored =
    hash === null || probe.storedHash === null
      ? null
      : hash === probe.storedHash;
  const info = probe.deviceInfo;
  const radio = probe.radio;
  const radioSet = radio !== null && radio.frequencyHz !== 0;

  return (
    <div
      className="rounded-lg border p-4"
      data-testid="board-card"
      data-answered="true"
    >
      <dl className="grid grid-cols-1 gap-y-0.5 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4 sm:gap-y-1.5">
        <Row label={t("board.model")} testId="board-model">
          {probe.isHeltecV4 === true
            ? t("board.heltecV4")
            : probe.isHeltecV4 === false
              ? t("board.otherBoard", {
                  model: `0x${(probe.boardModel ?? 0).toString(16)}`,
                })
              : t("board.unknown")}
        </Row>
        <Row label={t("board.firmware")} testId="board-firmware">
          <span
            className="flex flex-wrap items-center gap-2"
            data-build={build.kind}
          >
            <span data-testid="board-firmware-version">
              {version ?? t("board.firmwareAnswers")}
            </span>
            {build.kind === "thisRelease" && (
              <Badge variant="secondary">{t("board.thisRelease")}</Badge>
            )}
            {build.kind === "olderBuild" && (
              <Badge variant="outline">
                {t("board.olderBuild", { release: build.release })}
              </Badge>
            )}
            {build.kind === "newerBuild" && (
              <Badge variant="outline">
                {t("board.newerBuild", { release: build.release })}
              </Badge>
            )}
            {build.kind === "otherBuild" && (
              <Badge variant="outline">{t("board.otherRelease")}</Badge>
            )}
            {build.kind === "notOurBuild" && (
              <Badge variant="outline">{t("board.notOurBuild")}</Badge>
            )}
          </span>
        </Row>
        <Row label={t("board.check")} testId="board-check">
          {checkStored === null
            ? t("board.unknown")
            : checkStored
              ? t("board.checkOk")
              : t("board.checkMissing")}
        </Row>
        <Row label={t("board.deviceInfo")} testId="board-device-info">
          {info === null
            ? t("board.unknown")
            : info.state === "valid"
              ? t("board.deviceInfoValid", {
                  serial: info.serial.toString(16).padStart(8, "0"),
                })
              : info.state === "missing"
                ? t("board.deviceInfoMissing")
                : t("board.deviceInfoInvalid")}
        </Row>
        <Row label={t("board.radio")} testId="board-radio">
          {radio === null
            ? t("board.unknown")
            : !radioSet
              ? t("board.radioNotSet")
              : t("board.radioValues", formatRadio(radio, language))}
          {radioSet && sameRadio(radio, STANDARD_RADIO) && (
            <Badge variant="secondary" className="ml-2">
              {t("board.radioStandard")}
            </Badge>
          )}
        </Row>
      </dl>
    </div>
  );
};
