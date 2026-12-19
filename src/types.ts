export type GlassBallCategory = 'work' | 'health' | 'relationships' | 'personal' | 'custom';

export type AlertLevel = 'healthy' | 'warning' | 'critical';

export interface GlassBall {
  id: string;
  name: string;
  category: GlassBallCategory;
  color: string;
  icon: string;
  /** User-defined weight/importance of this life area (0-100). */
  percentage: number;
  /** Below this health percentage the ball is considered critical. */
  criticalThreshold: number;
  /** Below this health percentage the ball is considered at risk. */
  warningThreshold: number;
  createdAt: string;
}

export interface Goal {
  id: string;
  glassBallId: string;
  name: string;
  /** Optional weight used when averaging goal progress into ball health. */
  weightPercentage?: number;
  /** Manual progress 0-100. */
  progress: number;
  createdAt: string;
}

export interface Habit {
  id: string;
  goalId: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface HabitEntry {
  id: string;
  habitId: string;
  /** Local calendar date key, YYYY-MM-DD. */
  date: string;
  completed: boolean;
}

export interface AppSettings {
  /**
   * Local display name. This only labels an on-device profile; it is not an
   * account, a unique identity, or a form of authentication.
   */
  nickname: string;
}

export interface AppState {
  version: 1;
  glassBalls: GlassBall[];
  goals: Goal[];
  habits: Habit[];
  habitEntries: HabitEntry[];
  settings: AppSettings;
}
