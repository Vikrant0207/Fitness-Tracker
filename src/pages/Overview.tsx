import React, { useMemo } from 'react';
import {
  Zap,
  Footprints,
  Dumbbell,
  ArrowRight,
  Sparkles,
  Calendar,
  Check,
} from 'lucide-react';
import type { AppState, PageId } from '../types';
import { formatShortDate, isFutureDateKey } from '../data/defaults';
import {
  avgPaceSeconds,
  computeRangeStats,
  dayHasAnyData,
  formatNumberCompact,
  formatSecondsToPace,
  generateCoachInsights,
  kmToDisplay,
  paceSecPerKmToDisplay,
  sumFieldNumeric,
} from '../lib/stats';

interface OverviewProps {
  state: AppState;
  onNavigate: (page: PageId) => void;
  onJumpToDate: (date: string) => void;
}

export function Overview({ state, onNavigate, onJumpToDate }: OverviewProps) {
  const stats = useMemo(() => computeRangeStats(state), [state]);
  const insights = useMemo(() => generateCoachInsights(state), [state]);
  const distUnit = state.units === 'imperial' ? 'mi' : 'km';
  const paceUnit = state.units === 'imperial' ? 'min/mi' : 'min/km';
  const exCat = state.categories.find((c) => c.id === 'exercise');
  const exerciseFields = exCat?.fields || [];

  return (
    <div className="space-y-6 animate-enter">
      {/* Header Banner */}
      <div className="card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            Tracking window: {formatShortDate(state.startDate)} → Today ({stats.totalDays} days)
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
            {stats.activeDays === 0
              ? 'Ready for your inputs'
              : `${stats.activeDays} of ${stats.totalDays} days logged`}
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-secondary)' }}>
            {stats.activeDays === 0
              ? `Your sheet starts 6 days ago (${state.startDate}). Enter your running, walking, and exercise stats to see live progress.`
              : 'Every number below comes directly from your own logged entries.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onJumpToDate(stats.missingDates[0] || state.startDate)}
          className="btn-primary px-4 py-2.5 text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{stats.missingDates.length > 0 ? `Log ${formatShortDate(stats.missingDates[0])}` : 'Open Daily Log'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Summary Totals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Running Total */}
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              Running
            </span>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono-num text-3xl font-extrabold">{formatNumberCompact(stats.totalRunDist, 2)}</span>
            <span className="text-sm font-semibold" style={{ color: 'var(--ink-muted)' }}>{distUnit}</span>
          </div>
          <div className="flex items-center justify-between text-xs pt-2 border-t" style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}>
            <span>Avg Pace</span>
            <strong className="font-mono-num" style={{ color: 'var(--ink)' }}>
              {formatSecondsToPace(stats.avgPace)} {stats.avgPace ? paceUnit : ''}
            </strong>
          </div>
        </div>

        {/* Walking Total */}
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              Walking
            </span>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'var(--blue-soft)', color: 'var(--blue)' }}>
              <Footprints className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono-num text-3xl font-extrabold">{stats.totalWalkSteps.toLocaleString()}</span>
            <span className="text-sm font-semibold" style={{ color: 'var(--ink-muted)' }}>steps</span>
          </div>
          <div className="flex items-center justify-between text-xs pt-2 border-t" style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}>
            <span>{formatNumberCompact(stats.totalWalkDist, 2)} {distUnit}</span>
            <strong className="font-mono-num" style={{ color: 'var(--ink)' }}>{stats.totalWalkTime} min</strong>
          </div>
        </div>

        {/* Physical Exercise Totals */}
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              Physical Exercise
            </span>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}>
              <Dumbbell className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-1.5">
            {exerciseFields.slice(0, 4).map((f) => (
              <div key={f.id} className="flex items-center justify-between text-sm">
                <span style={{ color: 'var(--ink-secondary)' }}>{f.label}</span>
                <span className="font-mono-num font-bold">
                  {formatNumberCompact(stats.exerciseTotals[f.id] || 0)} {f.unit}
                </span>
              </div>
            ))}
            {exerciseFields.length > 4 && (
              <button
                type="button"
                onClick={() => onNavigate('log')}
                className="text-xs font-semibold cursor-pointer"
                style={{ color: 'var(--emerald)' }}
              >
                +{exerciseFields.length - 4} more exercises →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Coach Insights */}
      <div className="card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'var(--purple-soft)', color: 'var(--purple)' }}>
            <Sparkles className="w-4 h-4" />
          </div>
          <h3 className="font-bold text-sm">Next Steps &amp; Insights</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {insights.map((ins) => (
            <div
              key={ins.id}
              className="p-4 rounded-xl border flex flex-col justify-between gap-2.5"
              style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border)' }}
            >
              <div>
                <div className="text-sm font-bold leading-snug">{ins.title}</div>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {ins.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => (ins.targetDate ? onJumpToDate(ins.targetDate) : onNavigate(ins.targetPage))}
                className="text-xs font-bold inline-flex items-center gap-1 cursor-pointer self-start"
                style={{ color: 'var(--accent)' }}
              >
                {ins.actionLabel} <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Day-by-Day Table (6 days ago -> Today) */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4" style={{ color: 'var(--ink-secondary)' }} />
            <h3 className="font-bold text-sm">Day-by-Day Log Table</h3>
          </div>
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Click any row to edit</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-[11px] font-bold uppercase tracking-wider border-b"
                style={{ color: 'var(--ink-muted)', borderColor: 'var(--border)', backgroundColor: 'var(--bg-muted)' }}
              >
                <th className="text-left px-4 py-2.5 whitespace-nowrap">Day</th>
                <th className="text-right px-3 py-2.5 whitespace-nowrap">Run ({distUnit})</th>
                <th className="text-right px-3 py-2.5 whitespace-nowrap">Pace</th>
                <th className="text-right px-3 py-2.5 whitespace-nowrap">Walk ({distUnit})</th>
                <th className="text-right px-3 py-2.5 whitespace-nowrap">Time</th>
                <th className="text-right px-3 py-2.5 whitespace-nowrap">Steps</th>
                {exerciseFields.slice(0, 3).map((f) => (
                  <th key={f.id} className="text-right px-3 py-2.5 whitespace-nowrap">
                    {f.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {stats.keys.map((key) => {
                const log = state.logsByDate[key];
                const filled = dayHasAnyData(log);
                const rDist = kmToDisplay(sumFieldNumeric(log, 'running', 'distance'), state.units);
                const rPaceRaw = avgPaceSeconds(log, 'running', 'pace');
                const rPace = rPaceRaw ? paceSecPerKmToDisplay(rPaceRaw, state.units) : null;
                const wDist = kmToDisplay(sumFieldNumeric(log, 'walking', 'distance'), state.units);
                const wTime = sumFieldNumeric(log, 'walking', 'time');
                const wSteps = sumFieldNumeric(log, 'walking', 'steps');
                return (
                  <tr
                    key={key}
                    onClick={() => onJumpToDate(key)}
                    className="cursor-pointer hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <td className="px-4 py-3 whitespace-nowrap font-semibold">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: filled ? 'var(--emerald-soft)' : 'var(--bg-muted)',
                            color: filled ? 'var(--emerald)' : 'var(--ink-muted)',
                          }}
                        >
                          {filled ? <Check className="w-3 h-3" /> : <span className="w-1.5 h-1.5 rounded-full bg-current" />}
                        </span>
                        <span>{formatShortDate(key)}</span>
                        {isFutureDateKey(key) && (
                          <span
                            className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full"
                            style={{ backgroundColor: 'var(--blue-soft)', color: 'var(--blue)' }}
                          >
                            Future
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono-num">{rDist > 0 ? formatNumberCompact(rDist, 2) : '—'}</td>
                    <td className="px-3 py-3 text-right font-mono-num">{rPace ? formatSecondsToPace(rPace) : '—'}</td>
                    <td className="px-3 py-3 text-right font-mono-num">{wDist > 0 ? formatNumberCompact(wDist, 2) : '—'}</td>
                    <td className="px-3 py-3 text-right font-mono-num">{wTime > 0 ? `${wTime}m` : '—'}</td>
                    <td className="px-3 py-3 text-right font-mono-num">{wSteps > 0 ? wSteps.toLocaleString() : '—'}</td>
                    {exerciseFields.slice(0, 3).map((f) => {
                      const val = sumFieldNumeric(log, 'exercise', f.id);
                      return (
                        <td key={f.id} className="px-3 py-3 text-right font-mono-num">
                          {val > 0 ? formatNumberCompact(val) : '—'}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
