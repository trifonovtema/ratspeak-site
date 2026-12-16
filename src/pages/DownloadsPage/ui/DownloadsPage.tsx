import {
  AppleIcon,
  DownloadIcon,
  FileCodeIcon,
  QrCodeIcon,
  ScaleIcon,
  SmartphoneIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import {
  AssetDetails,
  ReleaseStatus,
  useRelease,
  type AppPlatform,
  type ReleaseManifest,
} from "@/entities/Release";
import { useTranslation } from "@/shared/config/i18n";
import { AppRoutes, RoutePaths } from "@/shared/config/routes.ts";
import { formatDate } from "@/shared/lib/format.ts";
import { useDocumentTitle } from "@/shared/lib/hooks/useDocumentTitle.ts";
import { Link } from "@/shared/lib/router";
import { Alert, AlertDescription } from "@/shared/ui/alert.tsx";
import { Badge } from "@/shared/ui/badge.tsx";
import { Button } from "@/shared/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card.tsx";
import { PageHeader } from "@/shared/ui/PageHeader.tsx";

const AppCard = ({
  manifest,
  platform,
  icon,
  title,
  button,
  children,
}: {
  manifest: ReleaseManifest | null;
  platform: AppPlatform;
  icon: ReactNode;
  title: string;
  button: string;
  children: ReactNode;
}) => {
  const { t } = useTranslation();
  const app = manifest?.apps.find(
    (candidate) => candidate.platform === platform,
  );
  return (
    <Card data-testid={`download-${platform}`}>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {icon}
          {title}
          {app && (
            <Badge variant="outline">
              {t("common.version", {
                version: app.forkVersion ?? app.version,
              })}
            </Badge>
          )}
          {app?.variant === "debug" && (
            <Badge variant="secondary">{t("common.debugBuild")}</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {children}
      </CardContent>
      <CardFooter layout="column">
        {app ? (
          <>
            <Button asChild>
              <a href={app.url} download>
                <DownloadIcon aria-hidden />
                {button}
              </a>
            </Button>
            <AssetDetails asset={app} />
          </>
        ) : (
          manifest && (
            <p className="text-sm text-muted-foreground">
              {t("downloads.missing")}
            </p>
          )
        )}
      </CardFooter>
    </Card>
  );
};

const DownloadsPage = () => {
  const { t, language } = useTranslation();
  useDocumentTitle(t("downloads.title"), t("app.name"));
  const release = useRelease();
  const manifest = release.status === "ready" ? release.manifest : null;
  const license = manifest?.notices[0];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t("downloads.title")} lead={t("downloads.lead")}>
        {manifest && (
          <p className="text-sm text-muted-foreground">
            {manifest.version} ·{" "}
            {manifest.firmware && (
              <span data-testid="downloads-firmware-version">
                {t("downloads.firmwareVersion", {
                  version:
                    manifest.firmware.forkVersion ?? manifest.firmware.version,
                })}{" "}
                ·{" "}
              </span>
            )}
            {t("common.released", {
              date: formatDate(manifest.date, language),
            })}
          </p>
        )}
      </PageHeader>
      <ReleaseStatus state={release} />
      <p className="text-sm text-muted-foreground">
        {t("downloads.githubNote")}
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <AppCard
          manifest={manifest}
          platform="android"
          icon={<SmartphoneIcon aria-hidden className="size-5 text-brand" />}
          title={t("downloads.android.title")}
          button={t("downloads.android.button")}
        >
          <p>{t("downloads.android.install")}</p>
          <p className="text-muted-foreground">
            {t("downloads.android.sideBySide")}
          </p>
        </AppCard>

        <AppCard
          manifest={manifest}
          platform="macos"
          icon={<AppleIcon aria-hidden className="size-5 text-brand" />}
          title={t("downloads.macos.title")}
          button={t("downloads.macos.button")}
        >
          <p>{t("downloads.macos.install")}</p>
          <ol className="flex list-decimal flex-col gap-1 pl-5">
            <li>{t("downloads.macos.gatekeeper.step1")}</li>
            <li>{t("downloads.macos.gatekeeper.step2")}</li>
            <li>{t("downloads.macos.gatekeeper.step3")}</li>
          </ol>
          <p className="text-muted-foreground">
            {t("downloads.macos.bluetooth")}
          </p>
          <p className="text-muted-foreground">
            {t("downloads.macos.appleSilicon")}
          </p>
        </AppCard>

        <Card data-testid="download-ios">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              <SmartphoneIcon
                aria-hidden
                className="size-5 text-muted-foreground"
              />
              {t("downloads.ios.title")}
              <Badge variant="secondary">{t("downloads.ios.status")}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            <p>{t("downloads.ios.text")}</p>
          </CardContent>
        </Card>

        <Card data-testid="download-source">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCodeIcon aria-hidden className="size-5 text-brand" />
              {t("downloads.firmware.title")}
            </CardTitle>
            <CardDescription>{t("downloads.firmware.text")}</CardDescription>
          </CardHeader>
          {manifest?.firmware && (
            <CardFooter layout="column">
              <Button variant="outline" asChild>
                <a href={manifest.firmware.source.url} download>
                  <DownloadIcon aria-hidden />
                  {t("downloads.firmware.button")}
                </a>
              </Button>
              <p className="text-xs text-muted-foreground">
                {t("downloads.firmware.commit", {
                  commit: manifest.firmware.commit,
                })}
              </p>
              <AssetDetails asset={manifest.firmware.source} />
            </CardFooter>
          )}
        </Card>
      </div>

      <Alert data-testid="downloads-join">
        <QrCodeIcon aria-hidden />
        <AlertDescription>
          <p>
            {t("downloads.afterInstall")}{" "}
            <Link
              className="font-medium underline underline-offset-4"
              to={RoutePaths[AppRoutes.NETWORK]}
            >
              {t("downloads.afterInstallLink")}
            </Link>
          </p>
        </AlertDescription>
      </Alert>

      <Card data-testid="download-license">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScaleIcon aria-hidden className="size-5 text-brand" />
            {t("downloads.license.title")}
          </CardTitle>
          <CardDescription>{t("downloads.license.text")}</CardDescription>
        </CardHeader>
        {license && (
          <CardFooter>
            <Button variant="outline" asChild>
              <a href={license.url}>{t("downloads.license.button")}</a>
            </Button>
          </CardFooter>
        )}
      </Card>
    </div>
  );
};

export default DownloadsPage;
