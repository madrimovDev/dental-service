import { describe, expect, it } from 'vitest';
import { waitMinutes } from './reception.logic';

describe('reception.logic', () => {
  it('waitMinutes', () => {
    const now = Date.parse('2026-01-01T10:30:00Z');
    expect(waitMinutes('2026-01-01T10:08:00Z', now)).toBe(22);
    expect(waitMinutes(undefined, now)).toBeUndefined();
    expect(waitMinutes('2026-01-01T11:00:00Z', now)).toBeUndefined();
  });
});
