import type { ActivityCategoryDef, AppState, CoachInsight, CustomFieldDef, DayLog, UnitSystem } from '../types';
import { daysAgoKey, formatShortDate, getDateRangeKeys } from '../data/defaults';

export const MI_TO_KM = 1.609344; // Exact international mile definition
export const KM_TO_MI = 1 / MI_TO_KM;

export function roundTo(num: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(num * factor) / factor;
}

export function kmToDisplay(km: number, units: UnitSystem): number {
  return units === 'imperial' ? km * KM_TO_MI : km;
}

export function displayToKm(value: number, units: UnitSystem): number {
  return units === 'imperial' ? value * MI_TO_KM : value;
}

export function paceSecPerKmToDisplay(secPerKm: number, units: UnitSystem): number {
  return units === 'imperial' ? secPerKm * MI_TO_KM : secPerKm;
}

export function displayPaceSecToPerKm(sec: number, units: UnitSystem): number {
  return units === 'imperial' ? sec / MI_TO_KM : sec;
}

export function isDistanceUnit(unit: string): boolean {
  return unit === 'km';
}

export function isPaceUnit(unit: string): boolean {
  return unit === 'min/km';
}

export function convertFieldValueForDisplay(raw: string, fieldUnit: string, units: UnitSystem): string {
  const trimmed = raw.trim();
  if (!trimmed || units === 'metric') return raw;

  if (isDistanceUnit(fieldUnit)) {
    const n = parseFloat(trimmed);
    if (isNaN(n) || n < 0) return raw;
    if (n === 0) return '0';
    return String(roundTo(n * KM_TO_MI, 2));
  }

  if (isPaceUnit(fieldUnit)) {
    const sec = parsePaceToSeconds(trimmed);
    if (!sec) return trimmed === '0' ? '0' : raw;
    return formatSecondsToPace(sec * MI_TO_KM);
  }

  return raw;
}

export function convertFieldValueToCanonical(raw: string, fieldUnit: string, units: UnitSystem): string {
  const trimmed = raw.trim();
  if (!trimmed || units === 'metric') return raw;

  if (isDistanceUnit(fieldUnit)) {
    const n = parseFloat(trimmed);
    if (isNaN(n) || n < 0) return raw;
    if (n === 0) return '0';
    return String(roundTo(n * MI_TO_KM, 4));
  }

  if (isPaceUnit(fieldUnit)) {
    const sec = parsePaceToSeconds(trimmed);
    if (!sec) return trimmed === '0' ? '0' : raw;
    return formatSecondsToPace(sec / MI_TO_KM);
  }

  return raw;
}

export function parsePaceToSeconds(paceStr: string): number | null {
  const cleaned = paceStr.trim();
  if (!cleaned) return null;
  if (cleaned.includes(':')) {
    const [mPart, sPart] = cleaned.split(':');
    const m = parseInt(mPart, 10);
    const s = parseInt(sPart, 10);
    if (isNaN(m) || isNaN(s) || m < 0 || s < 0 || s >= 60) return null;
    const total = m * 60 + s;
    return total > 0 ? total : null;
  }
  const num = parseFloat(cleaned);
  if (isNaN(num) || num <= 0) return null;
  return Math.round(num * 60);
}

