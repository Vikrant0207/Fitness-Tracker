import type { ActivityCategoryDef, AppState } from '../types';

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysAgoKey(daysAgo: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return toDateKey(d);
}

export function addDaysKey(dateKey: string, deltaDays: number): string {
  const d = new Date(`${dateKey}T12:00:00`);
  if (isNaN(d.getTime())) return daysAgoKey(0);
  d.setDate(d.getDate() + deltaDays);
  return toDateKey(d);
}

export function getDateRangeKeys(startDateKey: string, endDateKey: string = daysAgoKey(0)): string[] {
  const result: string[] = [];
  const start = new Date(`${startDateKey}T12:00:00`);
  const end = new Date(`${endDateKey}T12:00:00`);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return Array.from({ length: 7 }, (_, i) => daysAgoKey(6 - i));
  }
  const cur = new Date(start);
  let guard = 0;
  while (cur <= end && guard < 366) {
    result.push(toDateKey(cur));
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return result.length > 0 ? result : [daysAgoKey(0)];
}

export function isFutureDateKey(dateKey: string): boolean {
  return dateKey > daysAgoKey(0);
}

export function formatShortDate(dateKey: string): string {
  const today = daysAgoKey(0);
  const yesterday = daysAgoKey(1);
  const tomorrow = daysAgoKey(-1);
  if (dateKey === today) return 'Today';
  if (dateKey === yesterday) return 'Yesterday';
  if (dateKey === tomorrow) return 'Tomorrow';
  const d = new Date(`${dateKey}T12:00:00`);
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatPillDate(dateKey: string): { weekday: string; dayNum: string; relLabel: string; isFuture: boolean } {
  const today = daysAgoKey(0);
  const d = new Date(`${dateKey}T12:00:00`);
  const t = new Date(`${today}T12:00:00`);
  const diffDays = Math.round((t.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
  const relLabel =
    diffDays === 0
      ? 'Today'
      : diffDays === 1
      ? '1d ago'
      : diffDays > 1
      ? `${diffDays}d ago`
      : diffDays === -1
      ? 'Tomorrow'
      : `+${Math.abs(diffDays)}d`;
  return {
    weekday: d.toLocaleDateString(undefined, { weekday: 'short' }),
    dayNum: String(d.getDate()),
    relLabel,
    isFuture: diffDays < 0,
  };
}

export function createDefaultCategories(): ActivityCategoryDef[] {
  return [
    {
      id: 'running',
      name: 'Running',
      accent: 'coral',
      isDefault: true,
      fields: [
        {
          id: 'distance',
          label: 'Distance',
          unit: 'km',
          inputType: 'number',
          placeholder: '0.0',
          isDefault: true,
        },
        {
          id: 'pace',
          label: 'Pace',
          unit: 'min/km',
          inputType: 'pace',
          placeholder: '5:30',
          isDefault: true,
        },
      ],
    },
    {
      id: 'walking',
      name: 'Walking',
      accent: 'blue',
      isDefault: true,
      fields: [
        {
          id: 'distance',
          label: 'Distance',
          unit: 'km',
          inputType: 'number',
          placeholder: '0.0',
          isDefault: true,
        },
        {
          id: 'time',
          label: 'Time',
          unit: 'min',
          inputType: 'number',
          placeholder: '0',
          isDefault: true,
        },
        {
          id: 'steps',
          label: 'Steps',
          unit: 'steps',
          inputType: 'integer',
          placeholder: '0',
          isDefault: true,
        },
      ],
    },
    {
      id: 'exercise',
      name: 'Physical Exercise',
      accent: 'emerald',
      isDefault: true,
      fields: [
        {
          id: 'push-ups',
          label: 'Push Ups',
          unit: 'reps',
          inputType: 'integer',
          placeholder: '0',
          isDefault: true,
        },
        {
          id: 'sit-ups',
          label: 'Sit Ups',
          unit: 'reps',
          inputType: 'integer',
          placeholder: '0',
          isDefault: true,
        },
        {
          id: 'squats',
          label: 'Squats',
          unit: 'reps',
          inputType: 'integer',
          placeholder: '0',
          isDefault: true,
        },
      ],
    },
  ];
}

export function createInitialState(): AppState {
  return {
    version: 2,
    units: 'metric',
    theme: 'light',
    startDate: daysAgoKey(6), // Data starts 6 days ago
    categories: createDefaultCategories(),
    logsByDate: {}, // Clean slate — user feeds their own inputs!
    targets: {
      dailyRunDistanceKm: 3,
      targetRunPaceSecPerKm: 360, // 6:00 /km
      dailyWalkSteps: 8000,
      dailyWalkDistanceKm: 5,
      dailyWalkMinutes: 45,
      dailyPushUps: 40,
      dailySitUps: 40,
      dailySquats: 50,
    },
  };
}
