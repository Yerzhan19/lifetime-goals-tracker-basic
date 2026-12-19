/**
 * Local vault cryptography.
 *
 * - The passphrase is never stored. A random 16-byte salt and 600k PBKDF2
 *   (SHA-256) iterations derive a non-extractable AES-GCM 256-bit key.
 * - The JSON payload is encrypted with a fresh 12-byte IV on every save.
 * - Only the ciphertext envelope is written to localStorage or exported.
 * - AES-GCM authenticates the ciphertext, so a failed decrypt (wrong
 *   passphrase or tampered file) throws WrongPassphraseError.
 *
 * Consequence: losing the passphrase means the data cannot be recovered by
 * anyone, including the site owner. There is deliberately no recovery path.
 */

const VAULT_VERSION = 1;
const PBKDF2_ITERATIONS = 600_000;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 2_000_000;

export const MIN_PASSPHRASE_LENGTH = 8;

export interface VaultEnvelope {
  version: typeof VAULT_VERSION;
  kdf: {
    name: 'PBKDF2';
    hash: 'SHA-256';
    iterations: number;
    salt: string;
  };
  cipher: {
    name: 'AES-GCM';
    iv: string;
  };
  /** Base64 AES-GCM ciphertext of the UTF-8 JSON payload. */
  data: string;
}

export class WrongPassphraseError extends Error {
  constructor() {
    super('Could not decrypt the vault. Check the passphrase or backup file.');
    this.name = 'WrongPassphraseError';
  }
}

function getCrypto(): Crypto {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error(
      'Web Crypto is unavailable. Use a modern browser over HTTPS (or localhost) to open this app.',
    );
  }
  return crypto;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number = PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const webCrypto = getCrypto();
  // NFKC keeps visually identical passphrases stable across input methods.
  const material = await webCrypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase.normalize('NFKC')),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return webCrypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptWithKey(
  key: CryptoKey,
  payload: unknown,
): Promise<{ iv: string; data: string }> {
  const webCrypto = getCrypto();
  const iv = webCrypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const ciphertext = await webCrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return { iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(ciphertext)) };
}

export async function decryptWithKey(key: CryptoKey, envelope: VaultEnvelope): Promise<unknown> {
  const webCrypto = getCrypto();
  try {
    const plaintext = await webCrypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(envelope.cipher.iv) },
      key,
      base64ToBytes(envelope.data),
    );
    return JSON.parse(new TextDecoder().decode(plaintext));
  } catch {
    throw new WrongPassphraseError();
  }
}

/**
 * Serializes the same salt/iterations into the envelope but with a new IV and
 * ciphertext, so every save is a distinct ciphertext under one derived key.
 */
export async function reencryptVault(
  key: CryptoKey,
  envelope: VaultEnvelope,
  payload: unknown,
): Promise<VaultEnvelope> {
  const { iv, data } = await encryptWithKey(key, payload);
  return {
    ...envelope,
    cipher: { name: 'AES-GCM', iv },
    data,
  };
}

export async function createVault(
  passphrase: string,
  payload: unknown,
): Promise<{ key: CryptoKey; envelope: VaultEnvelope }> {
  const salt = getCrypto().getRandomValues(new Uint8Array(SALT_LENGTH));
  const key = await deriveKey(passphrase, salt, PBKDF2_ITERATIONS);
  const { iv, data } = await encryptWithKey(key, payload);
  return {
    key,
    envelope: {
      version: VAULT_VERSION,
      kdf: {
        name: 'PBKDF2',
        hash: 'SHA-256',
        iterations: PBKDF2_ITERATIONS,
        salt: bytesToBase64(salt),
      },
      cipher: { name: 'AES-GCM', iv },
      data,
    },
  };
}

export async function openVault(
  passphrase: string,
  envelope: VaultEnvelope,
): Promise<{ key: CryptoKey; payload: unknown }> {
  const salt = base64ToBytes(envelope.kdf.salt);
  const key = await deriveKey(passphrase, salt, envelope.kdf.iterations);
  const payload = await decryptWithKey(key, envelope);
  return { key, payload };
}

export function isVaultEnvelope(value: unknown): value is VaultEnvelope {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  const kdf = record.kdf as Record<string, unknown> | undefined;
  const cipher = record.cipher as Record<string, unknown> | undefined;
  if (record.version !== VAULT_VERSION) return false;
  if (!kdf || kdf.name !== 'PBKDF2' || kdf.hash !== 'SHA-256') return false;
  if (typeof kdf.salt !== 'string' || kdf.salt.length === 0) return false;
  if (
    typeof kdf.iterations !== 'number' ||
    !Number.isInteger(kdf.iterations) ||
    kdf.iterations < MIN_ITERATIONS ||
    kdf.iterations > MAX_ITERATIONS
  ) {
    return false;
  }
  if (!cipher || cipher.name !== 'AES-GCM' || typeof cipher.iv !== 'string') return false;
  if (typeof record.data !== 'string' || record.data.length === 0) return false;
  try {
    if (base64ToBytes(kdf.salt).length < SALT_LENGTH) return false;
    if (base64ToBytes(cipher.iv).length !== IV_LENGTH) return false;
  } catch {
    return false;
  }
  return true;
}
