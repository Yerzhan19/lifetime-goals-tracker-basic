import { useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import { ghostButton, inputClass, labelClass, primaryButton } from './ui';

interface BackupModalProps {
  onClose: () => void;
  onExport: () => void;
  onImport: (file: File, passphrase: string) => Promise<void>;
}

export function BackupModal({ onClose, onExport, onImport }: BackupModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file || !passphrase) return;
    setBusy(true);
    setError(null);
    try {
      await onImport(file, passphrase);
    } catch (importError) {
      setError(
        importError instanceof Error ? importError.message : 'The backup could not be restored.',
      );
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Encrypted backup"
      description="Backups are ciphertext. They are useless without the passphrase used to create them."
      onClose={onClose}
    >
      <div className="space-y-5">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-sm font-medium text-white">Download a backup</p>
          <p className="mt-1 text-xs text-slate-400">
            Saves a JSON file encrypted with the passphrase that unlocks this vault. Store it
            anywhere; only someone with the passphrase can read it.
          </p>
          <button type="button" className={`${ghostButton} mt-3`} onClick={onExport}>
            Download backup
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 border-t border-white/10 pt-5">
          <p className="text-sm font-medium text-white">Restore from a backup</p>
          <p className="text-xs text-slate-400">
            Restoring replaces the vault stored in this browser. The backup's own passphrase is
            required, even if it differs from the current one.
          </p>

          <div>
            <label htmlFor="backup-file" className={labelClass}>
              Backup file
            </label>
            <input
              id="backup-file"
              type="file"
              accept=".json,application/json"
              className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:font-medium file:text-white hover:file:bg-white/20"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setError(null);
              }}
            />
          </div>

          <div>
            <label htmlFor="backup-passphrase" className={labelClass}>
              Backup passphrase
            </label>
            <input
              id="backup-passphrase"
              type="password"
              className={inputClass}
              value={passphrase}
              onChange={(event) => setPassphrase(event.target.value)}
              autoComplete="off"
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className={`${primaryButton} w-full`}
            disabled={busy || !file || !passphrase}
          >
            {busy ? 'Restoring…' : 'Restore and replace local data'}
          </button>
        </form>
      </div>
    </Modal>
  );
}
