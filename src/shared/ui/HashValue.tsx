import { cn } from "@/shared/lib/utils.ts";

/** A long hex digest that wraps instead of overflowing on phones. */
export const HashValue = ({
  value,
  className,
}: {
  value: string;
  className?: string;
}) => (
  <code
    className={cn(
      "font-mono text-xs break-all text-muted-foreground select-all",
      className,
    )}
  >
    {value}
  </code>
);
