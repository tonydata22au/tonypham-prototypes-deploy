import { afterEach, describe, expect, it } from 'vitest';
import { applyLang } from '../i18n';
import { EVENTS, SEEDED_EVENT_IDS } from './fixture';
import { search } from './search';

const START = [...SEEDED_EVENT_IDS];
const ALL = EVENTS.map((e) => e.eventId);
const until = (eventId: string) => ALL.slice(0, ALL.indexOf(eventId) + 1);
const targets = (q: string, released = START) => search(q, released).map((h) => h.to);

describe('search by name', () => {
  afterEach(() => applyLang('en'));

  it.each([
    ['uht', { hotspot: 'uht-unit' }],
    ['  UHT   treatment ', { hotspot: 'uht-unit' }],
    ['tanker', { vehicle: 'farm-tanker' }],
    ['depot', { stage: 'depot' }],
    ['distribution centre', { stage: 'depot' }], // the words on its sign
    ["shopper's phone", { hotspot: 'shopper-phone' }], // typed with a straight apostrophe
  ])('finds %j', (q, to) => {
    expect(targets(q)[0]).toEqual(to);
  });

  it.each([
    ['Bồn silo', { hotspot: 'raw-milk-silo' }],
    ['bon silo', { hotspot: 'raw-milk-silo' }],
    ['Điện thoại', { hotspot: 'shopper-phone' }],
    ['dien thoai', { hotspot: 'shopper-phone' }],
    ['XE BON', { vehicle: 'farm-tanker' }],
    ['trung tam phan phoi', { stage: 'depot' }], // the words on its sign
    ['thu duc', { stage: 'depot' }], // Thủ Đức, the depot's town
  ])('finds the Vietnamese name %j while the page is in English', (q, to) => {
    expect(targets(q)[0]).toEqual(to);
  });

  it('tells the van and the van’s checkpoint apart', () => {
    const hits = search('delivery van', START);
    expect(hits.map((h) => h.to)).toEqual(expect.arrayContaining([{ hotspot: 'delivery-van' }, { vehicle: 'delivery-van' }]));
    expect(new Set(hits.map((h) => h.key)).size).toBe(hits.length);
    expect(new Set(hits.map((h) => h.detail)).size).toBe(hits.length);
  });

  it('answers in the language of the page', () => {
    applyLang('vi');
    expect(search('tanker', START)[0].title).toBe('Xe bồn NutiMilk');
  });
});

describe('search by ID', () => {
  it.each(['SHP-261025-031', 'CASE-889-0175', 'CTN-889-004217', 'PAL-889-0012', 'LOT-MPW-2610-07', 'VAN-51D-1206', 'RACK-B04-2', 'SHELF-A2', 'NTF-2026-889'])('finds %s only once it is recorded', (id) => {
    expect(search(id, START)).toEqual([]);
    expect(search(id, ALL).map((h) => h.title)).toEqual([id]);
  });

  it('opens the newest record that holds the ID', () => {
    expect(targets('SHP-261025-031', until('evt-dc-dock-01'))).toEqual([{ record: 'evt-dc-dock-01' }]);
    expect(targets('SHP-261025-031', until('evt-store-receive-01'))).toEqual([{ record: 'evt-store-receive-01' }]);
  });

  it('opens the van itself for the van’s ID', () => {
    expect(targets('van-51d', ALL)).toEqual([{ vehicle: 'delivery-van' }]);
  });

  it('accepts part of an ID, in any case and with other separators', () => {
    expect(search('4217', ALL).map((h) => h.title)).toEqual(['CTN-889-004217']);
    expect(search('case 889 0175', ALL).map((h) => h.title)).toEqual(['CASE-889-0175']);
  });

  it('says when a case belongs to another batch', () => {
    const [own] = search('CASE-889-0175', ALL);
    const [other] = search('CASE-887-0412', ALL);
    expect(own.detail).toMatch(/^Case ·/);
    expect(other.detail).toMatch(/^Case of another batch ·/);
  });

  it('keeps the farm’s lot apart from this batch’s ingredient lots', () => {
    expect(search('NM-261021-A', START)[0].detail).toMatch(/^Fresh-milk lot ·/);
    expect(search('LOT-FAT', ALL)[0].detail).toMatch(/^Ingredient lot ·/);
  });
});

describe('odd input', () => {
  it.each(['', '   ', '(', '[-', '\\', '***', 'zzzz'])('finds nothing for %j, without an error', (q) => {
    expect(search(q, ALL)).toEqual([]);
  });

  it('ignores symbols around letters', () => {
    expect(search('[a-(', ALL)).toEqual(search('a', ALL));
  });

  it('never lists more than eight results', () => {
    expect(search('a', ALL)).toHaveLength(8);
  });
});
