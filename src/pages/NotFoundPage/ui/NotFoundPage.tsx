import { useTranslation } from "@/shared/config/i18n";
import { AppRoutes, RoutePaths } from "@/shared/config/routes.ts";
import { useDocumentTitle } from "@/shared/lib/hooks/useDocumentTitle.ts";
import { Link } from "@/shared/lib/router";
import { Button } from "@/shared/ui/button.tsx";
import { PageHeader } from "@/shared/ui/PageHeader.tsx";

const NotFoundPage = () => {
  const { t } = useTranslation();
  useDocumentTitle(t("notFound.title"), t("app.name"));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("notFound.title")} lead={t("notFound.text")} />
      <Button asChild className="self-start">
        <Link to={RoutePaths[AppRoutes.HOME]}>{t("notFound.home")}</Link>
      </Button>
    </div>
  );
};

export default NotFoundPage;
