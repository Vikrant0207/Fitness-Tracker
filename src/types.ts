export type UnitSystem = 'metric' | 'imperial';
export type ThemeMode = 'light' | 'dark';
export type PageId = 'log' | 'overview' | 'progress' | 'goals';
export type SyncStatus = 'loading' | 'saving' | 'saved' | 'error';

export type FieldInputType = 'number' | 'integer' | 'pace' | 'duration';
export type CategoryAccent = 'coral' | 'blue' | 'emerald' | 'amber' | 'purple';

export interface CustomFieldDef {
  id: string;
  label: string;
  unit: string;
  inputType: FieldInputType;
  placeholder?: string;
  dailyTarget?: number;
  isDefault?: boolean;
}

export interface ActivityCategoryDef {
  id: string;
  name: string;
  accent: CategoryAccent;
  fields: CustomFieldDef[];
  isDefault?: boolean;
}

export interface FieldEntry {
  values: string[]; // supports 1 or multiple segments/sets via the '+' button
}

export interface DayLog {
  date: string; // YYYY-MM-DD
  entries: Record<string, Record<string, FieldEntry>>; // categoryId -> fieldId -> FieldEntry
  notes?: string;
}

export interface UserTargets {
  dailyRunDistanceKm: number;
  targetRunPaceSecPerKm: number; // e.g., 330 = 5:30 /km
  dailyWalkSteps: number;
  dailyWalkDistanceKm: number;
  dailyWalkMinutes: number;
  dailyPushUps: number;
  dailySitUps: number;
  dailySquats: number;
}

export interface AppState {
  version: number;
  units: UnitSystem;
  theme: ThemeMode;
  startDate: string; // defaults to 6 days ago (YYYY-MM-DD)
  categories: ActivityCategoryDef[];
  logsByDate: Record<string, DayLog>; // YYYY-MM-DD -> DayLog
  targets: UserTargets;
  updatedAt?: string;
}

export interface CoachInsight {
  id: string;
  tone: 'positive' | 'focus' | 'info';
  title: string;
  detail: string;
  actionLabel: string;
  targetDate?: string;
  targetPage: PageId;
}
