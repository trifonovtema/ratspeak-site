import { useTranslation } from "@/shared/config/i18n";
import { useDocumentTitle } from "@/shared/lib/hooks/useDocumentTitle.ts";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/shared/ui/accordion.tsx";
import { PageHeader } from "@/shared/ui/PageHeader.tsx";

const QUESTIONS = [
  "browsers",
  "modes",
  "bootMode",
  "silent",
  "hash",
  "deviceInfo",
  "radio",
  "legal",
  "pairing",
  "settings",
  "wifi",
  "privacy",
] as const;

const HelpPage = () => {
  const { t } = useTranslation();
  useDocumentTitle(t("help.title"), t("app.name"));
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t("help.title")} lead={t("help.lead")} />
      <Accordion type="multiple" className="rounded-lg border px-4">
        {QUESTIONS.map((key) => (
          <AccordionItem key={key} value={key} id={key}>
            <AccordionTrigger>{t(`help.faq.${key}.q`)}</AccordionTrigger>
            <AccordionContent>{t(`help.faq.${key}.a`)}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
};

export default HelpPage;
