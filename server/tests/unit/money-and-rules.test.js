const money = require('../../src/utils/money');
const { canTransition, TRANSITIONS } = require('../../src/services/bookingRules');
const { toCSV } = require('../../src/utils/csv');
const { placesMatch, normalizePlace } = require('../../src/utils/text');
const { periodKeys } = require('../../src/services/statsService');
const { getPagination, escapeRegex, parseSort } = require('../../src/utils/pagination');

describe('money helpers', () => {
  test('expected profit matches the business example (3800 - 3000 = 800)', () => {
    expect(money.expectedProfit(3800, 3000)).toBe(800);
  });

  test('expected profit is null when the owner price is unknown', () => {
    expect(money.expectedProfit(3800, null)).toBeNull();
    expect(money.expectedProfit(3800, undefined)).toBeNull();
  });

  test('arithmetic avoids floating point drift', () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(money.add(0.1, 0.2)).toBe(0.3);
    expect(money.subtract(1000.1, 999.9)).toBe(0.2);
    expect(money.toPaise(19.99)).toBe(1999);
    expect(money.round2(2.005)).toBe(2.01);
  });
});

describe('booking lifecycle rules', () => {
  test.each([
    ['pending', 'assigned', true],
    ['pending', 'cancelled', true],
    ['assigned', 'picked_up', true],
    ['assigned', 'assigned', true], // re-assignment
    ['picked_up', 'in_transit', true],
    ['picked_up', 'delivered', true],
    ['in_transit', 'delivered', true],
    ['pending', 'in_transit', false],
    ['pending', 'delivered', false],
    ['picked_up', 'cancelled', false],
    ['in_transit', 'cancelled', false],
    ['delivered', 'cancelled', false],
    ['cancelled', 'pending', false],
  ])('%s -> %s is %s', (from, to, expected) => {
    expect(canTransition(from, to)).toBe(expected);
  });

  test('terminal states have no transitions', () => {
    expect(TRANSITIONS.delivered).toEqual([]);
    expect(TRANSITIONS.cancelled).toEqual([]);
  });
});

describe('CSV builder', () => {
  test('quotes commas/quotes and neutralises spreadsheet formulas', () => {
    const csv = toCSV(
      [{ a: 'Pune, MH', b: 'He said "hi"', c: '=HYPERLINK("x")', d: -42 }],
      [
        { key: 'a', label: 'A' },
        { key: 'b', label: 'B' },
        { key: 'c', label: 'C' },
        { key: 'd', label: 'D' },
      ]
    );
    const [header, row] = csv.split('\r\n');
    expect(header).toBe('A,B,C,D');
    expect(row).toBe('"Pune, MH","He said ""hi""","\'=HYPERLINK(""x"")",-42');
  });
});

describe('place matching', () => {
  test('normalises case, punctuation and whitespace', () => {
    expect(normalizePlace('  Pune,  MH ')).toBe('pune mh');
    expect(placesMatch('pune', 'Pune (MH)')).toBe(true);
    expect(placesMatch('Navi Mumbai', 'Mumbai')).toBe(true);
    expect(placesMatch('Pune', 'Nashik')).toBe(false);
    expect(placesMatch('', 'Pune')).toBe(false);
  });
});

describe('report periods', () => {
  test('daily keys are contiguous and inclusive', () => {
    const keys = periodKeys(new Date('2026-12-01T06:00:00Z'), new Date('2026-12-05T06:00:00Z'), 'day');
    expect(keys).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  });

  test('monthly keys collapse days into months', () => {
    const keys = periodKeys(new Date('2026-10-15T06:00:00Z'), new Date('2026-12-02T06:00:00Z'), 'month');
    expect(keys).toEqual(['2026-10', '2026-11', '2026-12']);
  });
});

describe('pagination helpers', () => {
  test('clamps page and limit', () => {
    expect(getPagination({ page: '-3', limit: '1000' })).toEqual({ page: 1, limit: 100, skip: 0 });
    expect(getPagination({ page: '3', limit: '20' })).toEqual({ page: 3, limit: 20, skip: 40 });
  });

  test('escapes regex metacharacters from user search', () => {
    expect(escapeRegex('a.b*c(d)')).toBe('a\\.b\\*c\\(d\\)');
  });

  test('only allows whitelisted sort fields', () => {
    expect(parseSort('-bookingDate', ['bookingDate'])).toEqual({ bookingDate: -1 });
    expect(parseSort('password', ['bookingDate'])).toEqual({ createdAt: -1 });
  });
});
