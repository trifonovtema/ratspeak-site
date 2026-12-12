import { MonitorSmartphoneIcon, UsbIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { BoardToolsPanel } from "@/features/BoardTools";
import { FlashPanel } from "@/features/FlashFirmware";
import { ReleaseStatus, useRelease } from "@/entities/Release";
import { getFlashSupport } from "@/shared/lib/browser";
import { useDevices } from "@/shared/lib/device";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card.tsx";

const BrowserGate = () => {
  const { t } = useTranslation();
  const devices = useDevices();
  const support = getFlashSupport({
    hasWebSerial: devices.serial !== null,
    isSecureContext: window.isSecureContext,
    userAgent: navigator.userAgent,
  });
  if (support.supported) return null;
  const reason = {
    "insecure-context": t("flash.support.insecureContext"),
    mobile: t("flash.support.mobile"),
    "no-web-serial": t("flash.support.noWebSerial"),
  }[support.reason];
  return (
    <Alert
      variant="destructive"
      data-testid="flash-unsupported"
      data-reason={support.reason}
    >
      <MonitorSmartphoneIcon aria-hidden />
      <AlertTitle>{t("flash.support.title")}</AlertTitle>
      <AlertDescription>
        {support.reason === "no-web-serial" && (
          <p>{t(`flash.support.browser.${support.browser}`)}</p>
        )}
        <p>{reason}</p>
      </AlertDescription>
    </Alert>
  );
};

/** Everything on the Flash page below its header. */
export const FlashWizard = () => {
  const { t } = useTranslation();
  const devices = useDevices();
  const release = useRelease();
  const supported = getFlashSupport({
    hasWebSerial: devices.serial !== null,
    isSecureContext: window.isSecureContext,
    userAgent: navigator.userAgent,
  }).supported;
  const firmware =
    release.status === "ready" ? release.manifest.firmware : null;

  return (
    <div className="flex flex-col gap-8">
      <BrowserGate />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UsbIcon aria-hidden className="size-5 text-brand" />
            {t("flash.before.title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
            <li>{t("flash.before.cable")}</li>
            <li>{t("flash.before.app")}</li>
            <li>{t("flash.before.programs")}</li>
            <li>{t("flash.before.picker")}</li>
          </ul>
        </CardContent>
      </Card>

      <section
        aria-labelledby="flash-release-title"
        className="flex flex-col gap-4"
      >
        <h2 id="flash-release-title" className="sr-only">
          {t("flash.release.title")}
        </h2>
        <ReleaseStatus state={release} />
        {release.status === "ready" && !firmware && (
          <Alert>
            <AlertDescription>
              <p>{t("flash.release.noFirmware")}</p>
            </AlertDescription>
          </Alert>
        )}
        {release.status === "ready" && firmware && (
          <>
            <p
              className="text-sm text-muted-foreground"
              data-testid="firmware-version"
            >
              {t("flash.release.details", {
                version: firmware.version,
                commit: firmware.commit.slice(0, 7),
                release: release.manifest.version,
              })}
            </p>
            {supported && <FlashPanel firmware={firmware} />}
          </>
        )}
      </section>

      {supported && <BoardToolsPanel />}
    </div>
  );
};
