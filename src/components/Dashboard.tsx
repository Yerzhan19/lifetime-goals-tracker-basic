import { useState, type FormEvent } from 'react';
import type { GlassBallCategory } from '../types';
import { MAX_GLASS_BALLS, useAppStore } from '../store/appStore';
import { computeGlassBallHealth, getAlertLevel } from '../lib/health';
import { GlassBallCard } from './GlassBallCard';
import { Modal } from './Modal';
import { ghostButton, inputClass, labelClass, primaryButton } from './ui';

const CATEGORIES: { value: GlassBallCategory; label: string }[] = [
  { value: 'work', label: 'Work' },
  { value: 'health', label: 'Health' },
  { value: 'relationships', label: 'Relationships' },
  { value: 'personal', label: 'Personal growth' },
  { value: 'custom', label: 'Custom' },
];

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

interface DashboardProps {
  selectedBallId: string | null;
  onSelect: (id: string) => void;
}

export function Dashboard({ selectedBallId, onSelect }: DashboardProps) {
  const store = useAppStore();
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🔮');
  const [category, setCategory] = useState<GlassBallCategory>('custom');
  const [color, setColor] = useState(COLORS[0]);

  const atLimit = store.glassBalls.length >= MAX_GLASS_BALLS;

  const resetForm = () => {
    setName('');
    setIcon('🔮');
    setCategory('custom');
    setColor(COLORS[0]);
  };

  const closeForm = () => {
    setIsAdding(false);
    resetForm();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    store.addGlassBall({ name, category, icon, color });
    const balls = useAppStore.getState().glassBalls;
    const added = balls[balls.length - 1];
    if (added) onSelect(added.id);
    closeForm();
  };

  return (
    <section aria-labelledby="glass-balls-heading">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 id="glass-balls-heading" className="text-base font-semibold text-white">
            Glass balls
          </h2>
          <p className="text-xs text-slate-400">
            The life areas you refuse to drop. Up to {MAX_GLASS_BALLS}.
          </p>
        </div>
        <button
          type="button"
          className={ghostButton}
          onClick={() => setIsAdding(true)}
          disabled={atLimit}
          title={atLimit ? `Maximum of ${MAX_GLASS_BALLS} glass balls` : 'Add a glass ball'}
        >
          + Add
        </button>
      </div>

      {store.glassBalls.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center">
          <p className="text-sm font-medium text-slate-200">No glass balls yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Start with the areas that matter most: work, health, relationships, growth.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {store.glassBalls.map((ball) => {
            const health = computeGlassBallHealth(ball, store);
            const ballGoals = store.goals.filter((goal) => goal.glassBallId === ball.id);
            const goalIds = ballGoals.map((goal) => goal.id);
            const habitCount = store.habits.filter((habit) =>
              goalIds.includes(habit.goalId),
            ).length;
            return (
              <GlassBallCard
                key={ball.id}
                ball={ball}
                health={health}
                alert={getAlertLevel(ball, health)}
                goalCount={ballGoals.length}
                habitCount={habitCount}
                selected={ball.id === selectedBallId}
                onSelect={() => onSelect(ball.id)}
              />
            );
          })}
        </div>
      )}

      {atLimit ? (
        <p className="mt-3 text-xs text-slate-500">
          Limit reached. Remove a ball to add a different life area.
        </p>
      ) : null}

      {isAdding ? (
        <Modal
          title="Add a glass ball"
          description="A glass ball is a life area you protect from neglect."
          onClose={closeForm}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="ball-name" className={labelClass}>
                Name
              </label>
              <input
                id="ball-name"
                className={inputClass}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Family"
                maxLength={60}
                required
                autoFocus
              />
            </div>

            <div className="grid grid-cols-[80px_1fr] gap-3">
              <div>
                <label htmlFor="ball-icon" className={labelClass}>
                  Icon
                </label>
                <input
                  id="ball-icon"
                  className={`${inputClass} text-center`}
                  value={icon}
                  onChange={(event) => setIcon(event.target.value)}
                  maxLength={4}
                />
              </div>
              <div>
                <label htmlFor="ball-category" className={labelClass}>
                  Category
                </label>
                <select
                  id="ball-category"
                  className={inputClass}
                  value={category}
                  onChange={(event) => setCategory(event.target.value as GlassBallCategory)}
                >
                  {CATEGORIES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <fieldset>
              <legend className={labelClass}>Color</legend>
              <div className="flex gap-2">
                {COLORS.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setColor(swatch)}
                    aria-label={`Use color ${swatch}`}
                    aria-pressed={color === swatch}
                    className={`h-8 w-8 rounded-full border-2 transition ${
                      color === swatch ? 'border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </div>
            </fieldset>

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className={ghostButton} onClick={closeForm}>
                Cancel
              </button>
              <button type="submit" className={primaryButton} disabled={!name.trim()}>
                Add ball
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </section>
  );
}
