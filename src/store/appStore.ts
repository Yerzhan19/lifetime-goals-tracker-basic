import { create } from 'zustand';
import type {
  AppState,
  GlassBall,
  GlassBallCategory,
  Goal,
  Habit,
  HabitEntry,
} from '../types';

export const MAX_GLASS_BALLS = 5;

const GLASS_BALL_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function starterBall(
  name: string,
  category: GlassBallCategory,
  icon: string,
  color: string,
): GlassBall {
  return {
    id: uid(),
    name,
    category,
    icon,
    color,
    percentage: 25,
    criticalThreshold: 30,
    warningThreshold: 60,
    createdAt: new Date().toISOString(),
  };
}

export function createInitialState(nickname: string): AppState {
  return {
    version: 1,
    glassBalls: [
      starterBall('Career & Work', 'work', '💼', GLASS_BALL_COLORS[0]),
      starterBall('Health & Fitness', 'health', '💪', GLASS_BALL_COLORS[1]),
      starterBall('Relationships', 'relationships', '❤️', GLASS_BALL_COLORS[2]),
      starterBall('Personal Growth', 'personal', '🌱', GLASS_BALL_COLORS[3]),
    ],
    goals: [],
    habits: [],
    habitEntries: [],
    settings: { nickname: nickname.trim().slice(0, 40) },
  };
}

function createEmptyState(): AppState {
  return {
    version: 1,
    glassBalls: [],
    goals: [],
    habits: [],
    habitEntries: [],
    settings: { nickname: '' },
  };
}

interface NewBallInput {
  name: string;
  category: GlassBallCategory;
  icon: string;
  color: string;
}

interface AppStore extends AppState {
  hydrate: (state: AppState) => void;
  reset: () => void;
  setNickname: (nickname: string) => void;

  addGlassBall: (input: NewBallInput) => void;
  removeGlassBall: (id: string) => void;

  addGoal: (glassBallId: string, name: string, weightPercentage?: number) => void;
  setGoalProgress: (goalId: string, progress: number) => void;
  removeGoal: (id: string) => void;

