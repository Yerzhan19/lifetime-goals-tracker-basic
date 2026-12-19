import { isVaultEnvelope, type VaultEnvelope } from './crypto';
import { toDateKey } from './date';

const STORAGE_KEY = 'ltgt-basic-vault-v1';

export function loadEnvelope(): VaultEnvelope | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const parsed: unknown = JSON.parse(stored);
    return isVaultEnvelope(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveEnvelope(envelope: VaultEnvelope): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
}

export function clearEnvelope(): void {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * Downloads the encrypted envelope. The exported file is safe to store in
 * cloud drives or email: it is useless without the passphrase.
 */
export function downloadEnvelope(envelope: VaultEnvelope): void {
  const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `lifetime-goals-backup-${toDateKey()}.ltgt.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Safari can cancel the download if the object URL is revoked immediately.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readEnvelopeFile(file: File): Promise<VaultEnvelope> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('That file is not a valid encrypted backup.');
  }
  if (!isVaultEnvelope(parsed)) {
    throw new Error('That file is not a valid encrypted backup.');
  }
  return parsed;
}
