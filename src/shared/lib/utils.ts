import { clsx, type ClassValue } from "clsx";

/**
 * Joins class names. No tailwind-merge: a component's own classes and the
 * ones a caller adds must not set the same property (pick a variant
 * instead), so nothing needs resolving at runtime.
 */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}
