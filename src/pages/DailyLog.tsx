import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  X,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Footprints,
  Dumbbell,
  Zap,
  Sparkles,
  Check,
  Clock,
  FolderPlus,
} from 'lucide-react';
import type {
  ActivityCategoryDef,
  AppState,
  CategoryAccent,
  CustomFieldDef,
  FieldInputType,
  UnitSystem,
} from '../types';
import {
  addDaysKey,
  daysAgoKey,
  formatPillDate,
  formatShortDate,
  getDateRangeKeys,
  isFutureDateKey,
} from '../data/defaults';
import {
  avgPaceSeconds,
  convertFieldValueForDisplay,
  convertFieldValueToCanonical,
  dayHasAnyData,
  formatDurationFromSec,
  formatNumberCompact,
  formatSecondsToPace,
  getDisplayUnit,
  getFieldValues,
  isDistanceUnit,
  isPaceUnit,
  kmToDisplay,
  paceSecPerKmToDisplay,
  roundTo,
  sumFieldNumeric,
} from '../lib/stats';
import { Modal } from '../components/Modal';
import { DatePickerPopover } from '../components/DatePickerPopover';

interface DailyLogProps {
  state: AppState;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onUpdateFieldValues: (date: string, categoryId: string, fieldId: string, values: string[]) => void;
  onUpdateNotes: (date: string, notes: string) => void;
  onAddField: (categoryId: string, field: CustomFieldDef) => void;
  onDeleteField: (categoryId: string, fieldId: string) => void;
  onAddCategory: (category: ActivityCategoryDef) => void;
  onDeleteCategory: (categoryId: string) => void;
}

const ACCENT_MAP: Record<CategoryAccent, { fg: string; bg: string }> = {
  coral: { fg: 'var(--accent)', bg: 'var(--accent-soft)' },
  blue: { fg: 'var(--blue)', bg: 'var(--blue-soft)' },
  emerald: { fg: 'var(--emerald)', bg: 'var(--emerald-soft)' },
  amber: { fg: 'var(--amber)', bg: 'var(--amber-soft)' },
  purple: { fg: 'var(--purple)', bg: 'var(--purple-soft)' },
};

const QUICK_FIELD_SUGGESTIONS: Record<string, { label: string; unit: string; inputType: FieldInputType; placeholder: string }[]> = {
  running: [
    { label: 'Time', unit: 'min', inputType: 'number', placeholder: '25' },
    { label: 'Sprints', unit: 'reps', inputType: 'integer', placeholder: '6' },
    { label: 'Heart Rate', unit: 'bpm', inputType: 'integer', placeholder: '150' },
    { label: 'Elevation', unit: 'm', inputType: 'integer', placeholder: '40' },
    { label: 'Cadence', unit: 'spm', inputType: 'integer', placeholder: '175' },
  ],
  walking: [
    { label: 'Calories', unit: 'kcal', inputType: 'integer', placeholder: '220' },
    { label: 'Stairs', unit: 'floors', inputType: 'integer', placeholder: '8' },
    { label: 'Incline Walk', unit: 'min', inputType: 'number', placeholder: '15' },
    { label: 'Heart Rate', unit: 'bpm', inputType: 'integer', placeholder: '108' },
  ],
  exercise: [
    { label: 'Pull Ups', unit: 'reps', inputType: 'integer', placeholder: '10' },
    { label: 'Plank', unit: 'sec', inputType: 'integer', placeholder: '60' },
    { label: 'Lunges', unit: 'reps', inputType: 'integer', placeholder: '20' },
    { label: 'Burpees', unit: 'reps', inputType: 'integer', placeholder: '15' },
    { label: 'Jumping Jacks', unit: 'reps', inputType: 'integer', placeholder: '50' },
    { label: 'Dips', unit: 'reps', inputType: 'integer', placeholder: '12' },
    { label: 'Mountain Climbers', unit: 'reps', inputType: 'integer', placeholder: '30' },
  ],
};

function getCategoryIcon(catId: string) {
  if (catId === 'running') return Zap;
  if (catId === 'walking') return Footprints;
  if (catId === 'exercise') return Dumbbell;
  return Sparkles;
}

