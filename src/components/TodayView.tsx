import { useAppStore } from '../store/appStore';
import { habitCompletionRate, habitStreak } from '../lib/health';
import { toDateKey, todayLabel } from '../lib/date';

export function TodayView() {
  const store = useAppStore();
  const today = toDateKey();

  const items = store.habits.flatMap((habit) => {
    const goal = store.goals.find((candidate) => candidate.id === habit.goalId);
    if (!goal) return [];
    const ball = store.glassBalls.find((candidate) => candidate.id === goal.glassBallId);
    if (!ball) return [];
    const entry = store.habitEntries.find(
      (candidate) => candidate.habitId === habit.id && candidate.date === today,
    );
    return [{ habit, goal, ball, completed: entry?.completed === true }];
  });

  const completedCount = items.filter((item) => item.completed).length;

  return (
    <section aria-labelledby="today-heading" className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 id="today-heading" className="text-base font-semibold text-white">
            Today
          </h2>
          <p className="text-xs text-slate-400">{todayLabel()}</p>
        </div>
        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300">
          {completedCount}/{items.length} done
        </span>
      </div>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-400">
          Add a habit to one of your goals, then check it off here each day.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map(({ habit, goal, ball, completed }) => {
            const streak = habitStreak(habit.id, store);
            const rate = habitCompletionRate(habit.id, store, 30);
            return (
              <li key={habit.id}>
                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition ${
                    completed
                      ? 'border-emerald-500/30 bg-emerald-500/10'
                      : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 rounded border-white/20 bg-white/10 accent-emerald-500"
                    checked={completed}
                    onChange={() => store.toggleHabit(habit.id, today)}
                  />
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: habit.color }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate text-sm font-medium ${
                        completed ? 'text-emerald-100 line-through decoration-emerald-400/50' : 'text-white'
                      }`}
                    >
                      {habit.name}
                    </span>
                    <span className="block truncate text-xs text-slate-400">
                      {ball.icon} {ball.name} · {goal.name}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end text-right">
                    <span className="text-xs font-semibold text-slate-300">
                      {streak > 0 ? `🔥 ${streak}` : '—'}
                    </span>
                    <span className="text-[10px] text-slate-500">{rate}% · 30d</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 text-xs text-slate-500">
        Check-ins apply to your local calendar day and are encrypted on save.
      </p>
    </section>
  );
}
