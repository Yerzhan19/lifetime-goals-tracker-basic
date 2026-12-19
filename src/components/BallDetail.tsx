import { useState, type FormEvent } from 'react';
import { useAppStore } from '../store/appStore';
import {
  ALERT_STYLES,
  computeGlassBallHealth,
  getAlertLevel,
  habitCompletionRate,
} from '../lib/health';
import { ghostButton, inputClass, labelClass, primaryButton, subtleButton } from './ui';

interface BallDetailProps {
  ballId: string | null;
}

export function BallDetail({ ballId }: BallDetailProps) {
  const store = useAppStore();
  const ball = store.glassBalls.find((candidate) => candidate.id === ballId) ?? null;

  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalWeight, setGoalWeight] = useState('');
  const [habitGoalId, setHabitGoalId] = useState<string | null>(null);
  const [habitName, setHabitName] = useState('');

  if (!ball) {
    return (
      <section className="rounded-2xl border border-dashed border-white/15 p-10 text-center">
        <p className="text-sm font-medium text-slate-200">Select a glass ball</p>
        <p className="mt-1 text-xs text-slate-400">
          Pick one on the left to manage its goals and habits.
        </p>
      </section>
    );
  }

  const goals = store.goals.filter((goal) => goal.glassBallId === ball.id);
  const health = computeGlassBallHealth(ball, store);
  const alert = getAlertLevel(ball, health);
  const alertStyles = ALERT_STYLES[alert];

  const resetGoalForm = () => {
    setGoalName('');
    setGoalWeight('');
    setShowGoalForm(false);
  };

  const handleAddGoal = (event: FormEvent) => {
    event.preventDefault();
    if (!goalName.trim()) return;
    const parsedWeight = Number.parseFloat(goalWeight);
    store.addGoal(ball.id, goalName, Number.isFinite(parsedWeight) ? parsedWeight : undefined);
    resetGoalForm();
  };

  const resetHabitForm = () => {
    setHabitName('');
    setHabitGoalId(null);
  };

  const handleAddHabit = (event: FormEvent, goalId: string) => {
    event.preventDefault();
    if (!habitName.trim()) return;
    store.addHabit(goalId, habitName, ball.color);
    resetHabitForm();
  };

  const handleRemoveBall = () => {
    const confirmed = window.confirm(
      `Delete "${ball.name}" and all of its goals, habits, and check-ins? This cannot be undone.`,
    );
    if (confirmed) store.removeGlassBall(ball.id);
  };

  return (
    <section aria-labelledby="ball-detail-heading" className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 text-2xl"
              style={{ backgroundColor: `${ball.color}22` }}
              aria-hidden="true"
            >
              {ball.icon}
            </span>
            <div className="min-w-0">
              <h2 id="ball-detail-heading" className="truncate text-lg font-semibold text-white">
                {ball.name}
              </h2>
              <p className="text-xs capitalize text-slate-400">
                {ball.category} · {goals.length} {goals.length === 1 ? 'goal' : 'goals'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${alertStyles.chip}`}
            >
              {alertStyles.label} · {Math.round(health)}%
            </span>
            <button
              type="button"
              className={subtleButton}
              onClick={handleRemoveBall}
              aria-label={`Delete ${ball.name}`}
              title="Delete glass ball"
            >
              🗑
            </button>
          </div>
        </div>

        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-all ${alertStyles.bar}`}
            style={{ width: `${Math.max(0, Math.min(100, Math.round(health)))}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Health uses weighted goal progress when weights are set; otherwise the 30-day habit
          completion rate, then plain goal progress.
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Goals</h3>
          <button
            type="button"
            className={ghostButton}
            onClick={() => setShowGoalForm((current) => !current)}
          >
            {showGoalForm ? 'Cancel' : '+ Add goal'}
          </button>
        </div>

        {showGoalForm ? (
          <form
            onSubmit={handleAddGoal}
            className="mb-4 space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4"
          >
            <div>
              <label htmlFor="goal-name" className={labelClass}>
                Goal name
              </label>
              <input
                id="goal-name"
                className={inputClass}
                value={goalName}
                onChange={(event) => setGoalName(event.target.value)}
                placeholder="e.g. Publish one project"
                maxLength={80}
                required
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="goal-weight" className={labelClass}>
                Weight (optional, 1-100)
              </label>
              <input
                id="goal-weight"
                className={inputClass}
                type="number"
                min={1}
                max={100}
                value={goalWeight}
                onChange={(event) => setGoalWeight(event.target.value)}
                placeholder="Leave blank for equal weighting"
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" className={primaryButton} disabled={!goalName.trim()}>
                Add goal
              </button>
            </div>
          </form>
        ) : null}

        {goals.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-400">
            No goals yet. Add one to start tracking progress.
          </p>
        ) : (
          <ul className="space-y-3">
            {goals.map((goal) => {
              const goalHabits = store.habits.filter((habit) => habit.goalId === goal.id);
              return (
                <li
                  key={goal.id}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{goal.name}</p>
                      <p className="text-xs text-slate-400">
                        {goal.weightPercentage ? `Weight ${goal.weightPercentage} · ` : ''}
                        {goalHabits.length} {goalHabits.length === 1 ? 'habit' : 'habits'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="text-sm font-semibold tabular-nums text-white">
                        {goal.progress}%
                      </span>
                      <button
                        type="button"
                        className={subtleButton}
                        aria-label={`Delete goal ${goal.name}`}
                        title="Delete goal"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete "${goal.name}" and its habits and check-ins? This cannot be undone.`,
                            )
                          ) {
                            store.removeGoal(goal.id);
                          }
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  <label htmlFor={`goal-progress-${goal.id}`} className="sr-only">
                    Progress for {goal.name}
                  </label>
                  <input
                    id={`goal-progress-${goal.id}`}
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={goal.progress}
                    onChange={(event) => store.setGoalProgress(goal.id, Number(event.target.value))}
                    className="mt-3 w-full"
                  />

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {goalHabits.map((habit) => (
                      <span
                        key={habit.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: habit.color }}
                          aria-hidden="true"
                        />
                        {habit.name}
                        <span className="text-slate-500">
                          {habitCompletionRate(habit.id, store, 30)}%
                        </span>
                        <button
                          type="button"
                          className="text-slate-500 transition hover:text-rose-300"
                          aria-label={`Delete habit ${habit.name}`}
                          onClick={() => store.removeHabit(habit.id)}
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                    <button
                      type="button"
                      className="rounded-full border border-dashed border-white/15 px-2.5 py-1 text-xs text-slate-300 transition hover:border-white/30 hover:text-white"
                      onClick={() =>
                        setHabitGoalId((current) => (current === goal.id ? null : goal.id))
                      }
                    >
                      + Habit
                    </button>
                  </div>

                  {habitGoalId === goal.id ? (
                    <form
                      onSubmit={(event) => handleAddHabit(event, goal.id)}
                      className="mt-3 flex gap-2"
                    >
                      <label htmlFor={`habit-name-${goal.id}`} className="sr-only">
                        New habit for {goal.name}
                      </label>
                      <input
                        id={`habit-name-${goal.id}`}
                        className={inputClass}
                        value={habitName}
                        onChange={(event) => setHabitName(event.target.value)}
                        placeholder="e.g. 20 minutes of practice"
                        maxLength={60}
                        autoFocus
                      />
                      <button
                        type="submit"
                        className={primaryButton}
                        disabled={!habitName.trim()}
                      >
                        Add
                      </button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
