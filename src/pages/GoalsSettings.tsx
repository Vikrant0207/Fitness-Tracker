import React, { useEffect, useRef, useState } from 'react';
import { Target, Download, Upload, Database, Calendar, Server, Save } from 'lucide-react';
import type { AppState, SyncStatus, UserTargets } from '../types';
import { exportStateAsJson } from '../lib/storage';
import { displayToKm, kmToDisplay, roundTo } from '../lib/stats';

interface GoalsSettingsProps {
  state: AppState;
  syncStatus: SyncStatus;
  onUpdateTargets: (targets: UserTargets) => void;
  onUpdateStartDate: (date: string) => void;
  onImportState: (next: AppState) => void;
  onCreateServerBackup: () => void;
  onResetEmpty: () => void;
}

export function GoalsSettings({
  state,
  syncStatus,
  onUpdateTargets,
  onUpdateStartDate,
  onImportState,
  onCreateServerBackup,
  onResetEmpty,
}: GoalsSettingsProps) {
  const [targets, setTargets] = useState<UserTargets>(state.targets);
  const [startDate, setStartDate] = useState(state.startDate);
  const [runDistInput, setRunDistInput] = useState(() =>
    String(roundTo(kmToDisplay(state.targets.dailyRunDistanceKm, state.units), 2))
  );
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTargets(state.targets);
    setStartDate(state.startDate);
    setRunDistInput(String(roundTo(kmToDisplay(state.targets.dailyRunDistanceKm, state.units), 2)));
  }, [state.targets, state.startDate, state.units]);

  const distUnit = state.units === 'imperial' ? 'mi' : 'km';
  const lastSavedStr = state.updatedAt ? new Date(state.updatedAt).toLocaleString() : 'Not saved yet';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDisplay = parseFloat(runDistInput);
    const nextRunDistKm =
      !isNaN(parsedDisplay) && parsedDisplay >= 0
        ? roundTo(displayToKm(parsedDisplay, state.units), 4)
        : targets.dailyRunDistanceKm;
    onUpdateTargets({ ...targets, dailyRunDistanceKm: nextRunDistKm });
    if (startDate && startDate !== state.startDate) {
      onUpdateStartDate(startDate);
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (parsed && typeof parsed === 'object' && parsed.logsByDate) {
          onImportState(parsed);
        }
      } catch {
        // ignore bad JSON
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 animate-enter">
      <form onSubmit={handleSave} className="card p-5 space-y-5">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5" style={{ color: 'var(--accent)' }} />
          <div>
            <h2 className="font-bold text-base">Daily Goals &amp; Start Date</h2>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Target lines appear on your Progress charts and guide your daily coaching tips.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label className="text-xs font-semibold flex items-center gap-1 mb-1" style={{ color: 'var(--ink-secondary)' }}>
              <Calendar className="w-3.5 h-3.5" />
              Tracking Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-field w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
              Daily Run Distance ({distUnit})
            </label>
            <input
              type="number"
              step="any"
              min={0}
              value={runDistInput}
              onChange={(e) => setRunDistInput(e.target.value)}
              className="input-field w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
              Daily Walking Steps
            </label>
            <input
              type="number"
              step={500}
              min={0}
              value={targets.dailyWalkSteps}
              onChange={(e) => setTargets({ ...targets, dailyWalkSteps: parseInt(e.target.value, 10) || 0 })}
              className="input-field w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
              Daily Push Ups (reps)
            </label>
            <input
              type="number"
              step={5}
              min={0}
              value={targets.dailyPushUps}
              onChange={(e) => setTargets({ ...targets, dailyPushUps: parseInt(e.target.value, 10) || 0 })}
              className="input-field w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
              Daily Sit Ups (reps)
            </label>
            <input
              type="number"
              step={5}
              min={0}
              value={targets.dailySitUps}
              onChange={(e) => setTargets({ ...targets, dailySitUps: parseInt(e.target.value, 10) || 0 })}
              className="input-field w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
              Daily Squats (reps)
            </label>
            <input
              type="number"
              step={5}
              min={0}
              value={targets.dailySquats}
              onChange={(e) => setTargets({ ...targets, dailySquats: parseInt(e.target.value, 10) || 0 })}
              className="input-field w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary px-5 py-2 text-sm cursor-pointer">
            Save Goals
          </button>
        </div>
      </form>

      {/* Backend Storage Status */}
      <section className="card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: syncStatus === 'error' ? 'var(--accent-soft)' : 'var(--emerald-soft)',
                color: syncStatus === 'error' ? 'var(--accent)' : 'var(--emerald)',
              }}
            >
              <Server className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Backend Database Storage</h3>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Saved permanently on disk in <code className="font-mono-num">server/data/fitness-data.json</code>
              </p>
            </div>
          </div>
          <span
            className="text-xs font-bold px-2.5 py-1 rounded-full"
            style={{
              backgroundColor: syncStatus === 'error' ? 'var(--accent-soft)' : 'var(--emerald-soft)',
              color: syncStatus === 'error' ? 'var(--accent)' : 'var(--emerald)',
            }}
          >
            {syncStatus === 'error' ? 'Disconnected' : syncStatus === 'saving' ? 'Saving...' : 'Connected'}
          </span>
        </div>

        <div
          className="text-xs px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
        >
          <span>Last saved to backend: <strong style={{ color: 'var(--ink)' }}>{lastSavedStr}</strong></span>
          <span>Logged days on server: <strong className="font-mono-num" style={{ color: 'var(--ink)' }}>{Object.keys(state.logsByDate).length}</strong></span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onCreateServerBackup}
            className="btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Server Snapshot
          </button>
          <button
            type="button"
            onClick={() => exportStateAsJson(state)}
            className="btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import JSON
          </button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleImport} />
          <button
            type="button"
            onClick={onResetEmpty}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            title="Automatically saves a backup snapshot on the server first"
          >
            <Database className="w-3.5 h-3.5" />
            Clear All Entries
          </button>
        </div>
      </section>
    </div>
  );
}
