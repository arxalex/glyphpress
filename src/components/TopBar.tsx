import { Download, Loader2 } from 'lucide-react';
import type { AppView, OutputMode, SingleSettings } from '../types/batch';

interface TopBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  itemCount: number;
  errorCount: number;
  outputMode: OutputMode;
  singleFormat: SingleSettings['format'];
  isExporting: boolean;
  exportProgressText: string | null;
  onPrimaryExport: () => void;
}

export function TopBar({
  activeView,
  onChangeView,
  itemCount,
  errorCount,
  outputMode,
  singleFormat,
  isExporting,
  exportProgressText,
  onPrimaryExport,
}: TopBarProps) {
  const primaryLabel = (() => {
    if (isExporting) return exportProgressText || 'Exporting…';
    if (outputMode === 'sheet') return 'Export PDF';
    if (outputMode === 'combined') return 'Download PNG';
    return itemCount === 1
      ? `Download ${singleFormat.toUpperCase()}`
      : `Download ZIP (${singleFormat.toUpperCase()})`;
  })();

  const navItems: Array<{ id: AppView; label: string; mobileLabel: string }> = [
    {
      id: 'data',
      label: errorCount > 0 ? `Data (${itemCount}, ${errorCount} err)` : `Data (${itemCount})`,
      mobileLabel: `Data (${itemCount})`,
    },
    { id: 'settings', label: 'Settings', mobileLabel: 'Settings' },
    { id: 'preview', label: 'Preview & Export', mobileLabel: 'Preview' },
  ];

  return (
    <>
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 sm:gap-8 border-b border-slate-200 bg-white px-4 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onChangeView('data')}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded"
        >
          GlyphPress
        </button>

        {/* Zone 2: Button-styled 3-section navigation (desktop) */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-2">
          {navItems.map((nav) => {
            const active = activeView === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => onChangeView(nav.id)}
                aria-current={active ? 'page' : undefined}
                className={`rounded-lg border px-4 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-1 ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="tabular-nums">{nav.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary export action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryExport}
            disabled={itemCount === 0 || isExporting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="tabular-nums">{primaryLabel}</span>
          </button>
        </div>
      </header>

      {/* Mobile-only button-styled 3-section navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="no-print grid grid-cols-3 md:hidden gap-2 border-b border-slate-200 bg-white px-3 py-2"
      >
        {navItems.map((nav) => {
          const active = activeView === nav.id;
          return (
            <button
              key={nav.id}
              type="button"
              onClick={() => onChangeView(nav.id)}
              aria-current={active ? 'page' : undefined}
              className={`rounded-lg border px-2 py-2 text-center text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="tabular-nums">{nav.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