function UnitAwareInput({
  value,
  field,
  units,
  onChangeCanonical,
}: {
  value: string;
  field: CustomFieldDef;
  units: UnitSystem;
  onChangeCanonical: (canonical: string) => void;
}) {
  const needsConversion = isDistanceUnit(field.unit) || isPaceUnit(field.unit);
  const displayValue = useMemo(
    () => (needsConversion ? convertFieldValueForDisplay(value, field.unit, units) : value),
    [value, field.unit, units, needsConversion]
  );
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(displayValue);

  useEffect(() => {
    if (!focused) {
      setDraft(displayValue);
    }
  }, [displayValue, focused]);

  const placeholderText = field.placeholder
    ? convertFieldValueForDisplay(field.placeholder, field.unit, units)
    : field.inputType === 'pace'
    ? convertFieldValueForDisplay('5:30', 'min/km', units)
    : '0';

  return (
    <input
      type={field.inputType === 'pace' ? 'text' : 'number'}
      inputMode={field.inputType === 'integer' ? 'numeric' : field.inputType === 'pace' ? 'text' : 'decimal'}
      step={field.inputType === 'integer' ? 1 : 'any'}
      min={0}
      value={focused ? draft : displayValue}
      placeholder={placeholderText}
      onFocus={() => {
        setFocused(true);
        setDraft(displayValue);
      }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (needsConversion && units === 'imperial') {
          if (isPaceUnit(field.unit) && raw.trim().endsWith(':')) return;
          onChangeCanonical(convertFieldValueToCanonical(raw, field.unit, units));
        } else {
          onChangeCanonical(raw);
        }
      }}
      className="input-field px-3 py-2 text-sm font-mono-num font-semibold w-28 sm:w-32"
      style={{ backgroundColor: 'var(--bg-elevated)' }}
    />
  );
}

