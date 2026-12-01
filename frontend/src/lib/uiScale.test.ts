// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import { computeUiScale } from './uiScale';

describe('computeUiScale', () => {
  it('leaves windows at least as big as the design alone', () => {
    expect(computeUiScale(1600, 850)).toBe(1);
    expect(computeUiScale(2560, 1300)).toBe(1);
    expect(computeUiScale(3840, 2000)).toBe(1);
  });

  it('shrinks a 1080p laptop at 125% Windows scaling', () => {
    expect(computeUiScale(1536, 730)).toBeCloseTo(0.89, 2);
  });

  it('is limited by the tighter dimension', () => {
    expect(computeUiScale(1366, 650)).toBeCloseTo(0.79, 2);
    expect(computeUiScale(3000, 410)).toBe(0.5);
  });

  it('never goes below the minimum', () => {
    expect(computeUiScale(300, 300)).toBe(0.5);
  });
});
