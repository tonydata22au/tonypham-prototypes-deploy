import { describe, expect, it } from 'vitest';
import {
  chunk, classifySnippet, importToPackage, isPass, passesLink, withNetworkRetry, FORBIDDEN_OK_HOSTS, katexErrors, missingSymbols, parseBatchArgs, scopeIds, snapshotEntry,
} from '../../scripts/lib/tools';

describe('check-formulas helpers', () => {
  it('flags a broken formula', () => expect(katexErrors('\\frac{1}{')).toHaveLength(1));
  it('accepts a good formula with \\sym', () => expect(katexErrors('\\sym{rho}{\\rho} = 1')).toEqual([]));
  it('lists symbols missing from the formula', () =>
    expect(missingSymbols('\\sym{rho}{\\rho}', { rho: '', n: '' })).toEqual(['n']));
});

describe('check-python helpers', () => {
  it('runs when imports are stdlib or listed-venv packages', () =>
    expect(classifySnippet('import numpy as np\nfrom sklearn.linear_model import Ridge')).toBe('run'));
  it('lists packages outside the venv', () => expect(classifySnippet('import xgboost')).toBe('listed'));
  it('treats stdlib-only as run', () => expect(classifySnippet('import math\nfrom os import path')).toBe('run'));
  it('maps sklearn to scikit-learn', () => expect(importToPackage('sklearn')).toBe('scikit-learn'));
  it('maps pyearth to its real PyPI name (the PyPI "pyearth" is a different project)', () => expect(importToPackage('pyearth')).toBe('sklearn-contrib-py-earth'));
  it('maps pywt to PyWavelets', () => expect(importToPackage('pywt')).toBe('PyWavelets'));
  it('replaces _ with - otherwise', () => expect(importToPackage('scikit_posthocs')).toBe('scikit-posthocs'));
});

describe('check-links helpers', () => {
  it('passes 200-399 only', () => {
    expect(isPass(301) && isPass(200)).toBe(true);
    expect(isPass(404)).toBe(false);
    expect(isPass(400)).toBe(false);
  });
  it('treats 403 as a pass only for the allow-listed hosts', () => {
    expect(FORBIDDEN_OK_HOSTS).toEqual(['medium.com', 'netflixtechblog.com', 'blog.x.com', 'census.gov', 'doi.org', 'ieg.worldbankgroup.org', 'careersatdoordash.com', 'tech.olx.com']);
    expect(passesLink(403, 'https://tech.olx.com/item2vec-x')).toBe(true);
    expect(passesLink(403, 'https://netflixtechblog.com/a')).toBe(true);
    expect(passesLink(403, 'https://www.census.gov/x')).toBe(true);
    expect(passesLink(403, 'https://example.com/a')).toBe(false);
    expect(passesLink(403, 'https://notmedium.com/a')).toBe(false);
    expect(passesLink(404, 'https://medium.com/a')).toBe(false);
    expect(passesLink(200, 'https://example.com/a')).toBe(true);
  });
  it('chunks for concurrency', () => expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]));
});

describe('snapshot-repos helper', () => {
  it('maps a gh api payload', () =>
    expect(snapshotEntry({ stargazers_count: 7, html_url: 'https://github.com/a/b', description: null }))
      .toEqual({ stars: 7, url: 'https://github.com/a/b', description: null }));
});

describe('check-batch args', () => {
  it('parses batch and --only', () =>
    expect(parseBatchArgs(['q03a', '--only', 'pearson,spearman'])).toEqual({ batch: 'q03a', only: ['pearson', 'spearman'] }));
  it('has no only by default', () => expect(parseBatchArgs(['q06b'])).toEqual({ batch: 'q06b', only: undefined }));
  it('throws without a batch', () => expect(() => parseBatchArgs([])).toThrow());
});

describe('scopeIds', () => {
  const ms = [{ id: 'a', batch: 'b1', question: 'q01' }, { id: 'b', batch: 'b1', question: 'q02' }, { id: 'c', batch: 'b2', question: 'q03' }];
  it('takes every method with no flag', () => expect(scopeIds([], ms)).toEqual(['a', 'b', 'c']));
  it('takes a comma list of questions', () => expect(scopeIds(['--question', 'q01,q03'], ms)).toEqual(['a', 'c']));
  it('combines flags', () => expect(scopeIds(['--batch', 'b1', '--question', 'q02'], ms)).toEqual(['b']));
  it('throws when a flag matches nothing', () => {
    expect(() => scopeIds(['--question', 'q09'], ms)).toThrow('scope matched no technique');
    expect(() => scopeIds(['--only', 'zzz'], ms)).toThrow('scope matched no technique');
  });
});

describe('withNetworkRetry', () => {
  const noSleep = async () => {};
  it('retries a thrown network error after each delay, then returns the result', async () => {
    let calls = 0;
    const r = await withNetworkRetry(async () => { calls++; if (calls < 3) throw new Error('fetch failed'); return 200; }, [5, 15], noSleep);
    expect(r).toBe(200);
    expect(calls).toBe(3);
  });
  it('gives up after the last delay and rethrows', async () => {
    let calls = 0;
    await expect(withNetworkRetry(async () => { calls++; throw new Error('fetch failed'); }, [5, 15], noSleep)).rejects.toThrow('fetch failed');
    expect(calls).toBe(3);
  });
  it('does not retry a returned value, such as an HTTP 404', async () => {
    let calls = 0;
    expect(await withNetworkRetry(async () => { calls++; return 404; }, [5, 15], noSleep)).toBe(404);
    expect(calls).toBe(1);
  });
});
