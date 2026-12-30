import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import type {
  ActivityCategoryDef,
  AppState,
  CustomFieldDef,
  PageId,
  SyncStatus,
  UserTargets,
} from './types';
import { createInitialState } from './data/defaults';
import {
  clearLegacyLocalDraft,
  createBackendBackup,
  fetchBackendState,
  hasAnyLoggedEntries,
  readLegacyLocalDraft,
  resetBackendState,
  saveBackendState,
} from './lib/storage';
import { computeRangeStats } from './lib/stats';
import { Layout } from './components/Layout';
import { ToastStack, type ToastMessage } from './components/Modal';
import { DailyLog } from './pages/DailyLog';
import { Overview } from './pages/Overview';
import { ProgressView } from './pages/ProgressView';
import { GoalsSettings } from './pages/GoalsSettings';

export function App() {
  const [state, setState] = useState<AppState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('loading');

  const [page, setPage] = useState<PageId>('log');
  const [selectedDate, setSelectedDate] = useState<string>(() => createInitialState().startDate);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Track pending dirty edits so auto-refresh on focus never overwrites unsaved typing
  const dirtyRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const latestStateRef = useRef<AppState>(state);
  latestStateRef.current = state;

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev, { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const persistNow = useCallback(async (nextState: AppState) => {
    setSyncStatus('saving');
    try {
      const saved = await saveBackendState(nextState);
      dirtyRef.current = false;
      setSyncStatus('saved');
      // Only update timestamp so we don't clobber keystrokes typed while request was in flight
      setState((prev) => ({ ...prev, updatedAt: saved.updatedAt }));
    } catch {
      setSyncStatus('error');
    }
  }, []);

  const schedulePersist = useCallback(
    (nextState: AppState) => {
      dirtyRef.current = true;
      setSyncStatus('saving');
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void persistNow(latestStateRef.current);
      }, 300);
    },
    [persistNow]
  );

  const loadFromBackend = useCallback(
    async (isInitial = false) => {
      if (dirtyRef.current && !isInitial) return;
      setSyncStatus('loading');
      try {
        let remote = await fetchBackendState();

        // One-time migration: if backend has no logged data yet, check if user typed anything in old localStorage
        if (isInitial && !hasAnyLoggedEntries(remote)) {
          const legacy = readLegacyLocalDraft();
          if (legacy) {
            remote = await saveBackendState(legacy);
            clearLegacyLocalDraft();
            notify('Migrated your earlier entries to the backend database', 'success');
          }
        }

        setState(remote);
        if (isInitial) {
          setSelectedDate(remote.startDate);
        }
        setBootError(null);
        setHydrated(true);
        setSyncStatus('saved');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach backend server';
        setSyncStatus('error');
        if (isInitial) {
          setBootError(msg);
        }
      }
    },
    [notify]
  );

  // Initial fetch from backend
  useEffect(() => {
    void loadFromBackend(true);
  }, [loadFromBackend]);

  // Refresh from backend when tab regains focus (only if no unsaved edits pending)
  useEffect(() => {
    if (!hydrated) return;
    const onFocus = () => {
      if (!dirtyRef.current) {
        void loadFromBackend(false);
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [hydrated, loadFromBackend]);

  // Flush unsaved edits cleanly if user closes tab/window
  useEffect(() => {
    const onBeforeUnload = () => {
      if (dirtyRef.current && navigator.sendBeacon) {
        const blob = new Blob([JSON.stringify(latestStateRef.current)], { type: 'application/json' });
        navigator.sendBeacon('/api/state', blob);
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', state.theme === 'dark' ? '#0f1012' : '#f6f5f2');
    }
  }, [state.theme]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [page]);

  // Centralized state updater that ALWAYS persists to backend
  const updateState = useCallback(
    (updater: (prev: AppState) => AppState, immediate = false) => {
      setState((prev) => {
        const next = updater(prev);
        if (immediate) {
          if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
          }
          void persistNow(next);
        } else {
          schedulePersist(next);
        }
        return next;
      });
    },
    [persistNow, schedulePersist]
  );

  const stats = useMemo(() => computeRangeStats(state), [state]);

  const handleUpdateFieldValues = (date: string, categoryId: string, fieldId: string, values: string[]) => {
    updateState((prev) => {
      const existingDay = prev.logsByDate[date] || { date, entries: {} };
      const existingCat = existingDay.entries[categoryId] || {};
      return {
        ...prev,
        logsByDate: {
          ...prev.logsByDate,
          [date]: {
            ...existingDay,
            entries: {
              ...existingDay.entries,
              [categoryId]: {
                ...existingCat,
                [fieldId]: { values },
              },
            },
          },
        },
      };
    });
  };

  const handleUpdateNotes = (date: string, notes: string) => {
    updateState((prev) => {
      const existingDay = prev.logsByDate[date] || { date, entries: {} };
      return {
        ...prev,
        logsByDate: {
          ...prev.logsByDate,
          [date]: { ...existingDay, notes },
        },
      };
    });
  };

  const handleAddField = (categoryId: string, field: CustomFieldDef) => {
    updateState(
      (prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === categoryId ? { ...c, fields: [...c.fields, field] } : c
        ),
      }),
      true
    );
    notify(`Added "${field.label}" & saved to backend`, 'success');
  };

  const handleDeleteField = (categoryId: string, fieldId: string) => {
    updateState(
      (prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === categoryId ? { ...c, fields: c.fields.filter((f) => f.id !== fieldId) } : c
        ),
      }),
      true
    );
    notify('Removed input', 'info');
  };

  const handleAddCategory = (category: ActivityCategoryDef) => {
    updateState((prev) => ({ ...prev, categories: [...prev.categories, category] }), true);
    notify(`Added category "${category.name}"`, 'success');
  };

  const handleDeleteCategory = (categoryId: string) => {
    updateState(
      (prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== categoryId),
      }),
      true
    );
    notify('Category removed', 'info');
  };

  const handleJumpToDate = (date: string) => {
    setSelectedDate(date);
    setPage('log');
  };

  const handleResetEmpty = async () => {
    try {
      setSyncStatus('saving');
      const fresh = await resetBackendState();
      dirtyRef.current = false;
      setState(fresh);
      setSelectedDate(fresh.startDate);
      setSyncStatus('saved');
      notify('Entries cleared (backup saved on server)', 'info');
    } catch {
      setSyncStatus('error');
      notify('Could not reset backend data', 'info');
    }
  };

  const handleServerBackup = async () => {
    try {
      await createBackendBackup();
      notify('Snapshot saved on server', 'success');
    } catch {
      notify('Could not create server backup', 'info');
    }
  };

  // Loading / Backend Unreachable Boot Screen
  if (!hydrated) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
      >
        <div className="card p-8 max-w-sm w-full text-center space-y-4">
          {bootError ? (
            <>
              <AlertCircle className="w-9 h-9 mx-auto" style={{ color: 'var(--accent)' }} />
              <div>
                <h1 className="font-extrabold text-lg">Backend unavailable</h1>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  Could not connect to the fitness backend server ({bootError}). Make sure the server is running with{' '}
                  <code className="font-mono-num">npm run server</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadFromBackend(true)}
                className="btn-primary px-4 py-2 text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Retry Connection
              </button>
            </>
          ) : (
            <>
              <Loader2 className="w-8 h-8 mx-auto animate-spin" style={{ color: 'var(--accent)' }} />
              <div>
                <h1 className="font-extrabold text-base">Loading your fitness log...</h1>
                <p className="text-xs mt-1" style={{ color: 'var(--ink-muted)' }}>
                  Fetching saved data from backend
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <Layout
      activePage={page}
      onNavigate={setPage}
      theme={state.theme}
      onToggleTheme={() =>
        updateState((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }), true)
      }
      units={state.units}
      onToggleUnits={() =>
        updateState((prev) => ({ ...prev, units: prev.units === 'metric' ? 'imperial' : 'metric' }), true)
      }
      activeDays={stats.activeUpToToday}
      totalDays={stats.totalDays}
      futureLoggedCount={stats.futureLoggedCount}
      startDate={state.startDate}
      syncStatus={syncStatus}
      lastSavedAt={state.updatedAt}
      onRetrySync={() => void persistNow(latestStateRef.current)}
      onRefreshFromBackend={() => {
        dirtyRef.current = false;
        void loadFromBackend(false);
        notify('Refreshed latest data from backend', 'info');
      }}
    >
      {page === 'log' && (
        <DailyLog
          state={state}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          onUpdateFieldValues={handleUpdateFieldValues}
          onUpdateNotes={handleUpdateNotes}
          onAddField={handleAddField}
          onDeleteField={handleDeleteField}
          onAddCategory={handleAddCategory}
          onDeleteCategory={handleDeleteCategory}
        />
      )}

      {page === 'overview' && (
        <Overview state={state} onNavigate={setPage} onJumpToDate={handleJumpToDate} />
      )}

      {page === 'progress' && <ProgressView state={state} onNavigate={setPage} />}

      {page === 'goals' && (
        <GoalsSettings
          state={state}
          syncStatus={syncStatus}
          onUpdateTargets={(targets: UserTargets) => {
            updateState((prev) => ({ ...prev, targets }), true);
            notify('Daily goals saved to backend');
          }}
          onUpdateStartDate={(startDate: string) => {
            updateState((prev) => ({ ...prev, startDate }), true);
            setSelectedDate(startDate);
            notify(`Start date updated to ${startDate}`, 'info');
          }}
          onImportState={(next) => {
            updateState(() => next, true);
            setSelectedDate(next.startDate);
            notify('Backup imported & saved to backend');
          }}
          onCreateServerBackup={() => void handleServerBackup()}
          onResetEmpty={() => void handleResetEmpty()}
        />
      )}

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </Layout>
  );
}

export default App;
