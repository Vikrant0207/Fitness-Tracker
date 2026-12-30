import React from 'react';
import {
  ClipboardEdit,
  LayoutDashboard,
  TrendingUp,
  Target,
  Sun,
  Moon,
  Activity,
  CheckCircle2,
  Calendar,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import type { PageId, SyncStatus, ThemeMode, UnitSystem } from '../types';

interface LayoutProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  units: UnitSystem;
  onToggleUnits: () => void;
  activeDays: number;
  totalDays: number;
  futureLoggedCount?: number;
  startDate: string;
  syncStatus: SyncStatus;
  lastSavedAt?: string;
  onRetrySync: () => void;
  onRefreshFromBackend: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'log', label: 'Daily Log', icon: ClipboardEdit },
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'progress', label: 'Progress', icon: TrendingUp },
  { id: 'goals', label: 'Goals & Settings', icon: Target },
];

export function Layout({
  activePage,
  onNavigate,
  theme,
  onToggleTheme,
  units,
  onToggleUnits,
  activeDays,
  totalDays,
  futureLoggedCount = 0,
  startDate,
  syncStatus,
  lastSavedAt,
  onRetrySync,
  onRefreshFromBackend,
  children,
}: LayoutProps) {
  const formattedTime = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : undefined;

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}>
      {/* Desktop Sidebar */}
      <aside
        className="hidden md:flex flex-col w-60 shrink-0 border-r sticky top-0 h-screen"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
      >
        <div className="px-5 py-5 flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm"
            style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
          >
            <Activity className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-[15px] leading-tight tracking-tight truncate">Fitness Tracker</div>
            <div className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--ink-muted)' }}>
              Personal Fitness Log
            </div>
          </div>
        </div>

        <nav className="px-3 flex-1 space-y-1 mt-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                }}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
          <div
            className="rounded-xl p-3 flex items-center gap-2.5 border"
            style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border)' }}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
            >
              <Calendar className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold leading-tight tabular-nums">
                {activeDays} / {totalDays} days logged
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                {futureLoggedCount > 0 ? `+${futureLoggedCount} future · ` : ''}Since {startDate}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleUnits}
              className="flex-1 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-muted)',
                borderColor: 'var(--border)',
                color: 'var(--ink-secondary)',
              }}
              title="Switch Metric / Imperial units"
            >
              {units === 'metric' ? 'km · min/km' : 'mi · min/mi'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-lg border cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-muted)',
                borderColor: 'var(--border)',
                color: 'var(--ink-secondary)',
              }}
              aria-label="Toggle light or dark mode"
              title="Toggle theme"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header
          className="sticky top-0 z-30 border-b px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 90%, transparent)',
            backdropFilter: 'blur(10px)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
            >
              <Activity className="w-4 h-4" />
            </div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
              {NAV_ITEMS.find((n) => n.id === activePage)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Live Backend Sync Indicator */}
            {syncStatus === 'error' ? (
              <button
                type="button"
                onClick={onRetrySync}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                  color: 'var(--accent)',
                }}
                title="Could not save to backend — click to retry"
              >
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Sync failed · Retry</span>
              </button>
            ) : syncStatus === 'saving' || syncStatus === 'loading' ? (
              <span
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }}
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span className="hidden sm:inline">
                  {syncStatus === 'loading' ? 'Loading...' : 'Saving...'}
                </span>
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
                title={formattedTime ? `Last synced to backend at ${formattedTime}` : 'Synced with backend database'}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Saved to backend</span>
                <span className="sm:hidden">Synced</span>
              </span>
            )}

            <button
              type="button"
              onClick={onRefreshFromBackend}
              className="p-1.5 rounded-lg border cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-muted)',
                borderColor: 'var(--border)',
                color: 'var(--ink-secondary)',
              }}
              title="Refresh latest data from backend"
              aria-label="Refresh from backend"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'loading' ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onToggleUnits}
              className="md:hidden px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer"
              style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
            >
              {units === 'metric' ? 'KM' : 'MI'}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="md:hidden p-1.5 rounded-lg border cursor-pointer"
              style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t flex items-center justify-around px-1 pt-1.5"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border)',
          paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom))',
        }}
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activePage === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              className="flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-semibold cursor-pointer min-w-[64px]"
              style={{
                color: active ? 'var(--accent)' : 'var(--ink-muted)',
                backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
              }}
            >
              <Icon className="w-5 h-5" />
              <span>{label === 'Goals & Settings' ? 'Goals' : label === 'Daily Log' ? 'Log' : label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
