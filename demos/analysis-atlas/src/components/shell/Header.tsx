'use client';
import { useState } from 'react';
import { Info, LayoutList, Search } from 'lucide-react';
import { AboutPanel } from './AboutPanel';
import { ThemeToggle } from './ThemeToggle';
import type { Mode } from '@/lib/state/atlas-store';

const MODES: { id: Mode; label: string }[] = [{ id: 'question', label: 'By statistical question' }, { id: 'business', label: 'By business problem' }];

export function Header({ onSearch, mode = 'question', onMode, onCatalog }: { onSearch: () => void; mode?: Mode; onMode?: (m: Mode) => void; onCatalog?: () => void }) {
  const [about, setAbout] = useState(false);
  // Radio group: arrows move and select, only the checked option is in the Tab order.
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = MODES[(MODES.findIndex((m) => m.id === mode) + step + MODES.length) % MODES.length];
    onMode?.(next.id);
    document.getElementById(`mode-${next.id}`)?.focus();
  };
  return (
    <header className="atlas-header">
      <span className="atlas-brand">Analysis Atlas</span>
      <div role="radiogroup" aria-label="Browse the atlas" className="atlas-mode">
        {MODES.map((m) => (
          <button key={m.id} id={`mode-${m.id}`} type="button" role="radio" aria-checked={m.id === mode} tabIndex={m.id === mode ? 0 : -1}
            onClick={() => onMode?.(m.id)} onKeyDown={onKey}>{m.label}</button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        {onCatalog && <button type="button" className="atlas-btn" onClick={onCatalog}><LayoutList size={16} aria-hidden="true" /><span className="atlas-search-text">Catalog</span></button>}
        <button type="button" className="atlas-btn atlas-search" onClick={onSearch}>
          <Search size={16} aria-hidden="true" />
          <span className="atlas-search-text">Search</span>
          <kbd className="atlas-kbd" aria-hidden="true">⌘K</kbd>
        </button>
        <ThemeToggle />
        <button type="button" className="atlas-btn" onClick={() => setAbout(true)} aria-label="About this demo"><Info size={18} aria-hidden="true" /></button>
      </div>
      {about && <AboutPanel onClose={() => setAbout(false)} />}
    </header>
  );
}
