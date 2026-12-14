import { FlashWizard } from "@/widgets/FlashWizard";
import { useTranslation } from "@/shared/config/i18n";
import { useDocumentTitle } from "@/shared/lib/hooks/useDocumentTitle.ts";
import { PageHeader } from "@/shared/ui/PageHeader.tsx";

const FlashPage = () => {
  const { t } = useTranslation();
  useDocumentTitle(t("flash.title"), t("app.name"));
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t("flash.title")} lead={t("flash.lead")} />
      <FlashWizard />
    </div>
  );
};

export default FlashPage;
