import { useTranslation } from "@/shared/config/i18n";
import { formatBytes } from "@/shared/lib/format.ts";
import { HashValue } from "@/shared/ui/HashValue.tsx";

import type { ReleaseAsset } from "../model/types.ts";

/** File name, size and SHA-256 of a downloadable file. */
export const AssetDetails = ({ asset }: { asset: ReleaseAsset }) => {
  const { t, language } = useTranslation();
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
      <dt className="text-muted-foreground">{t("common.size")}</dt>
      <dd>
        {asset.name}, {formatBytes(asset.size, language)}
      </dd>
      <dt className="text-muted-foreground">{t("common.sha256")}</dt>
      <dd>
        <HashValue value={asset.sha256} />
      </dd>
      {asset.mirror && (
        <dd className="col-span-2">
          <a
            href={asset.mirror}
            className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {t("common.mirror")}
          </a>
        </dd>
      )}
    </dl>
  );
};
