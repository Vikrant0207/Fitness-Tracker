import type { AppState } from '../types';
import { createDefaultCategories, createInitialState, daysAgoKey } from '../data/defaults';

const LEGACY_STORAGE_KEY = 'form_fitness_user_log_v2';

function normalizeState(parsed: Partial<AppState> | null | undefined): AppState {
  const fallback = createInitialState();
  if (!parsed || typeof parsed !== 'object') return fallback;
  return {
    version: 2,
    units: parsed.units === 'imperial' ? 'imperial' : 'metric',
    theme: parsed.theme === 'dark' ? 'dark' : 'light',
    startDate:
      typeof parsed.startDate === 'string' && parsed.startDate
        ? parsed.startDate
        : daysAgoKey(6),
    categories:
      Array.isArray(parsed.categories) && parsed.categories.length > 0
        ? parsed.categories
        : createDefaultCategories(),
    logsByDate:
      parsed.logsByDate && typeof parsed.logsByDate === 'object'
        ? parsed.logsByDate
        : {},
    targets: {
      ...fallback.targets,
      ...(parsed.targets || {}),
    },
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
  };
}

export function hasAnyLoggedEntries(state: AppState): boolean {
  for (const day of Object.values(state.logsByDate || {})) {
    if (day?.notes && day.notes.trim().length > 0) return true;
    for (const cat of Object.values(day?.entries || {})) {
      for (const fe of Object.values(cat || {})) {
        if (fe?.values?.some((v) => v.trim().length > 0)) return true;
      }
    }
  }
  return false;
}

export function readLegacyLocalDraft(): AppState | null {
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const normalized = normalizeState(parsed);
    return hasAnyLoggedEntries(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

export function clearLegacyLocalDraft(): void {
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function fetchBackendState(): Promise<AppState> {
  const res = await fetch('/api/state', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Backend responded ${res.status}`);
  }
  const data = (await res.json()) as Partial<AppState>;
  return normalizeState(data);
}

export async function saveBackendState(state: AppState): Promise<AppState> {
  const res = await fetch('/api/state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(state),
  });
  if (!res.ok) {
    throw new Error(`Save failed (${res.status})`);
  }
  const saved = (await res.json()) as Partial<AppState>;
  return normalizeState(saved);
}

export async function resetBackendState(): Promise<AppState> {
  const res = await fetch('/api/reset', {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Reset failed (${res.status})`);
  }
  const fresh = (await res.json()) as Partial<AppState>;
  return normalizeState(fresh);
}

export async function createBackendBackup(): Promise<{ backupFile: string | null }> {
  const res = await fetch('/api/backup', {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Backup failed (${res.status})`);
  }
  return (await res.json()) as { backupFile: string | null };
}

export function exportStateAsJson(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `form-fitness-log-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
