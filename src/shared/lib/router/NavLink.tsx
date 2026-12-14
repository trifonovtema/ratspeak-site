import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";

import { isActivePath } from "./isActivePath.ts";

/** A Link that knows whether it is the current page (aria-current="page"). */
export const NavLink = ({
  to,
  end = false,
  className,
  children,
}: {
  to: string;
  end?: boolean;
  className: (state: { isActive: boolean }) => string;
  children: ReactNode;
}) => {
  const [location] = useLocation();
  const isActive = isActivePath(location, to, end);
  return (
    <Link
      to={to}
      aria-current={isActive ? "page" : undefined}
      className={className({ isActive })}
    >
      {children}
    </Link>
  );
};
