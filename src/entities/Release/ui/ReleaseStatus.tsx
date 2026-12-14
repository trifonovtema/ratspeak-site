import { LoaderCircleIcon } from "lucide-react";

import { useTranslation } from "@/shared/config/i18n";
import { Alert, AlertDescription } from "@/shared/ui/alert.tsx";

import type { ReleaseState } from "../model/useRelease.ts";

/** What to show while the release is not ready; null once it is. */
export const ReleaseStatus = ({ state }: { state: ReleaseState }) => {
  const { t } = useTranslation();
  if (state.status === "loading") {
    return (
      <p
        className="flex items-center gap-2 text-sm text-muted-foreground"
        role="status"
      >
        <LoaderCircleIcon aria-hidden className="size-4 animate-spin" />
        {t("common.loading")}
      </p>
    );
  }
  if (state.status === "missing") {
    return (
      <Alert>
        <AlertDescription>
          <p>{t("common.releaseMissing")}</p>
        </AlertDescription>
      </Alert>
    );
  }
  if (state.status === "error") {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          <p>{t("common.releaseError", { message: state.message })}</p>
        </AlertDescription>
      </Alert>
    );
  }
  return null;
};
