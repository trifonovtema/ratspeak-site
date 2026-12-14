import { useTranslation } from "@/shared/config/i18n";

export const AppFooter = () => {
  const { t } = useTranslation();
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-6 text-xs text-muted-foreground">
        <p data-testid="unofficial-notice">{t("footer.unofficial")}</p>
        <p>{t("footer.licenses")}</p>
      </div>
    </footer>
  );
};
