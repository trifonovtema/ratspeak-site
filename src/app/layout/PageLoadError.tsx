import { useTranslation } from "@/shared/config/i18n";
import { useDocumentTitle } from "@/shared/lib/hooks/useDocumentTitle.ts";

/**
 * In place of a page whose code would not load (a deploy replaced the
 * site's files while the tab was open, or the connection dropped). Plain
 * markup: it must not need another chunk itself.
 */
export const PageLoadError = () => {
  const { t } = useTranslation();
  useDocumentTitle(t("app.pageFailed.title"), t("app.name"));
  return (
    <div role="alert" className="flex flex-col gap-3" data-testid="page-failed">
      <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        {t("app.pageFailed.title")}
      </h1>
      <p className="max-w-3xl text-lg text-pretty text-muted-foreground">
        {t("app.pageFailed.text")}
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-2 inline-flex h-10 cursor-pointer items-center self-start rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {t("app.pageFailed.reload")}
      </button>
    </div>
  );
};
