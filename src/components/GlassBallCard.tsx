import type { AlertLevel, GlassBall } from '../types';

interface GlassBallCardProps {
  ball: GlassBall;
  health: number;
  alert: AlertLevel;
  goalCount: number;
  habitCount: number;
  selected: boolean;
  onSelect: () => void;
}

const ALERT_TEXT: Record<AlertLevel, { label: string; bar: string; chip: string }> = {
  healthy: {
    label: 'Healthy',
    bar: 'bg-emerald-400',
    chip: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  },
  warning: {
    label: 'At risk',
    bar: 'bg-amber-400',
    chip: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  },
  critical: {
    label: 'Critical',
    bar: 'bg-rose-400',
    chip: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
  },
};

export function GlassBallCard({
  ball,
  health,
  alert,
  goalCount,
  habitCount,
  selected,
  onSelect,
}: GlassBallCardProps) {
  const rounded = Math.round(health);
  const styles = ALERT_TEXT[alert];

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`w-full rounded-2xl border p-4 text-left transition ${
        selected
          ? 'border-indigo-400/60 bg-indigo-500/10 ring-1 ring-indigo-400/40'
          : 'border-white/10 bg-white/[0.04] hover:border-white/20 hover:bg-white/[0.06]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 text-xl"
            style={{ backgroundColor: `${ball.color}22` }}
            aria-hidden="true"
          >
            {ball.icon}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{ball.name}</p>
            <p className="text-xs text-slate-400">
              {goalCount} {goalCount === 1 ? 'goal' : 'goals'} · {habitCount}{' '}
              {habitCount === 1 ? 'habit' : 'habits'}
            </p>
          </div>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${styles.chip}`}>
          {styles.label}
        </span>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-all ${styles.bar}`}
            style={{ width: `${Math.max(0, Math.min(100, rounded))}%` }}
          />
        </div>
        <span className="w-10 text-right text-sm font-semibold tabular-nums text-white">
          {rounded}%
        </span>
      </div>
    </button>
  );
}
