// English is the source language. Vietnamese comes from vi.json, keyed by the exact English text,
// so a missing translation shows the English text instead of breaking. `npm run i18n` lists gaps.
import VI from './vi.json';

export type Lang = 'en' | 'vi';
export const LANG_KEY = 'growplus-lang';

const dict = VI as Record<string, string>;
let current: Lang = 'en';

export const getLang = () => current;

export function applyLang(lang: Lang) {
  current = lang;
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

/** Translate English text for the current language. `{name}` placeholders take values from `vars`. */
export function t(en: string, vars?: Record<string, string | number>): string {
  const s = current === 'vi' ? (dict[en] ?? en) : en;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

/** The Vietnamese text whatever the current language, so search finds both names. */
export const viOf = (en: string) => dict[en] ?? en;

/** Marks English text for translation without translating it yet, for lists defined outside a component. */
export const msg = (en: string) => en;

export const hasTranslation = (en: string) => Object.prototype.hasOwnProperty.call(dict, en);

/** `?lang=vi` in the address wins, then the viewer's last choice, then English. Storage can be blocked. */
export function initialLang(): Lang {
  if (typeof window === 'undefined') return 'en';
  const fromUrl = new URLSearchParams(window.location.search).get('lang');
  if (fromUrl === 'vi' || fromUrl === 'en') return fromUrl;
  try {
    return localStorage.getItem(LANG_KEY) === 'vi' ? 'vi' : 'en';
  } catch {
    return 'en';
  }
}
