import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert.tsx";
import { Badge } from "@/shared/ui/badge.tsx";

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
 * the site offers (`releaseAppHash`, the app's SHA-256).
 */
export const BoardCard = ({
  probe,
  releaseAppHash,
}: {
  probe: BoardProbe;
  releaseAppHash: string | null;
}) => {
  const { t } = useTranslation();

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
  const firmwareMatch =
    hash === null || releaseAppHash === null
      ? "unknown"
      : hash === releaseAppHash.toLowerCase()
        ? "this"
        : "other";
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
          <span className="flex flex-wrap items-center gap-2">
            {probe.firmware
              ? t("board.firmwareVersion", {
                  version: probe.firmware.version,
                })
              : t("board.firmwareAnswers")}
            {firmwareMatch === "this" && (
              <Badge variant="secondary">{t("board.thisRelease")}</Badge>
            )}
            {firmwareMatch === "other" && (
              <Badge variant="outline">{t("board.otherRelease")}</Badge>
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
              : t("board.radioValues", {
                  frequency: radio.frequencyHz / 1e6,
                  bandwidth: radio.bandwidthHz / 1e3,
                  sf: radio.spreadingFactor,
                  cr: radio.codingRate,
                  power: radio.txPowerDbm,
                })}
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
