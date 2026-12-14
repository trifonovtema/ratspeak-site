/**
 * Whether a nav link to `to` is the current page, as react-router's
 * NavLink decided: the same path (any case), or a path below it unless
 * `end` is set.
 */
export const isActivePath = (current: string, to: string, end = false) => {
  const location = current.toLowerCase();
  const target = to.toLowerCase();
  if (location === target) return true;
  if (end) return false;
  const slash =
    target !== "/" && target.endsWith("/") ? target.length - 1 : target.length;
  return location.startsWith(target) && location.charAt(slash) === "/";
};
