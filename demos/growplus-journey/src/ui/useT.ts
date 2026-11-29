import { createElement, Fragment, type ReactNode } from 'react';
import { t } from '../i18n';
import { useApp } from '../store';

/** `t` for components: calling it subscribes the component, so it re-renders when the language changes. */
export function useT() {
  useApp((s) => s.lang);
  return t;
}

/** Like t(), but placeholder values may be elements, e.g. tx('Batch {id}', { id: <b>{BATCH_ID}</b> }). */
export function tx(en: string, vars: Record<string, ReactNode>): ReactNode[] {
  return t(en)
    .split(/(\{\w+\})/)
    .map((part, i) => {
      const m = /^\{(\w+)\}$/.exec(part);
      return m && m[1] in vars ? createElement(Fragment, { key: i }, vars[m[1]]) : part;
    });
}
