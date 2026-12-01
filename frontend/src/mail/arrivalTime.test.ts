// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import { formatArrivalTime } from './arrivalTime';

describe('formatArrivalTime', () => {
  it('zero-pads local hours and minutes', () => {
    expect(formatArrivalTime(new Date(2026, 9, 29, 9, 5))).toBe('09:05');
  });

  it('uses a 24-hour clock', () => {
    expect(formatArrivalTime(new Date(2026, 9, 29, 17, 40))).toBe('17:40');
  });
});
