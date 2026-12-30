import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { Trophy, ArrowRight } from 'lucide-react';
import type { AppState, PageId } from '../types';
import { formatShortDate } from '../data/defaults';
import {
  avgPaceSeconds,
  computeRangeStats,
  formatNumberCompact,
  formatSecondsToPace,
  kmToDisplay,
  paceSecPerKmToDisplay,
  roundTo,
  sumFieldNumeric,
} from '../lib/stats';

interface ProgressViewProps {
  state: AppState;
  onNavigate: (page: PageId) => void;
}

export function ProgressView({ state, onNavigate }: ProgressViewProps) {
  const stats = useMemo(() => computeRangeStats(state), [state]);
  const distUnit = state.units === 'imperial' ? 'mi' : 'km';
  const paceUnit = state.units === 'imperial' ? 'min/mi' : 'min/km';
  const exCat = state.categories.find((c) => c.id === 'exercise');
  const exerciseFields = exCat?.fields || [];

  const [selectedExId, setSelectedExId] = useState<string>(exerciseFields[0]?.id || 'push-ups');
  const activeExField = exerciseFields.find((f) => f.id === selectedExId) || exerciseFields[0];

  const chartData = useMemo(() => {
    return stats.keys.map((key) => {
      const log = state.logsByDate[key];
      const [, m, d] = key.split('-');
      const rPaceSecRaw = avgPaceSeconds(log, 'running', 'pace');
      const rPaceSec = rPaceSecRaw ? paceSecPerKmToDisplay(rPaceSecRaw, state.units) : null;
      const row: Record<string, string | number | null> = {
        date: key,
        label: `${Number(m)}/${Number(d)}`,
        runDist: roundTo(kmToDisplay(sumFieldNumeric(log, 'running', 'distance'), state.units), 2),
        runPaceMin: rPaceSec ? roundTo(rPaceSec / 60, 2) : null,
        walkDist: roundTo(kmToDisplay(sumFieldNumeric(log, 'walking', 'distance'), state.units), 2),
        walkTime: sumFieldNumeric(log, 'walking', 'time'),
        walkSteps: sumFieldNumeric(log, 'walking', 'steps'),
      };
      for (const f of exerciseFields) {
        row[`ex_${f.id}`] = sumFieldNumeric(log, 'exercise', f.id);
      }
      return row;
    });
  }, [stats.keys, state.logsByDate, exerciseFields, state.units]);

  const runDistTargetDisplay = roundTo(kmToDisplay(state.targets.dailyRunDistanceKm, state.units), 2);

  if (stats.activeDays === 0) {
    return (
      <div className="card p-10 text-center space-y-3 animate-enter">
        <Trophy className="w-10 h-10 mx-auto" style={{ color: 'var(--ink-muted)' }} />
        <h2 className="text-lg font-extrabold">No data entered yet</h2>
        <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--ink-secondary)' }}>
          Once you start entering your Running, Walking, and Physical Exercise numbers (starting from {state.startDate}), your charts and personal bests will appear here automatically.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('log')}
          className="btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2 cursor-pointer mt-2"
        >
          Go to Daily Log
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-enter">
      {/* Personal Bests Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card p-4">
          <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--ink-muted)' }}>Longest Run</div>
          <div className="font-mono-num text-xl font-extrabold mt-1" style={{ color: 'var(--accent)' }}>
            {stats.bestRunDist > 0 ? `${formatNumberCompact(stats.bestRunDist, 2)} ${distUnit}` : '—'}
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {stats.bestRunDistDate ? formatShortDate(stats.bestRunDistDate) : 'No runs yet'}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--ink-muted)' }}>Best Pace</div>
          <div className="font-mono-num text-xl font-extrabold mt-1" style={{ color: 'var(--accent)' }}>
            {stats.bestRunPace ? `${formatSecondsToPace(stats.bestRunPace)}` : '—'}
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {stats.bestRunPaceDate ? `${paceUnit} · ${formatShortDate(stats.bestRunPaceDate)}` : 'No pace yet'}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--ink-muted)' }}>Most Steps</div>
          <div className="font-mono-num text-xl font-extrabold mt-1" style={{ color: 'var(--blue)' }}>
            {stats.bestSteps > 0 ? stats.bestSteps.toLocaleString() : '—'}
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {stats.bestStepsDate ? formatShortDate(stats.bestStepsDate) : 'No steps yet'}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--ink-muted)' }}>Best Push Ups</div>
          <div className="font-mono-num text-xl font-extrabold mt-1" style={{ color: 'var(--emerald)' }}>
            {stats.exerciseBests['push-ups']?.value ? `${stats.exerciseBests['push-ups'].value} reps` : '—'}
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {stats.exerciseBests['push-ups']?.date ? formatShortDate(stats.exerciseBests['push-ups'].date) : 'Not logged'}
          </div>
        </div>
      </div>

      {/* Running Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-5 space-y-3">
          <div>
            <h3 className="font-bold text-sm">Running Distance ({distUnit})</h3>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>Daily distance logged since {state.startDate}</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number) => [`${v} ${distUnit}`, 'Distance']}
                  contentStyle={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 12, fontSize: 12 }}
                />
                <ReferenceLine y={runDistTargetDisplay} stroke="var(--accent)" strokeDasharray="4 4" />
                <Bar dataKey="runDist" fill="var(--accent)" radius={[6, 6, 3, 3]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 space-y-3">
          <div>
            <h3 className="font-bold text-sm">Running Pace ({paceUnit})</h3>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>Lower line = faster pace</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} />
                <YAxis reversed domain={['auto', 'auto']} axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number) => [`${formatSecondsToPace(v * 60)} ${paceUnit}`, 'Pace']}
                  contentStyle={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 12, fontSize: 12 }}
                />
                <Line type="monotone" dataKey="runPaceMin" connectNulls stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 4, fill: 'var(--accent)' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Walking Steps & Time */}
      <div className="card p-5 space-y-3">
        <div>
          <h3 className="font-bold text-sm">Walking Steps</h3>
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            Daily goal: {state.targets.dailyWalkSteps.toLocaleString()} steps · Total: {stats.totalWalkSteps.toLocaleString()} steps
          </p>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} />
              <Tooltip
                formatter={(v: number) => [v.toLocaleString(), 'Steps']}
                contentStyle={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 12, fontSize: 12 }}
              />
              <ReferenceLine y={state.targets.dailyWalkSteps} stroke="var(--blue)" strokeDasharray="4 4" />
              <Bar dataKey="walkSteps" fill="var(--blue)" radius={[6, 6, 3, 3]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Physical Exercise Chart (supports custom exercises added via '+') */}
      {activeExField && (
        <div className="card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm">Physical Exercise Progress</h3>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Pick any exercise (including custom ones added with +)
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {exerciseFields.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedExId(f.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: activeExField.id === f.id ? 'var(--emerald)' : 'var(--bg-muted)',
                    borderColor: activeExField.id === f.id ? 'var(--emerald)' : 'var(--border)',
                    color: activeExField.id === f.id ? '#fff' : 'var(--ink-secondary)',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number) => [`${v} ${activeExField.unit}`, activeExField.label]}
                  contentStyle={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 12, fontSize: 12 }}
                />
                <Bar dataKey={`ex_${activeExField.id}`} fill="var(--emerald)" radius={[6, 6, 3, 3]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
