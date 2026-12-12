import type { ReactNode } from "react";

/** The one h1 of a page with its lead paragraph. */
export const PageHeader = ({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children?: ReactNode;
}) => (
  <header className="flex flex-col gap-3">
    <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
      {title}
    </h1>
    {lead && (
      <p className="max-w-3xl text-lg text-pretty text-muted-foreground">
        {lead}
      </p>
    )}
    {children}
  </header>
);
