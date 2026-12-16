import {
  BluetoothIcon,
  InfoIcon,
  MessagesSquareIcon,
  RadioTowerIcon,
} from "lucide-react";

import { useTranslation } from "@/shared/config/i18n";
import { AppRoutes, RoutePaths } from "@/shared/config/routes.ts";
import { useDocumentTitle } from "@/shared/lib/hooks/useDocumentTitle.ts";
import { Link } from "@/shared/lib/router";
import { Alert, AlertDescription } from "@/shared/ui/alert.tsx";
import { Button } from "@/shared/ui/button.tsx";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card.tsx";
import { PageHeader } from "@/shared/ui/PageHeader.tsx";

const HOW = [
  ["board", BluetoothIcon],
  ["relay", RadioTowerIcon],
  ["offline", MessagesSquareIcon],
] as const;

const HomePage = () => {
  const { t } = useTranslation();
  useDocumentTitle(t("app.name"), t("app.name"));
  return (
    <div className="flex flex-col gap-10">
      <PageHeader title={t("home.title")} lead={t("home.lead")}>
        <div className="mt-2 flex flex-wrap gap-3">
          <Button size="lg" asChild>
            <Link to={RoutePaths[AppRoutes.FLASH]}>{t("home.ctaFlash")}</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link to={RoutePaths[AppRoutes.DOWNLOADS]}>
              {t("home.ctaDownloads")}
            </Link>
          </Button>
        </div>
      </PageHeader>

      <Alert data-testid="home-unofficial">
        <InfoIcon aria-hidden />
        <AlertDescription>
          <p>{t("home.unofficial")}</p>
        </AlertDescription>
      </Alert>

      <section aria-labelledby="how-title" className="flex flex-col gap-4">
        <h2 id="how-title" className="text-2xl font-semibold">
          {t("home.howTitle")}
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {HOW.map(([key, Icon]) => (
            <li key={key}>
              <Card className="h-full">
                <CardHeader>
                  <Icon aria-hidden className="size-6 text-brand" />
                  <CardTitle>{t(`home.how.${key}.title`)}</CardTitle>
                  <CardDescription>{t(`home.how.${key}.text`)}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="steps-title" className="flex flex-col gap-4">
        <h2 id="steps-title" className="text-2xl font-semibold">
          {t("home.stepsTitle")}
        </h2>
        <ol className="flex list-decimal flex-col gap-2 pl-6">
          <li>
            <Link
              className="underline underline-offset-4"
              to={RoutePaths[AppRoutes.FLASH]}
            >
              {t("home.steps.flash")}
            </Link>
          </li>
          <li>
            <Link
              className="underline underline-offset-4"
              to={RoutePaths[AppRoutes.DOWNLOADS]}
            >
              {t("home.steps.app")}
            </Link>
          </li>
          <li>
            <Link
              className="underline underline-offset-4"
              to={RoutePaths[AppRoutes.NETWORK]}
            >
              {t("home.steps.network")}
            </Link>
          </li>
          <li>{t("home.steps.pair")}</li>
        </ol>
      </section>
    </div>
  );
};

export default HomePage;
