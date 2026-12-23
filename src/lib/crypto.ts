import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function getEncryptionKey(): Buffer {
  const rawHex = process.env.TEMP_PASSWORD_ENCRYPTION_KEY;
  if (!rawHex || rawHex.length !== 64) {
    throw new Error(
      "TEMP_PASSWORD_ENCRYPTION_KEY must be a 64-char hex string (32 bytes). Generate one with crypto.randomBytes(32).toString('hex')."
    );
  }
  return Buffer.from(rawHex, "hex");
}

/**
 * Encrypts a temporary employee password (owner-visible until employee changes it).
 * Server-only — never import in client components.
 */
export function encryptTempPassword(plainPassword: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainPassword, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptTempPassword(payload: string): string | null {
  try {
    const key = getEncryptionKey();
    const parts = payload.split(":");
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Generates an easy-to-type yet reasonably strong 8-char temporary password
 * avoiding ambiguous characters (0/O, 1/l/I).
 */
export function generateTempPassword(length = 8): string {
  const charset = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += charset[bytes[i] % charset.length];
  }
  return out;
}