export function DailyLog({
  state,
  selectedDate,
  onSelectDate,
  onUpdateFieldValues,
  onUpdateNotes,
  onAddField,
  onDeleteField,
  onAddCategory,
  onDeleteCategory,
}: DailyLogProps) {
  const today = daysAgoKey(0);
  const loggedDateSet = useMemo(() => {
    const s = new Set<string>();
    for (const [k, log] of Object.entries(state.logsByDate)) {
      if (dayHasAnyData(log)) s.add(k);
    }
    return s;
  }, [state.logsByDate]);

  const dateKeys = useMemo(() => {
    const defaultFutureEnd = addDaysKey(today, 7);
    const loggedKeys = Array.from(loggedDateSet);
    const latestLogged = loggedKeys.length > 0 ? [...loggedKeys].sort().pop()! : today;
    const minStart = selectedDate < state.startDate ? selectedDate : state.startDate;
    let maxEnd = defaultFutureEnd;
    if (latestLogged > maxEnd) maxEnd = latestLogged;
    if (selectedDate > maxEnd) maxEnd = selectedDate;
    return getDateRangeKeys(minStart, maxEnd);
  }, [state.startDate, loggedDateSet, selectedDate, today]);
  const selectedIdx = dateKeys.indexOf(selectedDate);
  const isSelectedFuture = isFutureDateKey(selectedDate);
  const currentLog = state.logsByDate[selectedDate];

  const scrollStripRef = useRef<HTMLDivElement>(null);
  const selectedPillRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const container = scrollStripRef.current;
    const pill = selectedPillRef.current;
    if (!container || !pill) return;
    const targetLeft = pill.offsetLeft - container.clientWidth / 2 + pill.clientWidth / 2;
    container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, [selectedDate, dateKeys.length]);

  // Add Field / Exercise Modal
  const [addFieldCatId, setAddFieldCatId] = useState<string | null>(null);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldUnit, setNewFieldUnit] = useState('reps');
  const [newFieldType, setNewFieldType] = useState<FieldInputType>('integer');

  // Add Category Modal
  const [addCatOpen, setAddCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatAccent, setNewCatAccent] = useState<CategoryAccent>('purple');
  const [newCatFirstField, setNewCatFirstField] = useState('Duration');
  const [newCatFirstUnit, setNewCatFirstUnit] = useState('min');

  const activeCategoryForModal = state.categories.find((c) => c.id === addFieldCatId);

  const openAddField = (catId: string) => {
    setAddFieldCatId(catId);
    setNewFieldLabel('');
    if (catId === 'running') {
      setNewFieldUnit('km');
      setNewFieldType('number');
    } else if (catId === 'walking') {
      setNewFieldUnit('min');
      setNewFieldType('number');
    } else {
      setNewFieldUnit('reps');
      setNewFieldType('integer');
    }
  };

  const handleSaveNewField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addFieldCatId || !newFieldLabel.trim()) return;
    const id = `${newFieldLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`;
    onAddField(addFieldCatId, {
      id,
      label: newFieldLabel.trim(),
      unit: newFieldUnit.trim() || 'reps',
      inputType: newFieldType,
      placeholder: newFieldType === 'pace' ? '5:30' : '0',
      isDefault: false,
    });
    setAddFieldCatId(null);
    setNewFieldLabel('');
  };

  const handleQuickSuggestion = (sug: { label: string; unit: string; inputType: FieldInputType; placeholder: string }) => {
    if (!addFieldCatId) return;
    const id = `${sug.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`;
    onAddField(addFieldCatId, {
      id,
      label: sug.label,
      unit: sug.unit,
      inputType: sug.inputType,
      placeholder: sug.placeholder,
      isDefault: false,
    });
    setAddFieldCatId(null);
  };

  const handleSaveNewCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const catId = `cat-${newCatName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`;
    const firstLabel = newCatFirstField.trim() || 'Duration';
    onAddCategory({
      id: catId,
      name: newCatName.trim(),
      accent: newCatAccent,
      isDefault: false,
      fields: [
        {
          id: `${firstLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-3)}`,
          label: firstLabel,
          unit: newCatFirstUnit.trim() || 'min',
          inputType: 'number',
          placeholder: '0',
          isDefault: false,
        },
      ],
    });
    setAddCatOpen(false);
    setNewCatName('');
    setNewCatFirstField('Duration');
    setNewCatFirstUnit('min');
  };

  const handleValueChange = (catId: string, fieldId: string, idx: number, val: string) => {
    const existing = [...getFieldValues(currentLog, catId, fieldId)];
    existing[idx] = val;
    onUpdateFieldValues(selectedDate, catId, fieldId, existing);
  };

  const handleAddEntrySlot = (catId: string, fieldId: string) => {
    const existing = [...getFieldValues(currentLog, catId, fieldId)];
    existing.push('');
    onUpdateFieldValues(selectedDate, catId, fieldId, existing);
  };

  const handleRemoveEntrySlot = (catId: string, fieldId: string, idx: number) => {
    const existing = [...getFieldValues(currentLog, catId, fieldId)];
    if (existing.length <= 1) {
      existing[0] = '';
    } else {
      existing.splice(idx, 1);
    }
    onUpdateFieldValues(selectedDate, catId, fieldId, existing);
  };

  // Computed helpers for Running & Walking (calculated in canonical metric, converted for display)
  const runDistKmToday = sumFieldNumeric(currentLog, 'running', 'distance');
  const runPaceSecKmToday = avgPaceSeconds(currentLog, 'running', 'pace');
  const estRunTimeSec = runDistKmToday > 0 && runPaceSecKmToday ? runDistKmToday * runPaceSecKmToday : null;
  const runDistDisplayToday = kmToDisplay(runDistKmToday, state.units);
  const runPaceDisplayToday = runPaceSecKmToday ? paceSecPerKmToDisplay(runPaceSecKmToday, state.units) : null;
  const distUnitLabel = state.units === 'imperial' ? 'mi' : 'km';

  const walkDistKmToday = sumFieldNumeric(currentLog, 'walking', 'distance');
  const walkTimeToday = sumFieldNumeric(currentLog, 'walking', 'time');
  const walkSpeed =
    walkDistKmToday > 0 && walkTimeToday > 0
      ? kmToDisplay(walkDistKmToday, state.units) / (walkTimeToday / 60)
      : null;

  const goPrev = () => {
    onSelectDate(addDaysKey(selectedDate, -1));
  };
  const goNext = () => {
    onSelectDate(addDaysKey(selectedDate, 1));
  };

  return (
    <div className="space-y-5 animate-enter">
      {/* Date Strip Header (6 days ago -> Today -> Future dates) */}
      <div className="card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              Starts {formatShortDate(state.startDate)} ({state.startDate})
            </p>
            <div className="flex items-center gap-2 flex-wrap mt-0.5">
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {formatShortDate(selectedDate)}{' '}
                <span className="text-sm font-semibold" style={{ color: 'var(--ink-muted)' }}>
                  · {selectedDate}
                </span>
              </h2>
              {isSelectedFuture && (
                <span
                  className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--blue-soft)', color: 'var(--blue)' }}
                >
                  Future
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <DatePickerPopover
              value={selectedDate}
              onChange={onSelectDate}
              loggedDates={loggedDateSet}
            />
            <button
              type="button"
              onClick={goPrev}
              className="p-2 rounded-lg border cursor-pointer"
              style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border)' }}
              aria-label="Previous day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(today)}
              className="btn-secondary px-3 py-1.5 text-xs cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={goNext}
              className="p-2 rounded-lg border cursor-pointer"
              style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border)' }}
              aria-label="Next day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable horizontal day pills (past -> today -> future) */}
        <div ref={scrollStripRef} className="relative flex gap-2 overflow-x-auto pb-1.5">
          {dateKeys.map((key) => {
            const { weekday, dayNum, relLabel, isFuture } = formatPillDate(key);
            const active = key === selectedDate;
            const logged = dayHasAnyData(state.logsByDate[key]);
            return (
              <button
                key={key}
                ref={active ? selectedPillRef : undefined}
                type="button"
                onClick={() => onSelectDate(key)}
                className="flex flex-col items-center justify-center min-w-[68px] px-2 py-2.5 rounded-xl border transition-all cursor-pointer shrink-0"
                style={{
                  backgroundColor: active
                    ? 'var(--accent)'
                    : logged
                    ? isFuture
                      ? 'var(--blue-soft)'
                      : 'var(--emerald-soft)'
                    : isFuture
                    ? 'transparent'
                    : 'var(--bg-muted)',
                  borderStyle: !active && !logged && isFuture ? 'dashed' : 'solid',
                  borderColor: active
                    ? 'var(--accent)'
                    : logged
                    ? isFuture
                      ? 'color-mix(in srgb, var(--blue) 45%, transparent)'
                      : 'color-mix(in srgb, var(--emerald) 45%, transparent)'
                    : isFuture
                    ? 'var(--border-strong)'
                    : 'var(--border)',
                  color: active ? '#fff' : isFuture && !logged ? 'var(--ink-secondary)' : 'var(--ink)',
                }}
              >
                <span className="text-[10px] font-bold uppercase opacity-80">{weekday}</span>
                <span className="font-mono-num text-lg font-extrabold leading-tight my-0.5">{dayNum}</span>
                <span className="text-[10px] font-semibold flex items-center gap-1 opacity-85">
                  {logged && !active && (
                    <Check
                      className="w-3 h-3"
                      style={{ color: isFuture ? 'var(--blue)' : 'var(--emerald)' }}
                    />
                  )}
                  {relLabel}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onSelectDate(addDaysKey(dateKeys[dateKeys.length - 1], 1))}
            className="flex flex-col items-center justify-center min-w-[60px] px-2 py-2.5 rounded-xl border border-dashed cursor-pointer shrink-0 transition-colors"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
            title="Add next future day"
          >
            <Plus className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] font-bold">More</span>
          </button>
        </div>
      </div>

      {/* Category Input Cards (Running, Walking, Physical Exercise + any custom categories) */}
      <div className="space-y-4">
        {state.categories.map((cat) => {
          const colors = ACCENT_MAP[cat.accent] || ACCENT_MAP.blue;
          const Icon = getCategoryIcon(cat.id);

          return (
            <section key={cat.id} className="card p-4 sm:p-5 space-y-4">
              {/* Card Header with '+' to add more exercises/fields */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <div
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: colors.bg, color: colors.fg }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[15px] sm:text-base font-extrabold tracking-tight truncate">{cat.name}</h3>
                    <p className="text-[11px] sm:text-xs truncate" style={{ color: 'var(--ink-muted)' }}>
                      {cat.id === 'running' && estRunTimeSec
                        ? `Est. time: ${formatDurationFromSec(estRunTimeSec)} (${formatNumberCompact(runDistDisplayToday, 2)} ${distUnitLabel} @ ${formatSecondsToPace(runPaceDisplayToday)})`
                        : cat.id === 'walking' && walkSpeed
                        ? `Avg speed: ${walkSpeed.toFixed(1)} ${state.units === 'imperial' ? 'mph' : 'km/h'}`
                        : `${cat.fields.length} ${cat.fields.length === 1 ? 'input' : 'inputs'} · Tap + to add more`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {cat.id === 'running' && estRunTimeSec && (
                    <span
                      className="hidden sm:inline-flex items-center gap-1 text-xs font-mono-num font-bold px-2.5 py-1 rounded-full"
                      style={{ backgroundColor: colors.bg, color: colors.fg }}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      {formatDurationFromSec(estRunTimeSec)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => openAddField(cat.id)}
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: colors.bg,
                      borderColor: 'transparent',
                      color: colors.fg,
                    }}
                    title={`Add a new input or exercise to ${cat.name}`}
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    {cat.id === 'exercise' ? 'Add Exercise' : 'Add Input'}
                  </button>
                  {!cat.isDefault && (
                    <button
                      type="button"
                      onClick={() => onDeleteCategory(cat.id)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ color: 'var(--ink-muted)' }}
                      title={`Delete ${cat.name} category`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Fields List */}
              <div className="grid grid-cols-1 gap-3">
                {cat.fields.map((field) => {
                  const vals = getFieldValues(currentLog, cat.id, field.id);
                  const displayUnit = getDisplayUnit(field, state.units);
                  const hasMultiple = vals.length > 1;
                  const rawNumericTotal =
                    field.inputType === 'pace'
                      ? null
                      : vals.reduce((s, v) => {
                          const n = parseFloat(v);
                          return !isNaN(n) && n > 0 ? s + n : s;
                        }, 0);
                  const numericTotal =
                    rawNumericTotal !== null && isDistanceUnit(field.unit)
                      ? roundTo(kmToDisplay(rawNumericTotal, state.units), 2)
                      : rawNumericTotal;

                  return (
                    <div
                      key={field.id}
                      className="p-3.5 rounded-xl border space-y-2"
                      style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <label className="text-sm font-bold" style={{ color: 'var(--ink)' }}>
                            {field.label}
                          </label>
                          <span
                            className="text-[11px] font-semibold px-1.5 py-0.5 rounded"
                            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--ink-muted)' }}
                          >
                            {displayUnit}
                          </span>
                          {hasMultiple && numericTotal !== null && numericTotal > 0 && (
                            <span
                              className="text-[11px] font-mono-num font-bold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: colors.bg, color: colors.fg }}
                            >
                              Total: {formatNumberCompact(numericTotal, isDistanceUnit(field.unit) ? 2 : 1)} {displayUnit}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAddEntrySlot(cat.id, field.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-strong)',
                              color: colors.fg,
                            }}
                            title={`Add another ${field.label} entry/set`}
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                            {cat.id === 'exercise' ? 'Set' : 'Entry'}
                          </button>
                          {!field.isDefault && (
                            <button
                              type="button"
                              onClick={() => onDeleteField(cat.id, field.id)}
                              className="p-1 rounded-md cursor-pointer"
                              style={{ color: 'var(--ink-muted)' }}
                              title={`Remove ${field.label}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Input boxes (supports 1 or many sets/segments via '+') */}
                      <div className="flex flex-wrap items-center gap-2">
                        {vals.map((val, idx) => (
                          <div key={idx} className="relative flex items-center gap-1">
                            {hasMultiple && (
                              <span className="text-[10px] font-bold font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                                #{idx + 1}
                              </span>
                            )}
                            <div className="relative">
                              <UnitAwareInput
                                value={val}
                                field={field}
                                units={state.units}
                                onChangeCanonical={(canonical) => handleValueChange(cat.id, field.id, idx, canonical)}
                              />
                            </div>
                            {hasMultiple && (
                              <button
                                type="button"
                                onClick={() => handleRemoveEntrySlot(cat.id, field.id, idx)}
                                className="p-1 rounded cursor-pointer"
                                style={{ color: 'var(--ink-muted)' }}
                                aria-label="Remove entry"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        {/* Add New Category Button */}
        <button
          type="button"
          onClick={() => setAddCatOpen(true)}
          className="w-full px-4 py-3.5 rounded-2xl border border-dashed text-sm font-bold text-center leading-snug cursor-pointer transition-colors"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg-elevated)',
            color: 'var(--ink-secondary)',
          }}
        >
          <FolderPlus className="w-4 h-4 inline-block align-text-bottom mr-2 shrink-0" />
          <span>+ Add New Category (e.g. Cycling, Swimming, Mobility)</span>
        </button>
      </div>

      {/* Daily Notes */}
      <div className="card p-4 sm:p-5 space-y-2">
        <label className="text-xs font-bold uppercase tracking-wider block" style={{ color: 'var(--ink-muted)' }}>
          Daily Notes ({formatShortDate(selectedDate)})
        </label>
        <input
          type="text"
          value={currentLog?.notes || ''}
          onChange={(e) => onUpdateNotes(selectedDate, e.target.value)}
          placeholder="How did you feel? Weather, energy, soreness, wins..."
          className="input-field w-full px-3.5 py-2.5 text-sm"
        />
      </div>

      {/* Footer Prev / Next Day Navigation */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={goPrev}
          className="btn-secondary px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          {formatShortDate(addDaysKey(selectedDate, -1))}
        </button>
        <span className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
          {selectedDate}
        </span>
        <button
          type="button"
          onClick={goNext}
          className="btn-primary px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
        >
          Next: {formatShortDate(addDaysKey(selectedDate, 1))}
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Add Field / Exercise Modal */}
      <Modal
        open={Boolean(addFieldCatId)}
        onClose={() => setAddFieldCatId(null)}
        title={`Add to ${activeCategoryForModal?.name || 'Section'}`}
        subtitle="New inputs appear automatically across all your days"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          {addFieldCatId && QUICK_FIELD_SUGGESTIONS[addFieldCatId] && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                Quick Add
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_FIELD_SUGGESTIONS[addFieldCatId].map((sug) => (
                  <button
                    key={sug.label}
                    type="button"
                    onClick={() => handleQuickSuggestion(sug)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink)',
                    }}
                  >
                    <Plus className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                    {sug.label} <span style={{ color: 'var(--ink-muted)' }}>({sug.unit})</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSaveNewField} className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              Or Create Custom
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                Exercise / Field Name *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={newFieldLabel}
                onChange={(e) => setNewFieldLabel(e.target.value)}
                placeholder="e.g. Pull Ups, Plank, Elevation, Cadence"
                className="input-field w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  Unit
                </label>
                <input
                  type="text"
                  value={newFieldUnit}
                  onChange={(e) => setNewFieldUnit(e.target.value)}
                  placeholder="reps, min, km, sec..."
                  className="input-field w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  Input Format
                </label>
                <select
                  value={newFieldType}
                  onChange={(e) => setNewFieldType(e.target.value as FieldInputType)}
                  className="input-field w-full px-2.5 py-2 text-sm h-[38px]"
                >
                  <option value="integer">Whole number</option>
                  <option value="number">Decimal</option>
                  <option value="pace">Pace (mm:ss)</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn-primary w-full py-2.5 text-sm cursor-pointer">
              Add to {activeCategoryForModal?.name}
            </button>
          </form>
        </div>
      </Modal>

      {/* Add Category Modal */}
      <Modal
        open={addCatOpen}
        onClose={() => setAddCatOpen(false)}
        title="Add New Category"
        subtitle="Create a new fitness section with its own inputs"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveNewCategory} className="space-y-3.5">
          <div>
            <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
              Category Name *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g. Cycling, Swimming, Yoga, Stretching"
              className="input-field w-full px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                First Input Label
              </label>
              <input
                type="text"
                value={newCatFirstField}
                onChange={(e) => setNewCatFirstField(e.target.value)}
                placeholder="Duration"
                className="input-field w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                Unit
              </label>
              <input
                type="text"
                value={newCatFirstUnit}
                onChange={(e) => setNewCatFirstUnit(e.target.value)}
                placeholder="min, km, laps..."
                className="input-field w-full px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--ink-secondary)' }}>
              Color Theme
            </label>
            <div className="flex gap-2">
              {(['coral', 'blue', 'emerald', 'amber', 'purple'] as CategoryAccent[]).map((acc) => (
                <button
                  key={acc}
                  type="button"
                  onClick={() => setNewCatAccent(acc)}
                  className="w-8 h-8 rounded-full border-2 cursor-pointer transition-transform hover:scale-110"
                  style={{
                    backgroundColor: ACCENT_MAP[acc].fg,
                    borderColor: newCatAccent === acc ? 'var(--ink)' : 'transparent',
                  }}
                  aria-label={`Select ${acc} theme`}
                />
              ))}
            </div>
          </div>
          <button type="submit" className="btn-primary w-full py-2.5 text-sm cursor-pointer">
            Create Category
          </button>
        </form>
      </Modal>
    </div>
  );
}
