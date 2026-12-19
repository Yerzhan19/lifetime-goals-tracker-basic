import type { AlertLevel, AppState, GlassBall, Habit } from '../types';
import { dateKeyDaysAgo, toDateKey } from './date';

/**
 * Percentage of the last `days` calendar days on which the habit was completed.
 * Missing entries count as not completed.
 */
export function habitCompletionRate(
  habitId: string,
  state: AppState,
  days = 30,
  today: Date = new Date(),
): number {
  if (days <= 0) return 0;
  let completed = 0;
  for (let i = 0; i < days; i += 1) {
    const key = dateKeyDaysAgo(i, today);
    const entry = state.habitEntries.find(
      (candidate) => candidate.habitId === habitId && candidate.date === key,
    );
    if (entry?.completed) completed += 1;
  }
  return Math.round((completed / days) * 100);
}

/**
 * Consecutive completed days ending today. If today is not logged yet, the
 * streak still counts yesterday and earlier so an unfinished day does not look
 * like a broken streak until it is over.
 */
export function habitStreak(habitId: string, state: AppState, today: Date = new Date()): number {
  let streak = 0;
  let index = 0;
  const todayKey = toDateKey(today);
  const loggedToday = state.habitEntries.some(
    (entry) => entry.habitId === habitId && entry.date === todayKey && entry.completed,
  );
  if (!loggedToday) index = 1;

  for (; index < 366; index += 1) {
    const key = dateKeyDaysAgo(index, today);
    const entry = state.habitEntries.find(
      (candidate) => candidate.habitId === habitId && candidate.date === key,
    );
    if (entry?.completed) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

function goalsForBall(ball: GlassBall, state: AppState) {
  return state.goals.filter((goal) => goal.glassBallId === ball.id);
}

function habitsForGoals(goalIds: string[], state: AppState): Habit[] {
  return state.habits.filter((habit) => goalIds.includes(habit.goalId));
}

/**
 * Ball health 0-100:
 * 1. If any goals carry a positive weight, use the weighted average of goal
 *    progress. Weights are normalized, so they do not need to total 100.
 * 2. Otherwise, if the ball has habits, average their 30-day completion rates.
 * 3. Otherwise, fall back to the plain average of goal progress.
 * A ball without goals starts at 100 (nothing is neglected yet).
 */
export function computeGlassBallHealth(
  ball: GlassBall,
  state: AppState,
  today: Date = new Date(),
): number {
  const goals = goalsForBall(ball, state);
  if (goals.length === 0) return 100;

  const weightedGoals = goals.filter(
    (goal) => Number.isFinite(goal.weightPercentage) && (goal.weightPercentage ?? 0) > 0,
  );
  if (weightedGoals.length > 0) {
    const totalWeight = weightedGoals.reduce((sum, goal) => sum + (goal.weightPercentage ?? 0), 0);
    const weightedProgress = weightedGoals.reduce(
      (sum, goal) => sum + goal.progress * (goal.weightPercentage ?? 0),
      0,
    );
    return weightedProgress / totalWeight;
  }

  const habits = habitsForGoals(
    goals.map((goal) => goal.id),
    state,
  );
  if (habits.length > 0) {
    const total = habits.reduce(
      (sum, habit) => sum + habitCompletionRate(habit.id, state, 30, today),
      0,
    );
    return total / habits.length;
  }

  return goals.reduce((sum, goal) => sum + goal.progress, 0) / goals.length;
}

export function getAlertLevel(ball: GlassBall, health: number): AlertLevel {
  if (health <= ball.criticalThreshold) return 'critical';
  if (health <= ball.warningThreshold) return 'warning';
  return 'healthy';
}

export const ALERT_STYLES: Record<AlertLevel, { label: string; text: string; bar: string; chip: string }> = {
  healthy: {
    label: 'Healthy',
    text: 'text-emerald-300',
    bar: 'bg-emerald-400',
    chip: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  warning: {
    label: 'At risk',
    text: 'text-amber-300',
    bar: 'bg-amber-400',
    chip: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  critical: {
    label: 'Critical',
    text: 'text-rose-300',
    bar: 'bg-rose-400',
    chip: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};
