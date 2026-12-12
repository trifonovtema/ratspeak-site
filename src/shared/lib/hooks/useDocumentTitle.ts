import { useEffect } from "react";

/** "<page> · Ratspeak LoRa" while the page is shown. */
export const useDocumentTitle = (title: string, siteName: string) => {
  useEffect(() => {
    document.title = title === siteName ? siteName : `${title} · ${siteName}`;
  }, [title, siteName]);
};
