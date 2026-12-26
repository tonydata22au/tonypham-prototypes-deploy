import { appStore } from '../store';

/** Focus the first of these elements that is on screen, so a closed panel hands focus back to what opened it. */
export function focusFirst(ids: (string | null | undefined | false)[]) {
  for (const id of ids) {
    const el = id ? document.getElementById(id) : null;
    if (el && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden') return el.focus();
  }
}

// Closing a view hands the focus back to its button: in the dock, or on a phone the menu's own. The Escape key and the views' Close buttons share these.
const closeTo = (close: () => void, id: string) => {
  close();
  requestAnimationFrame(() => focusFirst([id, 'menu-toggle']));
};
export const closePage = () => closeTo(() => appStore.getState().openPage(null), `dock-${appStore.getState().page}`);
export const closeTrace = () => closeTo(() => appStore.getState().endTrace(), 'trace-toggle');
export const closeList = () => closeTo(() => appStore.getState().toggleList(false), 'dock-checkpoints');
