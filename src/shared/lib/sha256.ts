import { toHex } from "./bytes.ts";

/**
 * SHA-256 of the bytes as lowercase hex. Web Crypto only exists in a secure
 * context (https or localhost), which flashing needs anyway.
 */
export const sha256Hex = async (data: Uint8Array): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", data as BufferSource);
  return toHex(new Uint8Array(digest));
};
