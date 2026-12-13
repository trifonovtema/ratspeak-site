/** "Name: message" of anything thrown: the technical detail for logs and bug reports. */
export const errorMessage = (error: unknown): string =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);
