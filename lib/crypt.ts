// Optional password protection for backup files (AES-GCM, key from PBKDF2).
// File layout: "DARZIENC1" | 16 bytes salt | 12 bytes iv | ciphertext.

const MAGIC = new TextEncoder().encode("DARZIENC1");
const ITER = 200_000;
export const MIN_BACKUP_PW = 6;

async function key(password: string, salt: Uint8Array, usage: "encrypt" | "decrypt") {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: ITER },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    [usage],
  );
}

export async function isEncryptedBackup(file: Blob): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, MAGIC.length).arrayBuffer());
  return head.length === MAGIC.length && MAGIC.every((b, i) => head[i] === b);
}

export async function encryptBackup(plain: Blob, password: string): Promise<Blob> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await key(password, salt, "encrypt");
  const body = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, k, await plain.arrayBuffer());
  return new Blob([MAGIC as BlobPart, salt as BlobPart, iv as BlobPart, body], { type: "application/octet-stream" });
}

/** Throws Error("password") when none was given and Error("wrong password") when it does not fit. */
export async function decryptBackup(file: Blob, password?: string): Promise<string> {
  if (!password) throw new Error("password");
  const all = new Uint8Array(await file.arrayBuffer());
  const salt = all.slice(MAGIC.length, MAGIC.length + 16);
  const iv = all.slice(MAGIC.length + 16, MAGIC.length + 28);
  const body = all.slice(MAGIC.length + 28);
  try {
    const k = await key(password, salt, "decrypt");
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv as BufferSource }, k, body));
  } catch {
    throw new Error("wrong password");
  }
}
