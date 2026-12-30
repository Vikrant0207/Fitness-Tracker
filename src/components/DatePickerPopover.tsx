import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { daysAgoKey, toDateKey } from '../data/defaults';

interface DatePickerPopoverProps {
  value: string; // YYYY-MM-DD
  onChange: (dateKey: string) => void;
  loggedDates?: Set<string>;
}

type PickerView = 'days' | 'months' | 'years';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function DatePickerPopover({ value, onChange, loggedDates }: DatePickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<PickerView>('days');
  const [viewYear, setViewYear] = useState(() => {
    const d = new Date(`${value}T12:00:00`);
    return isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date(`${value}T12:00:00`);
    return isNaN(d.getTime()) ? new Date().getMonth() : d.getMonth();
  });

  const wrapperRef = useRef<HTMLDivElement>(null);
  const todayKey = daysAgoKey(0);
  const tomorrowKey = daysAgoKey(-1);
  const todayYear = new Date().getFullYear();
  const todayMonth = new Date().getMonth();

  const selectedYear = useMemo(() => {
    const d = new Date(`${value}T12:00:00`);
    return isNaN(d.getTime()) ? todayYear : d.getFullYear();
  }, [value, todayYear]);

  const selectedMonth = useMemo(() => {
    const d = new Date(`${value}T12:00:00`);
    return isNaN(d.getTime()) ? todayMonth : d.getMonth();
  }, [value, todayMonth]);

  // Reset to days view on the selected date whenever popover opens
  useEffect(() => {
    if (!open) return;
    setView('days');
    const d = new Date(`${value}T12:00:00`);
    if (!isNaN(d.getTime())) {
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  // Precompute logged months/years for subtle dots inside drill-down grids
  const loggedMonths = useMemo(() => {
    const s = new Set<string>();
    if (!loggedDates) return s;
    for (const k of loggedDates) {
      s.add(k.slice(0, 7)); // YYYY-MM
    }
    return s;
  }, [loggedDates]);

  const loggedYears = useMemo(() => {
    const s = new Set<number>();
    if (!loggedDates) return s;
    for (const k of loggedDates) {
      const y = parseInt(k.slice(0, 4), 10);
      if (!isNaN(y)) s.add(y);
    }
    return s;
  }, [loggedDates]);

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });
  }, [viewYear, viewMonth]);

  const decadeStart = Math.floor(viewYear / 10) * 10;
  const decadeEnd = decadeStart + 9;

  const yearCells = useMemo(() => {
    // Classic 12-cell grid: previous year, decade (0..9), next year
    return Array.from({ length: 12 }, (_, i) => {
      const year = decadeStart - 1 + i;
      return { year, inDecade: year >= decadeStart && year <= decadeEnd };
    });
  }, [decadeStart, decadeEnd]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells: { key: string; day: number; inMonth: boolean }[] = [];
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, prevMonthDays - i, 12);
      cells.push({ key: toDateKey(d), day: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day, 12);
      cells.push({ key: toDateKey(d), day, inMonth: true });
    }
    const remaining = cells.length % 7 === 0 ? 0 : 7 - (cells.length % 7);
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(viewYear, viewMonth + 1, i, 12);
      cells.push({ key: toDateKey(d), day: d.getDate(), inMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handlePrev = () => {
    if (view === 'days') {
      if (viewMonth === 0) {
        setViewYear((y) => y - 1);
        setViewMonth(11);
      } else {
        setViewMonth((m) => m - 1);
      }
    } else if (view === 'months') {
      setViewYear((y) => y - 1);
    } else {
      setViewYear((y) => y - 10);
    }
  };

  const handleNext = () => {
    if (view === 'days') {
      if (viewMonth === 11) {
        setViewYear((y) => y + 1);
        setViewMonth(0);
      } else {
        setViewMonth((m) => m + 1);
      }
    } else if (view === 'months') {
      setViewYear((y) => y + 1);
    } else {
      setViewYear((y) => y + 10);
    }
  };

  const handleHeaderClick = () => {
    if (view === 'days') setView('months');
    else if (view === 'months') setView('years');
  };

  const handleSelectDate = (key: string) => {
    onChange(key);
    setOpen(false);
  };

  const handleSelectMonth = (monthIdx: number) => {
    setViewMonth(monthIdx);
    setView('days');
  };

  const handleSelectYear = (year: number) => {
    setViewYear(year);
    setView('months');
  };

  const displayLabel = useMemo(() => {
    const d = new Date(`${value}T12:00:00`);
    if (isNaN(d.getTime())) return value;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }, [value]);

  const prevAriaLabel =
    view === 'days' ? 'Previous month' : view === 'months' ? 'Previous year' : 'Previous decade';
  const nextAriaLabel =
    view === 'days' ? 'Next month' : view === 'months' ? 'Next year' : 'Next decade';

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="input-field px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
        style={{
          backgroundColor: open ? 'var(--bg-elevated)' : 'var(--bg-muted)',
          borderColor: open ? 'var(--accent)' : 'var(--border)',
          color: 'var(--ink)',
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Open calendar to pick a date"
        title="Click to open calendar"
      >
        <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
        <span className="font-mono-num">{displayLabel}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Calendar date picker"
          className="absolute right-0 sm:left-0 mt-2 z-50 w-[280px] rounded-2xl border p-3.5 space-y-3 animate-enter"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          {/* Drill-down Header */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 rounded-lg border cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
              aria-label={prevAriaLabel}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {view === 'years' ? (
              <div
                className="px-2.5 py-1 text-sm font-bold tracking-tight font-mono-num select-none"
                style={{ color: 'var(--ink)' }}
              >
                {decadeStart} – {decadeEnd}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleHeaderClick}
                className="px-2.5 py-1 rounded-lg text-sm font-bold tracking-tight cursor-pointer transition-colors hover:bg-[var(--bg-hover)]"
                style={{ color: 'var(--ink)' }}
                title={view === 'days' ? 'Click to choose month' : 'Click to choose year'}
              >
                {view === 'days' ? monthLabel : String(viewYear)}
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 rounded-lg border cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
              aria-label={nextAriaLabel}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* VIEW 1: DAYS */}
          {view === 'days' && (
            <>
              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="text-[10px] font-bold uppercase py-1" style={{ color: 'var(--ink-muted)' }}>
                    {wd}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell) => {
                  const isSelected = cell.key === value;
                  const isToday = cell.key === todayKey;
                  const isFuture = cell.key > todayKey;
                  const hasData = loggedDates?.has(cell.key) ?? false;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => handleSelectDate(cell.key)}
                      className="relative h-8 w-full rounded-lg text-xs font-mono-num font-semibold flex flex-col items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg-hover)]"
                      style={{
                        backgroundColor: isSelected
                          ? 'var(--accent)'
                          : isToday
                          ? 'var(--accent-soft)'
                          : undefined,
                        color: isSelected
                          ? '#ffffff'
                          : !cell.inMonth
                          ? 'var(--ink-muted)'
                          : isToday
                          ? 'var(--accent)'
                          : 'var(--ink)',
                        opacity: !cell.inMonth && !isSelected ? 0.45 : 1,
                        border: isToday && !isSelected ? '1px solid var(--accent)' : '1px solid transparent',
                      }}
                    >
                      <span>{cell.day}</span>
                      {hasData && (
                        <span
                          className="w-1 h-1 rounded-full absolute bottom-1"
                          style={{
                            backgroundColor: isSelected
                              ? '#ffffff'
                              : isFuture
                              ? 'var(--blue)'
                              : 'var(--emerald)',
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* VIEW 2: MONTHS (3 x 4 grid) */}
          {view === 'months' && (
            <div className="grid grid-cols-3 gap-2 py-2">
              {MONTHS_SHORT.map((mName, idx) => {
                const isSelectedMonth = viewYear === selectedYear && idx === selectedMonth;
                const isCurrentMonth = viewYear === todayYear && idx === todayMonth;
                const ymKey = `${viewYear}-${String(idx + 1).padStart(2, '0')}`;
                const hasData = loggedMonths.has(ymKey);

                return (
                  <button
                    key={mName}
                    type="button"
                    onClick={() => handleSelectMonth(idx)}
                    className="relative h-12 rounded-xl text-sm font-semibold flex flex-col items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg-hover)]"
                    style={{
                      backgroundColor: isSelectedMonth
                        ? 'var(--accent)'
                        : isCurrentMonth
                        ? 'var(--accent-soft)'
                        : 'var(--bg-muted)',
                      color: isSelectedMonth
                        ? '#ffffff'
                        : isCurrentMonth
                        ? 'var(--accent)'
                        : 'var(--ink)',
                      border: isCurrentMonth && !isSelectedMonth ? '1px solid var(--accent)' : '1px solid transparent',
                    }}
                  >
                    <span>{mName}</span>
                    {hasData && (
                      <span
                        className="w-1.5 h-1.5 rounded-full absolute bottom-1.5"
                        style={{
                          backgroundColor: isSelectedMonth ? '#ffffff' : 'var(--emerald)',
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* VIEW 3: YEARS (3 x 4 decade grid) */}
          {view === 'years' && (
            <div className="grid grid-cols-3 gap-2 py-2">
              {yearCells.map(({ year, inDecade }) => {
                const isSelectedYear = year === selectedYear;
                const isCurrentYear = year === todayYear;
                const hasData = loggedYears.has(year);

                return (
                  <button
                    key={year}
                    type="button"
                    onClick={() => handleSelectYear(year)}
                    className="relative h-12 rounded-xl text-sm font-mono-num font-semibold flex flex-col items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg-hover)]"
                    style={{
                      backgroundColor: isSelectedYear
                        ? 'var(--accent)'
                        : isCurrentYear
                        ? 'var(--accent-soft)'
                        : 'var(--bg-muted)',
                      color: isSelectedYear
                        ? '#ffffff'
                        : !inDecade
                        ? 'var(--ink-muted)'
                        : isCurrentYear
                        ? 'var(--accent)'
                        : 'var(--ink)',
                      opacity: !inDecade && !isSelectedYear ? 0.55 : 1,
                      border: isCurrentYear && !isSelectedYear ? '1px solid var(--accent)' : '1px solid transparent',
                    }}
                  >
                    <span>{year}</span>
                    {hasData && (
                      <span
                        className="w-1.5 h-1.5 rounded-full absolute bottom-1.5"
                        style={{
                          backgroundColor: isSelectedYear ? '#ffffff' : 'var(--emerald)',
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Footer Shortcuts */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSelectDate(todayKey)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink)' }}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => handleSelectDate(tomorrowKey)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                style={{ backgroundColor: 'var(--blue-soft)', color: 'var(--blue)' }}
              >
                Tomorrow
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[11px] font-semibold cursor-pointer px-1.5 py-1"
              style={{ color: 'var(--ink-muted)' }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
