import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  InboxIcon,
  MapIcon,
  RefreshCwIcon,
  ServerIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { png, svg } from "virtual:network-setup-qr";

import { useTranslation } from "@/shared/config/i18n";
import { NETWORK_SETUP_CODE } from "@/shared/config/networkSetup.ts";
import { AppRoutes, RoutePaths } from "@/shared/config/routes.ts";
import { useDocumentTitle } from "@/shared/lib/hooks/useDocumentTitle.ts";
import { Link } from "@/shared/lib/router";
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
import { HashValue } from "@/shared/ui/HashValue.tsx";
import { PageHeader } from "@/shared/ui/PageHeader.tsx";

import { decodeSetupCode } from "../model/setupCode.ts";

// The page lists what the code holds by reading the code itself.
const SETTINGS = decodeSetupCode(NETWORK_SETUP_CODE);

const SettingRow = ({
  icon,
  title,
  value,
  children,
}: {
  icon: ReactNode;
  title: string;
  value?: ReactNode;
  children: ReactNode;
}) => (
  <li className="flex gap-3">
    <span className="mt-0.5 text-brand [&_svg]:size-5">{icon}</span>
    <div className="flex min-w-0 flex-col gap-1">
      <p className="font-medium">{title}</p>
      {value}
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  </li>
);

const CopyLink = () => {
  const { t } = useTranslation();
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");

  // "Copied" goes after a moment; a failure stays until the next click.
  useEffect(() => {
    if (copy !== "copied") return;
    const timer = setTimeout(() => setCopy("idle"), 2000);
    return () => clearTimeout(timer);
  }, [copy]);

  const copyLink = async () => {
    setCopy("idle");
    try {
      await navigator.clipboard.writeText(NETWORK_SETUP_CODE);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  };

  return (
    <>
      <Button
        variant="outline"
        className="w-full"
        onClick={() => void copyLink()}
      >
        {copy === "copied" ? (
          <CheckIcon aria-hidden />
        ) : (
          <CopyIcon aria-hidden />
        )}
        {copy === "copied" ? t("network.code.copied") : t("network.code.copy")}
      </Button>
      <p role="status" className="sr-only">
        {copy === "copied" && t("network.code.copied")}
        {copy === "failed" && t("network.code.copyFailed")}
      </p>
      {copy === "failed" && (
        <p className="text-sm text-destructive" aria-hidden>
          {t("network.code.copyFailed")}
        </p>
      )}
    </>
  );
};

const NetworkPage = () => {
  const { t } = useTranslation();
  useDocumentTitle(t("network.title"), t("app.name"));
  const { servers, inbox, keepTrying, map, raw } = SETTINGS;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t("network.title")} lead={t("network.lead")} />

      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <Card data-testid="network-code">
          <CardHeader>
            <CardTitle>{t("network.code.title")}</CardTitle>
            <CardDescription>{t("network.code.text")}</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <img
              src={svg}
              alt={t("network.code.qrAlt")}
              width={288}
              height={288}
              className="aspect-square w-full max-w-72 rounded-lg border bg-white"
            />
          </CardContent>
          <CardFooter layout="column">
            <Button className="w-full" asChild>
              <a href={NETWORK_SETUP_CODE}>
                <SmartphoneIcon aria-hidden />
                {t("network.code.open")}
              </a>
            </Button>
            <CopyLink />
            <Button variant="outline" className="w-full" asChild>
              <a href={png} download="ratspeak-setup.png">
                <DownloadIcon aria-hidden />
                {t("network.code.save")}
              </a>
            </Button>
          </CardFooter>
        </Card>

        <Card data-testid="network-contents">
          <CardHeader>
            <CardTitle id="network-contents-title">
              {t("network.contents.title")}
            </CardTitle>
            <CardDescription>{t("network.contents.lead")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <ul
              className="flex flex-col gap-5"
              aria-labelledby="network-contents-title"
            >
              {servers.map((server) => (
                <SettingRow
                  key={`${server.host}:${server.port}`}
                  icon={<ServerIcon aria-hidden />}
                  title={
                    server.name
                      ? t("network.contents.server", { name: server.name })
                      : t("network.contents.serverUnnamed")
                  }
                  value={
                    <HashValue
                      value={`${server.host}:${server.port}`}
                      className="text-sm text-foreground"
                    />
                  }
                >
                  {t("network.contents.serverText")}
                  {server.privateNetwork &&
                    ` ${t("network.contents.privateNetwork")}`}
                </SettingRow>
              ))}
              {inbox && (
                <SettingRow
                  icon={<InboxIcon aria-hidden />}
                  title={
                    inbox.mode === "auto"
                      ? t("network.contents.inboxAuto")
                      : inbox.name
                        ? t("network.contents.inbox", { name: inbox.name })
                        : t("network.contents.inboxUnnamed")
                  }
                  value={
                    inbox.mode === "manual" && <HashValue value={inbox.node} />
                  }
                >
                  {t("network.contents.inboxText")}
                </SettingRow>
              )}
              {keepTrying !== null && (
                <SettingRow
                  icon={<RefreshCwIcon aria-hidden />}
                  title={t(
                    keepTrying
                      ? "network.contents.keepTryingOn"
                      : "network.contents.keepTryingOff",
                  )}
                >
                  {t("network.contents.keepTryingText")}
                </SettingRow>
              )}
              {map !== null && (
                <SettingRow
                  icon={<MapIcon aria-hidden />}
                  title={t(
                    map ? "network.contents.mapOn" : "network.contents.mapOff",
                  )}
                >
                  {t("network.contents.mapText")}
                </SettingRow>
              )}
            </ul>

            <Alert data-testid="network-privacy">
              <ShieldCheckIcon aria-hidden />
              <AlertDescription>
                <p>{t("network.contents.privacy")}</p>
              </AlertDescription>
            </Alert>

            <details className="group text-sm">
              <summary className="cursor-pointer font-medium underline-offset-4 hover:underline">
                {t("network.contents.raw")}
              </summary>
              <div className="mt-3 flex flex-col gap-2">
                <p className="text-muted-foreground">
                  {t("network.contents.rawText")}
                </p>
                <HashValue value={NETWORK_SETUP_CODE} />
                <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">
                  {/* A private network's password stays hidden, as in the app. */}
                  {JSON.stringify(
                    raw,
                    (key: string, value: unknown) =>
                      key === "ip" ? "•••" : value,
                    2,
                  )}
                </pre>
              </div>
            </details>
          </CardContent>
        </Card>
      </div>

      <section
        aria-labelledby="network-apply-title"
        className="flex flex-col gap-4"
      >
        <h2 id="network-apply-title" className="text-2xl font-semibold">
          {t("network.apply.title")}
        </h2>
        <ol className="flex max-w-3xl list-decimal flex-col gap-3 pl-6">
          <li>
            <Link
              className="underline underline-offset-4"
              to={RoutePaths[AppRoutes.DOWNLOADS]}
            >
              {t("network.apply.install")}
            </Link>
          </li>
          <li>
            {t("network.apply.open")}
            <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
              <li>{t("network.apply.openLink")}</li>
              <li>{t("network.apply.openScan")}</li>
              <li>{t("network.apply.openFile")}</li>
            </ul>
          </li>
          <li>{t("network.apply.review")}</li>
          <li>{t("network.apply.done")}</li>
        </ol>
      </section>
    </div>
  );
};

export default NetworkPage;
