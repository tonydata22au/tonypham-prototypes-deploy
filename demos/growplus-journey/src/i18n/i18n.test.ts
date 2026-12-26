import { afterEach, describe, expect, it } from 'vitest';
import { applyLang, hasTranslation, t } from '.';
import { dataKeys, literalKeys } from './keys';

const sources = import.meta.glob(['../**/*.ts', '../**/*.tsx', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('translations', () => {
  afterEach(() => applyLang('en'));

  it('has Vietnamese for every string the page can show', () => {
    const keys = new Set(dataKeys());
    for (const src of Object.values(sources)) literalKeys(src).forEach((k) => keys.add(k));
    const missing = [...keys].filter((k) => !hasTranslation(k));
    expect(missing).toEqual([]);
  });

  it('calls the depot a depot, never "DC", which no text explains', () => {
    const keys = [...dataKeys(), ...Object.values(sources).flatMap((src) => [...literalKeys(src)])];
    expect(keys.filter((k) => /\bDC\b/.test(k))).toEqual([]);
  });

  it('keeps English as the default and fills placeholders in both languages', () => {
    expect(t('{n} of {total} checkpoints recorded', { n: 3, total: 15 })).toBe('3 of 15 checkpoints recorded');
    applyLang('vi');
    expect(t('{n} of {total} checkpoints recorded', { n: 3, total: 15 })).toMatch(/3.*15/);
    expect(t('A sentence with no translation')).toBe('A sentence with no translation');
  });

  it('keeps every placeholder in each Vietnamese string', () => {
    applyLang('vi');
    for (const src of Object.values(sources))
      for (const k of literalKeys(src)) {
        const names = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
        expect(names(t(k)), k).toBe(names(k));
      }
  });
});

describe('Vietnamese dates and numbers', () => {
  afterEach(() => applyLang('en'));
  it('uses day/month/year and Vietnamese separators', async () => {
    const { formatDay, formatNumber, formatTime } = await import('../data/format');
    applyLang('vi');
    expect(formatTime('2026-10-21T07:15:00+07:00')).toBe('21/10/2026, 07:15 ICT');
    expect(formatDay('2027-06-22')).toBe('22/06/2027');
    expect(formatNumber(1935.5)).toBe('1.935,5');
  });
});
