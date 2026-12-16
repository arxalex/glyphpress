import { Download, List, SlidersHorizontal } from 'lucide-react';
import type { AppView } from '../types/batch';
import { DataMatrixLogo } from './DataMatrixLogo';

interface TopBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'data', label: 'Data' },
  { id: 'settings', label: 'Settings' },
  { id: 'preview', label: 'Export' },
];

export function TopBar({ activeView, onChangeView }: TopBarProps) {
  return (
    <header className="no-print fixed top-0 inset-x-0 z-30 flex h-14 items-center justify-between gap-2 sm:gap-3 border-b border-neutral-200 bg-white px-3 sm:px-6">
      <button
        type="button"
        onClick={() => onChangeView('data')}
        aria-label="GlyphPress home"
        className="inline-flex items-center justify-center rounded-md p-1 transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 shrink-0"
      >
        <DataMatrixLogo />
      </button>

      <nav
        aria-label="Primary navigation"
        className="flex items-center gap-1 rounded-lg bg-neutral-100 p-1"
      >
        {NAV_ITEMS.map((nav) => {
          const active = activeView === nav.id;
          return (
            <button
              key={nav.id}
              type="button"
              onClick={() => onChangeView(nav.id)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 sm:px-3.5 py-1.5 text-base font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 ${
                active
                  ? 'bg-white text-neutral-950 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              {nav.id === 'data' ? (
                <List className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : nav.id === 'settings' ? (
                <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{nav.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
