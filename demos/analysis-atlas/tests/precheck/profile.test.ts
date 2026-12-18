import { describe, it, expect } from 'vitest';
import { profileColumn, proposeOutcome, profileFile } from '@/lib/precheck/profile';

const nums = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => String(f(i)));

describe('profileColumn types', () => {
  it('yes-no: exactly two distinct values', () => expect(profileColumn(['yes', 'no', 'yes']).type).toBe('yes-no'));
  it('yes-no beats scale: 0/1 is yes-no', () => expect(profileColumn(['0', '1', '1', '0']).type).toBe('yes-no'));
  it('ordered-scale: whole numbers 0-10 with 3-11 distinct values', () => {
    const p = profileColumn(['1', '2', '3', '4', '5', '3', '4']);
    expect(p.type).toBe('ordered-scale'); expect(p.scalePoints).toBe(5);
    expect(profileColumn(nums(11, (i) => i)).type).toBe('ordered-scale');
  });
  it('count: whole numbers that are not a scale', () => {
    expect(profileColumn(nums(12, (i) => i)).type).toBe('count');     // 12 distinct
    expect(profileColumn(['0', '5', '50']).type).toBe('count');        // max above 10
    expect(profileColumn(['7', '7', '7']).type).toBe('count');         // constant
  });
  it('number: decimals and negatives', () => {
    expect(profileColumn(['1.5', '2', '3']).type).toBe('number');
    expect(profileColumn(['-1', '2', '3']).type).toBe('number');
  });
  it('date: year-first or year-last with - or /', () => {
    expect(profileColumn(['2026-01-05', '2026-02-10', '2026-03-01']).type).toBe('date');
    expect(profileColumn(['05/01/2026', '10/02/2026', '01/03/2026']).type).toBe('date');
    expect(profileColumn(['2026-13-45', '2026-02-10', '2026-03-01']).type).not.toBe('date');
  });
  it('category: up to 20 distinct values, or at most half the rows', () => {
    expect(profileColumn(['a', 'b', 'c', 'a']).type).toBe('category');
    expect(profileColumn(nums(60, (i) => i % 25).map((v) => 'k' + v)).type).toBe('category');   // 25 distinct of 60
  });
  it('text: many distinct values', () => expect(profileColumn(nums(30, (i) => i).map((v) => 'u' + v)).type).toBe('text'));
  it('ignores blanks', () => {
    const p = profileColumn(['yes', '', '  ', 'no', 'yes']);
    expect(p.type).toBe('yes-no'); expect(p.filled).toBe(3); expect(p.distinct).toBe(2);
  });
  it('blank column is text with nothing filled', () => {
    expect(profileColumn(['', ' '])).toMatchObject({ type: 'text', filled: 0, distinct: 0 });
    expect(profileColumn([])).toMatchObject({ type: 'text', filled: 0 });
  });
});

describe('business number formats', () => {
  const t = (vals: string[]) => profileColumn(vals).type;
  it('currency signs, thousands separators, percent, plus sign and scientific notation are numbers', () => {
    expect(t(['$12.50', '$3.25', '$7'])).toBe('number');
    expect(t(['€1,200', '€350', '€20'])).toBe('count');
    expect(t(['£1,234,567', '£2', '£3'])).toBe('count');
    expect(t(['45%', '12.5%', '80%'])).toBe('number');
    expect(t(['1,200', '2,500', '900'])).toBe('count');
    expect(t(['+1', '+2', '+3', '+4'])).toBe('ordered-scale');
    expect(t(['1e-1', '2.5e2', '4e1'])).toBe('number');
    expect(t(['1e3', '2e2', '4e1'])).toBe('count');
  });
  it('a percent keeps its number (45% is 45), and skew and zeros use that', () => {
    const p = profileColumn(['0%', '0%', '5%', '50%']);
    expect(p.zeroShare).toBe(0.5);
    expect(profileColumn(['0', '0', '5', '50']).skew).toBeCloseTo(p.skew!, 10);
  });
  it('comma-decimal stays text', () => expect(t(['12,5', '3,75', '8,1', '9,9', '1,5', '2,5', '4,5', '6,5', '7,5', '0,5', '11,5', '13,5', '14,5', '15,5', '16,5', '17,5', '18,5', '19,5', '20,5', '21,5', '22,5'])).toBe('text'));
  it('a mixed column stays category', () => expect(t(['$12', 'n/a', '$30', 'n/a', '$12', '$30'])).toBe('category'));
});

describe('profileColumn measures', () => {
  it('zero share of a count', () => expect(profileColumn(['0', '0', '5', '12']).zeroShare).toBe(0.5));
  it('skew is positive for a long right tail', () => expect(profileColumn(['1', '1', '2', '2', '3', '40']).skew).toBeGreaterThan(1));
  it('constant column has NaN skew', () => expect(profileColumn(['7', '7', '7', '7']).skew).toBeNaN());
  it('share beyond Tukey fences', () => {
    const v = [...nums(99, () => 10).map((_, i) => String(10 + (i % 3))), '1000'];
    expect(profileColumn(v).beyondFences).toBeCloseTo(0.01, 5);
  });
  it('no measures for text', () => {
    const p = profileColumn(['a', 'b', 'c']); expect(p.skew).toBeUndefined(); expect(p.zeroShare).toBeUndefined();
  });
});

describe('proposeOutcome', () => {
  it('picks a measurable column and skips ids', () => {
    const header = ['customer_id', 'city', 'spend'];
    const rows = Array.from({ length: 30 }, (_, i) => [String(100 + i), ['a', 'b', 'c'][i % 3], String(10 + i * 1.5)]);
    expect(proposeOutcome(header, rows)).toBe('spend');
  });
  it('returns undefined when nothing fits', () => {
    expect(proposeOutcome([], [])).toBeUndefined();
    expect(proposeOutcome(['id'], [['1'], ['2'], ['3']])).toBeUndefined();
  });
});

describe('profileFile', () => {
  const csv = { header: ['g', 'y'], rows: [['a', '1'], ['a', '1'], ['b', ''], ['b', '4'], ['b', '3']] };
  it('counts rows, duplicates and group sizes', () => {
    const p = profileFile(csv, 'y', 'g');
    expect(p.rows).toBe(5); expect(p.duplicates).toBe(1); expect(p.outcomeName).toBe('y');
    expect(p.groupName).toBe('g'); expect(p.groupSizes).toEqual({ a: 2, b: 3 });
    expect(p.outcome.filled).toBe(4);
  });
  it('has no group without a group column', () => expect(profileFile(csv, 'y').groupSizes).toBeUndefined());
  it('treats an unknown outcome as a blank column', () => expect(profileFile(csv, 'nope').outcome.filled).toBe(0));
  it('handles an empty file', () => expect(profileFile({ header: [], rows: [] }, 'y').rows).toBe(0));
});