  addHabit: (goalId: string, name: string, color: string) => void;
  removeHabit: (id: string) => void;
  toggleHabit: (habitId: string, date: string) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asText(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asClampedNumber(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(100, Math.max(0, value));
}

function asTimestamp(value: unknown): string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
    ? value
    : new Date().toISOString();
}

const VALID_CATEGORIES: GlassBallCategory[] = [
  'work',
  'health',
  'relationships',
  'personal',
  'custom',
];
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function normalizeBalls(items: unknown[]): GlassBall[] {
  return items.flatMap((item) => {
    if (!isRecord(item)) return [];
    const id = asText(item.id);
    const name = asText(item.name)?.trim();
    if (!id || !name) return [];
    const category = VALID_CATEGORIES.includes(item.category as GlassBallCategory)
      ? (item.category as GlassBallCategory)
      : 'custom';
    return [
      {
        id,
        name,
        category,
        color: asText(item.color) ?? GLASS_BALL_COLORS[0],
        icon: asText(item.icon) ?? '🔮',
        percentage: Math.round(asClampedNumber(item.percentage, 25)),
        criticalThreshold: Math.round(asClampedNumber(item.criticalThreshold, 30)),
        warningThreshold: Math.round(asClampedNumber(item.warningThreshold, 60)),
        createdAt: asTimestamp(item.createdAt),
      },
    ];
  });
}

function normalizeGoals(items: unknown[]): Goal[] {
  return items.flatMap((item) => {
    if (!isRecord(item)) return [];
    const id = asText(item.id);
    const name = asText(item.name)?.trim();
    const glassBallId = asText(item.glassBallId);
    if (!id || !name || !glassBallId) return [];
    const rawWeight = item.weightPercentage;
    const weightPercentage =
      typeof rawWeight === 'number' && Number.isFinite(rawWeight) && rawWeight > 0
        ? Math.min(100, rawWeight)
        : undefined;
    return [
      {
        id,
        glassBallId,
        name,
        weightPercentage,
        progress: Math.round(asClampedNumber(item.progress, 0)),
        createdAt: asTimestamp(item.createdAt),
      },
    ];
  });
}

function normalizeHabits(items: unknown[]): Habit[] {
  return items.flatMap((item) => {
    if (!isRecord(item)) return [];
    const id = asText(item.id);
    const name = asText(item.name)?.trim();
    const goalId = asText(item.goalId);
    if (!id || !name || !goalId) return [];
    return [
      {
        id,
        goalId,
        name,
        color: asText(item.color) ?? GLASS_BALL_COLORS[0],
        createdAt: asTimestamp(item.createdAt),
      },
    ];
  });
}

function normalizeEntries(items: unknown[]): HabitEntry[] {
  return items.flatMap((item) => {
    if (!isRecord(item)) return [];
    const habitId = asText(item.habitId);
    const date = asText(item.date);
    if (!habitId || !date || !DATE_KEY_PATTERN.test(date)) return [];
    return [
      {
        id: asText(item.id) ?? uid(),
        habitId,
        date,
        completed: item.completed === true,
      },
    ];
  });
}

/**
 * Validates decrypted backup data before it reaches the UI. Unknown fields are
 * dropped and orphaned goals/habits/entries are removed, but a payload with no
 * recognizable collections is rejected so corrupt data cannot silently wipe a
 * profile.
 */
export function normalizeAppState(raw: unknown): AppState {
  if (!isRecord(raw)) throw new Error('This backup does not contain tracker data.');
  const collections = ['glassBalls', 'goals', 'habits', 'habitEntries'] as const;
  if (!collections.some((key) => Array.isArray(raw[key]))) {
    throw new Error('This backup does not contain tracker data.');
  }

  const glassBalls = normalizeBalls(Array.isArray(raw.glassBalls) ? raw.glassBalls : []);
  const ballIds = new Set(glassBalls.map((ball) => ball.id));
  const goals = normalizeGoals(Array.isArray(raw.goals) ? raw.goals : []).filter((goal) =>
    ballIds.has(goal.glassBallId),
  );
  const goalIds = new Set(goals.map((goal) => goal.id));
  const habits = normalizeHabits(Array.isArray(raw.habits) ? raw.habits : []).filter((habit) =>
    goalIds.has(habit.goalId),
  );
  const habitIds = new Set(habits.map((habit) => habit.id));
  const habitEntries = normalizeEntries(
    Array.isArray(raw.habitEntries) ? raw.habitEntries : [],
  ).filter((entry) => habitIds.has(entry.habitId));
  const settingsRaw = isRecord(raw.settings) ? raw.settings : {};
  const nickname = asText(settingsRaw.nickname) ?? '';

  return {
    version: 1,
    glassBalls,
    goals,
    habits,
    habitEntries,
    settings: { nickname: nickname.slice(0, 40) },
  };
}

export function selectAppState(state: AppStore): AppState {
  return {
    version: state.version,
    glassBalls: state.glassBalls,
    goals: state.goals,
    habits: state.habits,
    habitEntries: state.habitEntries,
    settings: state.settings,
  };
}

export const useAppStore = create<AppStore>((set, get) => ({
  ...createEmptyState(),

  hydrate: (state) => set({ ...state }),

  reset: () => set({ ...createEmptyState() }),

  setNickname: (nickname) =>
    set((state) => ({
      settings: { ...state.settings, nickname: nickname.trim().slice(0, 40) },
    })),

  addGlassBall: (input) => {
    const name = input.name.trim();
    if (!name || get().glassBalls.length >= MAX_GLASS_BALLS) return;
    const ball: GlassBall = {
      id: uid(),
      name,
      category: input.category,
      color: input.color,
      icon: input.icon.trim() || '🔮',
      percentage: 25,
      criticalThreshold: 30,
      warningThreshold: 60,
      createdAt: new Date().toISOString(),
    };
    set((state) => ({ glassBalls: [...state.glassBalls, ball] }));
  },

  removeGlassBall: (id) => {
    const state = get();
    const goalIds = new Set(
      state.goals.filter((goal) => goal.glassBallId === id).map((goal) => goal.id),
    );
    const habitIds = new Set(
      state.habits.filter((habit) => goalIds.has(habit.goalId)).map((habit) => habit.id),
    );
    set({
      glassBalls: state.glassBalls.filter((ball) => ball.id !== id),
      goals: state.goals.filter((goal) => goal.glassBallId !== id),
      habits: state.habits.filter((habit) => !goalIds.has(habit.goalId)),
      habitEntries: state.habitEntries.filter((entry) => !habitIds.has(entry.habitId)),
    });
  },

  addGoal: (glassBallId, name, weightPercentage) => {
    const trimmed = name.trim();
    if (!trimmed || !get().glassBalls.some((ball) => ball.id === glassBallId)) return;
    const goal: Goal = {
      id: uid(),
      glassBallId,
      name: trimmed,
      weightPercentage:
        typeof weightPercentage === 'number' &&
        Number.isFinite(weightPercentage) &&
        weightPercentage > 0
          ? Math.min(100, weightPercentage)
          : undefined,
      progress: 0,
      createdAt: new Date().toISOString(),
    };
    set((state) => ({ goals: [...state.goals, goal] }));
  },

  setGoalProgress: (goalId, progress) => {
    const clamped = Math.min(100, Math.max(0, Math.round(progress)));
    set((state) => ({
      goals: state.goals.map((goal) =>
        goal.id === goalId ? { ...goal, progress: clamped } : goal,
      ),
    }));
  },

  removeGoal: (id) => {
    const state = get();
    const habitIds = new Set(
      state.habits.filter((habit) => habit.goalId === id).map((habit) => habit.id),
    );
    set({
      goals: state.goals.filter((goal) => goal.id !== id),
      habits: state.habits.filter((habit) => habit.goalId !== id),
      habitEntries: state.habitEntries.filter((entry) => !habitIds.has(entry.habitId)),
    });
  },

  addHabit: (goalId, name, color) => {
    const trimmed = name.trim();
    if (!trimmed || !get().goals.some((goal) => goal.id === goalId)) return;
    const habit: Habit = {
      id: uid(),
      goalId,
      name: trimmed,
      color,
      createdAt: new Date().toISOString(),
    };
    set((state) => ({ habits: [...state.habits, habit] }));
  },

  removeHabit: (id) => {
    const state = get();
    set({
      habits: state.habits.filter((habit) => habit.id !== id),
      habitEntries: state.habitEntries.filter((entry) => entry.habitId !== id),
    });
  },

  toggleHabit: (habitId, date) => {
    const state = get();
    const existing = state.habitEntries.find(
      (entry) => entry.habitId === habitId && entry.date === date,
    );
    if (existing) {
      set({
        habitEntries: state.habitEntries.map((entry) =>
          entry.id === existing.id ? { ...entry, completed: !entry.completed } : entry,
        ),
      });
      return;
    }
    const entry: HabitEntry = { id: uid(), habitId, date, completed: true };
    set({ habitEntries: [...state.habitEntries, entry] });
  },
}));

