import { useRef, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { appStore, useApp } from '../store';
import { Icon, type IconName } from './icons';
import { DOCK_WIDTH, EDGE, GAP, isPhone, isShort } from './sizes';
import { useT } from './useT';
import { useViewport } from './useViewport';

interface DockItem {
  id: string;
  icon: IconName;
  label: string;
  on: boolean;
  aria: { 'aria-current'?: 'page'; 'aria-pressed'?: boolean; 'aria-expanded'?: boolean; 'aria-controls'?: string; 'aria-haspopup'?: 'dialog' };
  act: () => void;
}

/** The demo's views and modes, written once: the dock shows them on a computer, the menu on a phone. */
function useDockItems(): DockItem[] {
  const t = useT();
  const { w, h } = useViewport();
  const s = useApp(useShallow((x) => ({ page: x.page, listOpen: x.listOpen, aiLens: x.aiLens, tracing: !!x.trace, no3d: x.webgl === 'failed' })));
  const st = appStore.getState();
  const view = (on: boolean) => ({ on, aria: { 'aria-current': on ? ('page' as const) : undefined } });
  // A full page hides these two modes but keeps them, so their button brings them back before it ends them.
  const [tracing, aiLens] = [s.tracing && !s.page, s.aiLens && !s.page];
  const toggleAi = () => {
    st.toggleAi();
    const now = appStore.getState();
    // A phone's whole map shows no markers to pick from, so the list opens instead.
    if (isPhone(w, h) && now.aiLens && now.shot === 'all' && !now.selected) st.toggleList(true);
  };
  const items: DockItem[] = [
    { id: 'dock-overview', icon: 'overview', label: t('Overview'), ...view(!s.page && !s.listOpen && !s.tracing && !s.aiLens), act: () => st.resetView() },
    { id: 'dock-checkpoints', icon: 'pin', label: t('Checkpoints'), on: s.listOpen, aria: { 'aria-expanded': s.listOpen, 'aria-controls': 'checkpoint-list' }, act: () => st.toggleList() },
    { id: 'dock-vehicles', icon: 'truck', label: t('Vehicles'), ...view(s.page === 'vehicles'), act: () => st.openPage('vehicles') },
    { id: 'dock-checks', icon: 'checks', label: t('Checks'), ...view(s.page === 'checks'), act: () => st.openPage('checks') },
    { id: 'trace-toggle', icon: 'trace', label: tracing ? t('Exit recall trace') : t('Recall trace'), on: tracing, aria: { 'aria-pressed': tracing }, act: () => (tracing ? st.endTrace() : s.tracing ? st.openPage(null) : st.startTrace()) },
    { id: 'dock-ai', icon: 'spark', label: t('AI ideas'), on: aiLens, aria: { 'aria-pressed': aiLens }, act: () => (s.aiLens && s.page ? st.openPage(null) : toggleAi()) },
    { id: 'dock-learn', icon: 'book', label: t('Learn'), on: false, aria: { 'aria-haspopup': 'dialog' }, act: () => st.openLearn('build') },
  ];
  // Without 3D, a wide window keeps the checkpoint list open beside the map, so there is nothing to open.
  return s.no3d && !isPhone(w, h) ? items.filter((x) => x.id !== 'dock-checkpoints') : items;
}

/** The round icon dock at the left edge. */
export function IconDock() {
  const t = useT();
  const { h } = useViewport();
  const items = useDockItems();
  const short = isShort(h);
  return (
    <nav
      id="icon-dock"
      aria-label={t('Main')}
      className={`panel walk-hide absolute z-[35] flex flex-col items-center rounded-full ${short ? 'gap-0.5 py-1' : 'gap-1 py-1.5'}`}
      style={{ left: EDGE, width: DOCK_WIDTH, top: `calc(var(--header-h) + var(--kpi-h) + ${2 * GAP}px)` }}
    >
      {items.map((x) => (
        <button
          key={x.id}
          type="button"
          id={x.id}
          data-testid={x.id}
          aria-label={x.label}
          {...x.aria}
          onClick={x.act}
          className={`group relative grid place-items-center rounded-full ${short ? 'h-10 w-10' : 'h-11 w-11'} ${x.on ? 'bg-ntf-green text-white hover:bg-ntf-green-dark' : 'text-slate-600 hover:bg-slate-200/70 hover:text-ink'}`}
        >
          <Icon name={x.icon} />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-full top-1/2 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-[12.5px] font-semibold text-white shadow-lg group-hover:block group-focus-visible:block group-aria-expanded:hidden!"
          >
            {x.label}
          </span>
        </button>
      ))}
    </nav>
  );
}

/** The same items as one menu, for phones. `children` adds the language switch. */
export function MainMenu({ children }: { children: ReactNode }) {
  const t = useT();
  const items = useDockItems();
  const menu = useRef<HTMLDivElement>(null);
  return (
    <>
      <button type="button" id="menu-toggle" popoverTarget="main-menu" aria-label={t('Menu')} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink hover:bg-slate-100">
        <Icon name="menu" size={22} />
      </button>
      {/* The browser itself closes a popover on Escape or a tap outside, and hands focus back to the button. */}
      <div ref={menu} id="main-menu" popover="auto" className="panel fixed inset-auto right-3 top-[calc(var(--header-h)+8px)] m-0 max-h-[80vh] w-64 overflow-y-auto bg-white p-2 text-ink">
        <nav aria-label={t('Main')}>
          {items.map((x) => (
            <button
              key={x.id}
              type="button"
              id={x.id}
              data-testid={x.id}
              {...x.aria}
              onClick={() => {
                menu.current?.hidePopover();
                x.act();
              }}
              className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[14.5px] font-semibold ${x.on ? 'bg-ntf-green text-white' : 'hover:bg-slate-100'}`}
            >
              <Icon name={x.icon} />
              {x.label}
            </button>
          ))}
        </nav>
        <div className="mt-2 border-t border-slate-200 px-3 pb-1 pt-3">{children}</div>
      </div>
    </>
  );
}
