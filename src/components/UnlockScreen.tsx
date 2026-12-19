import { useState, type FormEvent } from 'react';
import { MIN_PASSPHRASE_LENGTH } from '../lib/crypto';
import { inputClass, labelClass, primaryButton } from './ui';

interface UnlockScreenProps {
  mode: 'setup' | 'unlock';
  busy: boolean;
  error: string | null;
  onSubmit: (passphrase: string, nickname?: string) => void;
}

export function UnlockScreen({ mode, busy, error, onSubmit }: UnlockScreenProps) {
  const isSetup = mode === 'setup';
  const [nickname, setNickname] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);

    if (isSetup && passphrase.length < MIN_PASSPHRASE_LENGTH) {
      setLocalError(`Use at least ${MIN_PASSPHRASE_LENGTH} characters.`);
      return;
    }
    if (isSetup && passphrase !== confirmation) {
      setLocalError('The passphrases do not match.');
      return;
    }
    if (!isSetup && passphrase.length === 0) {
      setLocalError('Enter your passphrase.');
      return;
    }
    onSubmit(passphrase, isSetup ? nickname : undefined);
  };

  const visibleError = localError ?? error;

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-3xl">
            🔮
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Life Time Goals Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Glass balls, goals, and daily habits — private to this browser.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/30 backdrop-blur"
        >
          <h2 className="text-lg font-semibold text-white">
            {isSetup ? 'Create your encrypted vault' : 'Unlock your vault'}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {isSetup
              ? 'Pick a passphrase that encrypts everything you enter.'
              : 'Your passphrase decrypts your data locally. It is never sent anywhere.'}
          </p>

          {isSetup ? (
            <div className="mt-5">
              <label htmlFor="nickname" className={labelClass}>
                Nickname (optional)
              </label>
              <input
                id="nickname"
                className={inputClass}
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                placeholder="e.g. Kevin"
                maxLength={40}
                autoComplete="nickname"
              />
              <p className="mt-1 text-xs text-slate-500">
                Only a label for this device. It is not an account or identity.
              </p>
            </div>
          ) : null}

          <div className="mt-5">
            <label htmlFor="passphrase" className={labelClass}>
              Passphrase
            </label>
            <input
              id="passphrase"
              className={inputClass}
              type={showPassphrase ? 'text' : 'password'}
              value={passphrase}
              onChange={(event) => setPassphrase(event.target.value)}
              autoComplete={isSetup ? 'new-password' : 'current-password'}
              autoFocus
            />
          </div>

          {isSetup ? (
            <div className="mt-4">
              <label htmlFor="confirmation" className={labelClass}>
                Confirm passphrase
              </label>
              <input
                id="confirmation"
                className={inputClass}
                type={showPassphrase ? 'text' : 'password'}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="new-password"
              />
            </div>
          ) : null}

          <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-400">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-white/20 bg-white/10 accent-indigo-500"
              checked={showPassphrase}
              onChange={(event) => setShowPassphrase(event.target.checked)}
            />
            Show passphrase
          </label>

          {visibleError ? (
            <p role="alert" className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
              {visibleError}
            </p>
          ) : null}

          <button type="submit" className={`${primaryButton} mt-5 w-full`} disabled={busy}>
            {busy ? 'Working…' : isSetup ? 'Create vault' : 'Unlock'}
          </button>

          <p className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200/90">
            <strong className="font-semibold">No recovery.</strong> If you forget the passphrase,
            the data cannot be decrypted by anyone. Keep an encrypted backup and the passphrase
            safe.
          </p>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500">
          Data is encrypted with AES-256-GCM using a key derived from your passphrase (PBKDF2,
          SHA-256, 600,000 iterations). No account, backend, or analytics.
        </p>
      </div>
    </div>
  );
}