export function formatSecondsToPace(totalSec: number | null): string {
  if (!totalSec || totalSec <= 0 || !isFinite(totalSec)) return '—';
  const mins = Math.floor(totalSec / 60);
  const secs = Math.round(totalSec % 60);
  if (secs === 60) return `${mins + 1}:00`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationFromSec(totalSec: number | null): string {
  if (!totalSec || totalSec <= 0 || !isFinite(totalSec)) return '—';
  const rounded = Math.round(totalSec);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function getDisplayUnit(field: CustomFieldDef, units: UnitSystem): string {
  if (field.unit === 'km') return units === 'imperial' ? 'mi' : 'km';
  if (field.unit === 'min/km') return units === 'imperial' ? 'min/mi' : 'min/km';
  return field.unit;
}

export function getFieldValues(log: DayLog | undefined, categoryId: string, fieldId: string): string[] {
  const vals = log?.entries?.[categoryId]?.[fieldId]?.values;
  if (!vals || vals.length === 0) return [''];
  return vals;
}

export function sumFieldNumeric(log: DayLog | undefined, categoryId: string, fieldId: string): number {
  const vals = getFieldValues(log, categoryId, fieldId);
  return vals.reduce((sum, raw) => {
    const n = parseFloat(raw);
    return !isNaN(n) && n > 0 ? sum + n : sum;
  }, 0);
}

export function avgPaceSeconds(log: DayLog | undefined, categoryId = 'running', fieldId = 'pace'): number | null {
  const vals = getFieldValues(log, categoryId, fieldId);
  const parsed = vals.map(parsePaceToSeconds).filter((v): v is number => v !== null && v > 0);
  if (parsed.length === 0) return null;
  return parsed.reduce((a, b) => a + b, 0) / parsed.length;
}

export function dayHasAnyData(log: DayLog | undefined): boolean {
  if (!log) return false;
  if (log.notes && log.notes.trim().length > 0) return true;
  for (const cat of Object.values(log.entries || {})) {
    for (const fe of Object.values(cat || {})) {
      if (fe.values.some((v) => v.trim().length > 0 && v.trim() !== '0')) return true;
    }
  }
  return false;
}

export function dayFilledCount(log: DayLog | undefined): number {
  if (!log) return 0;
  let count = 0;
  for (const cat of Object.values(log.entries || {})) {
    for (const fe of Object.values(cat || {})) {
      if (fe.values.some((v) => v.trim().length > 0)) count++;
    }
  }
  return count;
}

export function categoryHasDayData(log: DayLog | undefined, cat: ActivityCategoryDef): boolean {
  if (!log) return false;
  return cat.fields.some((f) =>
    getFieldValues(log, cat.id, f.id).some((v) => v.trim().length > 0)
  );
}

export function formatNumberCompact(num: number, decimals = 1): string {
  if (num === 0) return '0';
  if (Number.isInteger(num)) return num.toLocaleString();
  return Number(num.toFixed(decimals)).toLocaleString();
}

export function computeRangeStats(state: AppState) {
  const today = daysAgoKey(0);
  // Include all dates from startDate through today AND any future dates that have logged data
  const loggedFutureKeys = Object.keys(state.logsByDate)
    .filter((k) => k > today && dayHasAnyData(state.logsByDate[k]))
    .sort();
  const maxEnd =
    loggedFutureKeys.length > 0 ? loggedFutureKeys[loggedFutureKeys.length - 1] : today;
  const keys = getDateRangeKeys(state.startDate, maxEnd);
  const keysUpToToday = keys.filter((k) => k <= today);
  const activeUpToToday = keysUpToToday.filter((k) => dayHasAnyData(state.logsByDate[k])).length;
  const futureLoggedCount = loggedFutureKeys.length;
  let activeDays = 0;
  let totalRunDist = 0;
  const runPaces: number[] = [];
  let bestRunPace: number | null = null;
  let bestRunDist = 0;
  let bestRunDistDate = '';
  let bestRunPaceDate = '';

  let totalWalkDist = 0;
  let totalWalkTime = 0;
  let totalWalkSteps = 0;
  let bestSteps = 0;
  let bestStepsDate = '';

  const exerciseTotals: Record<string, number> = {};
  const exerciseBests: Record<string, { value: number; date: string }> = {};

  const exCat = state.categories.find((c) => c.id === 'exercise');
  const exerciseFields = exCat?.fields || [];

  for (const key of keys) {
    const log = state.logsByDate[key];
    if (dayHasAnyData(log)) activeDays++;

    const rDist = sumFieldNumeric(log, 'running', 'distance');
    const rPace = avgPaceSeconds(log, 'running', 'pace');
    totalRunDist += rDist;
    if (rDist > bestRunDist) {
      bestRunDist = rDist;
      bestRunDistDate = key;
    }
    if (rPace !== null) {
      runPaces.push(rPace);
      if (bestRunPace === null || rPace < bestRunPace) {
        bestRunPace = rPace;
        bestRunPaceDate = key;
      }
    }

    const wDist = sumFieldNumeric(log, 'walking', 'distance');
    const wTime = sumFieldNumeric(log, 'walking', 'time');
    const wSteps = sumFieldNumeric(log, 'walking', 'steps');
    totalWalkDist += wDist;
    totalWalkTime += wTime;
    totalWalkSteps += wSteps;
    if (wSteps > bestSteps) {
      bestSteps = wSteps;
      bestStepsDate = key;
    }

    for (const f of exerciseFields) {
      const v = sumFieldNumeric(log, 'exercise', f.id);
      exerciseTotals[f.id] = (exerciseTotals[f.id] || 0) + v;
      if (v > (exerciseBests[f.id]?.value || 0)) {
        exerciseBests[f.id] = { value: v, date: key };
      }
    }
  }

  const avgPaceKm = runPaces.length > 0 ? runPaces.reduce((a, b) => a + b, 0) / runPaces.length : null;
  // Only flag past / today dates as missing (don't nag about empty future dates)
  const missingDates = keysUpToToday.filter((k) => !dayHasAnyData(state.logsByDate[k]));

  const convertDist = (km: number) => roundTo(kmToDisplay(km, state.units), 2);
  const convertPace = (sec: number | null) =>
    sec !== null ? paceSecPerKmToDisplay(sec, state.units) : null;

  return {
    keys,
    totalDays: keysUpToToday.length,
    activeDays,
    activeUpToToday,
    futureLoggedCount,
    missingDates,
    totalRunDist: convertDist(totalRunDist),
    avgPace: convertPace(avgPaceKm),
    bestRunPace: convertPace(bestRunPace),
    bestRunPaceDate,
    bestRunDist: convertDist(bestRunDist),
    bestRunDistDate,
    totalWalkDist: convertDist(totalWalkDist),
    totalWalkTime: Math.round(totalWalkTime),
    totalWalkSteps: Math.round(totalWalkSteps),
    bestSteps: Math.round(bestSteps),
    bestStepsDate,
    avgDailySteps: keys.length > 0 ? Math.round(totalWalkSteps / keys.length) : 0,
    exerciseTotals,
    exerciseBests,
  };
}

export function generateCoachInsights(state: AppState): CoachInsight[] {
  const stats = computeRangeStats(state);
  const insights: CoachInsight[] = [];

  if (stats.activeDays === 0) {
    return [
      {
        id: 'ci-start',
        tone: 'focus',
        title: `Start logging from ${formatShortDate(state.startDate)}`,
        detail: `Enter your running, walking, and exercise numbers starting 6 days ago (${state.startDate}) to unlock trend charts, personal bests, and tailored coaching.`,
        actionLabel: 'Go to Day 1',
        targetDate: state.startDate,
        targetPage: 'log',
      },
    ];
  }

  if (stats.missingDates.length > 0) {
    const firstMissing = stats.missingDates[0];
    insights.push({
      id: 'ci-missing',
      tone: 'focus',
      title: `${stats.missingDates.length} day${stats.missingDates.length > 1 ? 's' : ''} left to fill in`,
      detail: `You've logged ${stats.activeDays} of ${stats.totalDays} days since ${state.startDate}. Next open day is ${formatShortDate(firstMissing)}.`,
      actionLabel: `Log ${formatShortDate(firstMissing)}`,
      targetDate: firstMissing,
      targetPage: 'log',
    });
  }

  // Pace insight
  if (stats.bestRunPace !== null) {
    const distUnit = state.units === 'imperial' ? 'min/mi' : 'min/km';
    insights.push({
      id: 'ci-pace',
      tone: 'positive',
      title: `Fastest pace so far: ${formatSecondsToPace(stats.bestRunPace)} ${distUnit}`,
      detail: `Logged on ${formatShortDate(stats.bestRunPaceDate)}. Keep most runs comfortable and try 1 slightly faster finish each week.`,
      actionLabel: 'View Trends',
      targetPage: 'progress',
    });
  }

  // Walking steps check
  const loggedWalkDays = stats.keys.filter((k) => sumFieldNumeric(state.logsByDate[k], 'walking', 'steps') > 0);
  if (loggedWalkDays.length > 0) {
    const avgOnLogged = Math.round(stats.totalWalkSteps / loggedWalkDays.length);
    const diff = state.targets.dailyWalkSteps - avgOnLogged;
    if (diff > 0) {
      insights.push({
        id: 'ci-steps',
        tone: 'info',
        title: `Add ~${diff.toLocaleString()} steps/day to hit goal`,
        detail: `Your average across logged walking days is ${avgOnLogged.toLocaleString()} steps vs your ${state.targets.dailyWalkSteps.toLocaleString()} target. A 15-minute brisk walk adds ~1,500 steps.`,
        actionLabel: 'Log Today',
        targetDate: daysAgoKey(0),
        targetPage: 'log',
      });
    } else {
      insights.push({
        id: 'ci-steps-hit',
        tone: 'positive',
        title: `Crushing your daily step goal!`,
        detail: `Averaging ${avgOnLogged.toLocaleString()} steps across logged days—ahead of your ${state.targets.dailyWalkSteps.toLocaleString()} target.`,
        actionLabel: 'Raise Goal',
        targetPage: 'goals',
      });
    }
  }

  // Exercise progression check
  const pushBest = stats.exerciseBests['push-ups']?.value || 0;
  if (pushBest > 0 && insights.length < 3) {
    insights.push({
      id: 'ci-ex-push',
      tone: 'positive',
      title: `Next micro-goal: ${pushBest + 5} push ups`,
      detail: `Your best day so far is ${pushBest} push ups. Use the + button to split reps into manageable sets and build volume safely.`,
      actionLabel: 'Log Exercise',
      targetDate: daysAgoKey(0),
      targetPage: 'log',
    });
  }

  return insights.slice(0, 3);
}
