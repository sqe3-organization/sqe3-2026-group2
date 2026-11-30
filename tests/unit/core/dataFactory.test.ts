// tests/unit/core/dataFactory.test.ts
// Unit tests for the DataFactory core utility (GenAI-assisted, reviewed manually — see Lab 05 §4.1).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataFactory } from '../../../core/utils/dataFactory';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DataFactory.title', () => {
  it('uses the default prefix "Test" followed by a 4-char base-36 suffix', () => {
    expect(DataFactory.title()).toMatch(/^Test [a-z0-9]{4}$/);
  });

  it('uses a custom prefix', () => {
    expect(DataFactory.title('QA Blocks')).toMatch(/^QA Blocks [a-z0-9]{4}$/);
  });

  it('pads the suffix to 4 chars when Math.random() yields a short base-36 string', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // "0.i" in base 36 -> suffix "i"
    expect(DataFactory.title('T')).toBe('T i000');
  });

  it('never yields an empty suffix when Math.random() returns 0', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(DataFactory.title('T')).toBe('T 0000');
  });

  it('produces different titles across calls', () => {
    const titles = new Set(Array.from({ length: 50 }, () => DataFactory.title()));
    expect(titles.size).toBeGreaterThan(1);
  });
});

describe('DataFactory.uuid', () => {
  it('returns a canonical UUID v4', () => {
    expect(DataFactory.uuid()).toMatch(UUID_V4);
  });

  it('returns unique values', () => {
    const ids = new Set(Array.from({ length: 200 }, () => DataFactory.uuid()));
    expect(ids.size).toBe(200);
  });
});

describe('DataFactory.text', () => {
  it('returns 12 alphanumeric characters by default', () => {
    expect(DataFactory.text()).toMatch(/^[A-Za-z0-9]{12}$/);
  });

  it.each([0, 1, 8, 50])('honours the requested length (%i)', (length) => {
    expect(DataFactory.text(length)).toHaveLength(length);
  });

  it('maps the lowest random value to the first character of the charset', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(DataFactory.text(3)).toBe('AAA');
  });

  it('maps the highest random value to the last character of the charset', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    expect(DataFactory.text(3)).toBe('999');
  });
});

describe('DataFactory.url', () => {
  it('returns an https://example.com URL with an 8-char alphanumeric path', () => {
    expect(DataFactory.url()).toMatch(/^https:\/\/example\.com\/[A-Za-z0-9]{8}$/);
  });
});

describe('DataFactory.integer', () => {
  it('stays within the default 1..1000 range', () => {
    for (let i = 0; i < 200; i += 1) {
      const n = DataFactory.integer();
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(1000);
    }
  });

  it('can return the inclusive lower bound', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(DataFactory.integer(5, 10)).toBe(5);
  });

  it('can return the inclusive upper bound', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    expect(DataFactory.integer(5, 10)).toBe(10);
  });

  it('returns the only possible value when min equals max', () => {
    expect(DataFactory.integer(7, 7)).toBe(7);
  });

  it('supports negative ranges', () => {
    for (let i = 0; i < 100; i += 1) {
      const n = DataFactory.integer(-5, -1);
      expect(n).toBeGreaterThanOrEqual(-5);
      expect(n).toBeLessThanOrEqual(-1);
    }
  });

  it('throws a RangeError when min is greater than max', () => {
    expect(() => DataFactory.integer(10, 1)).toThrow(RangeError);
  });
});

describe('DataFactory.pick', () => {
  it('returns an element that belongs to the array', () => {
    const items = ['a', 'b', 'c'];
    for (let i = 0; i < 50; i += 1) {
      expect(items).toContain(DataFactory.pick(items));
    }
  });

  it('returns the first element when random is 0 and the last when it approaches 1', () => {
    const spy = vi.spyOn(Math, 'random');
    spy.mockReturnValue(0);
    expect(DataFactory.pick([1, 2, 3])).toBe(1);
    spy.mockReturnValue(0.999999);
    expect(DataFactory.pick([1, 2, 3])).toBe(3);
  });

  it('returns the single element of a one-item array', () => {
    expect(DataFactory.pick(['only'])).toBe('only');
  });

  it('does not mutate the input array', () => {
    const items = [1, 2, 3];
    DataFactory.pick(items);
    expect(items).toEqual([1, 2, 3]);
  });

  it('throws on an empty array', () => {
    expect(() => DataFactory.pick([])).toThrow(/must not be empty/);
  });
});
