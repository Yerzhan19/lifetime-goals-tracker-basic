import { useEffect, useRef, useState } from 'react';
import { createVault, openVault, reencryptVault, type VaultEnvelope } from './lib/crypto';
import { downloadEnvelope, loadEnvelope, readEnvelopeFile, saveEnvelope } from './lib/storage';
import {
  createInitialState,
  normalizeAppState,
  selectAppState,
  useAppStore,
} from './store/appStore';
import type { AppState } from './types';
import { UnlockScreen } from './components/UnlockScreen';
import { Dashboard } from './components/Dashboard';
import { BallDetail } from './components/BallDetail';
import { TodayView } from './components/TodayView';
import { BackupModal } from './components/BackupModal';
import { Modal } from './components/Modal';
import { ghostButton, inputClass, labelClass, primaryButton } from './components/ui';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

interface Session {
  key: CryptoKey;
}

const SAVE_LABELS: Record<SaveState, string> = {
  idle: '',
  saving: 'Encrypting…',
  saved: 'Encrypted & saved',
  error: 'Save failed',
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

export default function App() {
  const balls = useAppStore((state) => state.glassBalls);
  const nickname = useAppStore((state) => state.settings.nickname);

  const [session, setSession] = useState<Session | null>(null);
  const [hasVault, setHasVault] = useState(() => loadEnvelope() !== null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [selectedBallId, setSelectedBallId] = useState<string | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [nicknameOpen, setNicknameOpen] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState('');

  const envelopeRef = useRef<VaultEnvelope | null>(null);
  const generationRef = useRef(0);
  const saveSequenceRef = useRef(0);

  const startSession = (key: CryptoKey, envelope: VaultEnvelope, state: AppState) => {
    // Invalidate any pending save or subscription from a previous session
    // before hydrating, so an old key can never encrypt a newly imported
    // envelope (which may use a different salt).
    generationRef.current += 1;
    saveSequenceRef.current += 1;
    envelopeRef.current = envelope;
    useAppStore.getState().hydrate(state);
    setSelectedBallId(state.glassBalls[0]?.id ?? null);
    setSession({ key });
    setHasVault(true);
    setError(null);
    setSaveState('saved');
  };

  const handleCreate = async (passphrase: string, newNickname = '') => {
    setBusy(true);
    setError(null);
    try {
      const state = createInitialState(newNickname);
      const { key, envelope } = await createVault(passphrase, state);
      saveEnvelope(envelope);
      startSession(key, envelope, state);
    } catch (createError) {
      setError(errorMessage(createError));
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (passphrase: string) => {
    setBusy(true);
    setError(null);
    try {
      const envelope = loadEnvelope();
      if (!envelope) {
        setHasVault(false);
        throw new Error('No encrypted vault was found in this browser.');
      }
      const { key, payload } = await openVault(passphrase, envelope);
      startSession(key, envelope, normalizeAppState(payload));
    } catch (unlockError) {
      setError(errorMessage(unlockError));
    } finally {
      setBusy(false);
    }
  };

  const handleLock = () => {
    generationRef.current += 1;
    saveSequenceRef.current += 1;
    setSession(null);
    useAppStore.getState().reset();
    envelopeRef.current = null;
    setSelectedBallId(null);
    setBackupOpen(false);
    setNicknameOpen(false);
    setError(null);
    setSaveState('idle');
  };

  // Persist every mutation as a fresh AES-GCM ciphertext, debounced so slider
  // drags do not encrypt on every pixel.
  useEffect(() => {
    if (!session) return;
    const generation = generationRef.current + 1;
    generationRef.current = generation;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const unsubscribe = useAppStore.subscribe((state) => {
      if (generation !== generationRef.current) return;
      setSaveState('saving');
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void (async () => {
          const envelope = envelopeRef.current;
          if (!envelope) return;
          const sequence = saveSequenceRef.current + 1;
          saveSequenceRef.current = sequence;
          try {
            const next = await reencryptVault(session.key, envelope, selectAppState(state));
            if (generation !== generationRef.current || sequence !== saveSequenceRef.current) return;
            envelopeRef.current = next;
            saveEnvelope(next);
            setSaveState('saved');
          } catch {
            if (generation === generationRef.current) setSaveState('error');
          }
        })();
      }, 350);
    });

    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [session]);

  const handleExport = () => {
    const envelope = envelopeRef.current;
    if (envelope) downloadEnvelope(envelope);
  };

  const handleImport = async (file: File, passphrase: string) => {
    const imported = await readEnvelopeFile(file);
    const { key, payload } = await openVault(passphrase, imported);
    const state = normalizeAppState(payload);
    saveEnvelope(imported);
    startSession(key, imported, state);
    setBackupOpen(false);
  };

  const selectedBall = balls.find((ball) => ball.id === selectedBallId) ?? balls[0] ?? null;
  const effectiveSelectedId = selectedBall?.id ?? null;

  if (!session) {
    return (
      <UnlockScreen
        mode={hasVault ? 'unlock' : 'setup'}
        busy={busy}
        error={error}
        onSubmit={hasVault ? handleUnlock : handleCreate}
      />
    );
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0d0d1a]/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-lg">
              🔮
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-white">
                Life Time Goals Tracker
                <span className="ml-1.5 font-normal text-slate-500">/ basic</span>
              </h1>
              <p className="truncate text-[11px] text-slate-400">
                Local profile: {nickname || 'Unnamed'}
                <button
                  type="button"
                  className="ml-2 underline decoration-dotted underline-offset-2 transition hover:text-slate-200"
                  onClick={() => {
                    setNicknameDraft(nickname);
                    setNicknameOpen(true);
                  }}
                >
                  edit
                </button>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`mr-1 hidden text-[11px] sm:inline ${
                saveState === 'error'
                  ? 'text-rose-300'
                  : saveState === 'saved'
                    ? 'text-emerald-300/80'
                    : 'text-slate-400'
              }`}
              aria-live="polite"
            >
              {SAVE_LABELS[saveState]}
            </span>
            <button type="button" className={ghostButton} onClick={() => setBackupOpen(true)}>
              Backup
            </button>
            <button type="button" className={ghostButton} onClick={handleLock}>
              Lock
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="space-y-6">
            <Dashboard selectedBallId={effectiveSelectedId} onSelect={setSelectedBallId} />
            <TodayView />
          </div>
          <BallDetail ballId={effectiveSelectedId} />
        </div>

        <footer className="mt-10 border-t border-white/10 pt-4 text-xs leading-relaxed text-slate-500">
          <p>
            Everything you enter is encrypted in this browser with AES-256-GCM using a key derived
            from your passphrase. There is no server, account, or analytics. Export an encrypted
            backup before clearing browser data; without the passphrase the data cannot be
            recovered.
          </p>
          <p className="mt-2">
            This standalone basic tracker is separate from the private, PocketBase-backed full app.
          </p>
        </footer>
      </main>

      {backupOpen ? (
        <BackupModal
          onClose={() => setBackupOpen(false)}
          onExport={handleExport}
          onImport={handleImport}
        />
      ) : null}

      {nicknameOpen ? (
        <Modal
          title="Local profile"
          description="The nickname only labels this device's vault. It is not a login or a unique identity."
          onClose={() => setNicknameOpen(false)}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              useAppStore.getState().setNickname(nicknameDraft);
              setNicknameOpen(false);
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="profile-nickname" className={labelClass}>
                Nickname
              </label>
              <input
                id="profile-nickname"
                className={inputClass}
                value={nicknameDraft}
                onChange={(event) => setNicknameDraft(event.target.value)}
                maxLength={40}
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className={ghostButton}
                onClick={() => setNicknameOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className={primaryButton}>
                Save nickname
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
