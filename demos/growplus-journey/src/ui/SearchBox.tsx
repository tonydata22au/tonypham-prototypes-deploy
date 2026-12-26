import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { search, type Hit } from '../data/search';
import { vehicleById } from '../data/vehicles';
import { appStore, useApp } from '../store';
import { Icon } from './icons';
import { useT } from './useT';

const iconOf = ({ to }: Hit) => ('stage' in to ? 'overview' : 'hotspot' in to ? 'pin' : 'vehicle' in to ? vehicleById(to.vehicle).kind : 'record');

/** Finds a stage, a checkpoint, a vehicle or a recorded ID. Compact windows show an icon, and the box then covers the header. */
export function SearchBox({ compact }: { compact: boolean }) {
  const t = useT();
  const released = useApp((s) => s.released);
  const [shown, setShown] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const hits = open ? search(query, released) : [];
  const index = Math.min(at, hits.length - 1); // Replay can shorten the list while it is open
  const current = hits[index];

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const s = appStore.getState();
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || s.walk || s.learn) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      e.preventDefault();
      setShown(true);
      input.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (current) document.getElementById(`hit-${current.key}`)?.scrollIntoView({ block: 'nearest' });
  }, [current?.key]);

  const back = compact ? 'search-toggle' : 'search-input';
  const close = () => {
    setOpen(false);
    setShown(false);
  };
  const go = ({ to }: Hit) => {
    const s = appStore.getState();
    document.getElementById(back)?.focus();
    close();
    setQuery('');
    if ('stage' in to) s.goStage(to.stage);
    else if ('hotspot' in to) s.select(to.hotspot, back);
    else if ('vehicle' in to) s.selectVehicle(to.vehicle, back);
    else s.openRecord(to.record, back);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return; // Vietnamese typing: this Enter only ends the word
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      if (hits.length) setAt((index + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length);
    } else if (e.key === 'Enter' && current) {
      e.preventDefault();
      go(current);
    } else if (e.key === 'Escape' && (open || compact)) {
      e.stopPropagation(); // closes the list only, not the panel behind it
      if (compact) document.getElementById(back)?.focus();
      close();
    }
  };

  return (
    <>
      {compact && (
        <button type="button" id="search-toggle" aria-label={t('Search')} aria-expanded={shown} onClick={() => setShown(true)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink hover:bg-slate-100">
          <Icon name="search" size={22} />
        </button>
      )}
      {(!compact || shown) && (
        <div
          role="search"
          className={compact ? 'absolute inset-0 z-10 flex items-center gap-2 bg-white px-3' : 'relative min-w-0 max-w-[460px] flex-1'}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) close();
          }}
        >
          <div className="group flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 text-slate-600 focus-within:border-ntf-green focus-within:bg-white focus-within:outline-2 focus-within:outline-ntf-green">
            <Icon name="search" size={18} />
            <input
              ref={input}
              id="search-input"
              type="text"
              role="combobox"
              aria-label={t('Search')}
              aria-expanded={hits.length > 0}
              aria-controls="search-results"
              aria-autocomplete="list"
              aria-activedescendant={current && `hit-${current.key}`}
              autoComplete="off"
              autoFocus={compact}
              spellCheck={false}
              placeholder={t('Search by name or ID')}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setAt(0);
                setOpen(true);
              }}
              onClick={() => setOpen(true)}
              onKeyDown={onKeyDown}
              className="h-full min-w-0 flex-1 text-ellipsis bg-transparent text-[14px] text-ink outline-none placeholder:text-slate-500"
            />
            {!compact && (
              <kbd aria-hidden="true" className="rounded-md border border-slate-300 bg-white px-1.5 font-sans text-[12px] font-semibold text-slate-600 group-focus-within:hidden">
                /
              </kbd>
            )}
          </div>
          {compact && (
            <button type="button" aria-label={t('Close search')} onClick={() => document.getElementById(back)?.focus()} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink hover:bg-slate-100">
              <Icon name="close" />
            </button>
          )}
          {open && (
            // A mouse press here must not take focus out of the box: the list would close before the click lands.
            <div className={`panel absolute top-full mt-2 max-h-[min(440px,60vh)] overflow-y-auto bg-white p-1.5 ${compact ? 'inset-x-3' : 'inset-x-0'}`} onMouseDown={(e) => e.preventDefault()}>
              {hits.length > 0 ? (
                <ul id="search-results" role="listbox" aria-label={t('Search results')}>
                  {hits.map((x) => (
                    <li
                      key={x.key}
                      id={`hit-${x.key}`}
                      role="option"
                      aria-selected={x === current}
                      onClick={() => go(x)}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 aria-selected:bg-emerald-50 aria-selected:text-ntf-green"
                    >
                      <Icon name={iconOf(x)} size={19} />
                      <span className="min-w-0 leading-snug">
                        <span className="block truncate text-[13.5px] font-semibold text-ink">{x.title}</span>
                        <span className="block truncate text-[12px] text-slate-600">{x.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-2.5 py-2 text-[13px] leading-snug text-slate-700" data-testid="search-hint">
                  {query.trim() ? t('Nothing matches “{query}”.', { query: query.trim() }) : t('Type the name of a stage, a checkpoint or a vehicle, or an ID.')} {t('An ID can be found once its record is saved.')}
                </p>
              )}
            </div>
          )}
          <span role="status" className="sr-only">
            {open && query.trim() ? t('Results: {n}', { n: hits.length }) : ''}
          </span>
        </div>
      )}
    </>
  );
}
