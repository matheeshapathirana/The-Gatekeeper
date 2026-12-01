// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { hasSeenHowToPlay, markHowToPlaySeen } from './howToPlaySeen';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it('is unseen until marked, under the exact key', () => {
  expect(hasSeenHowToPlay(7)).toBe(false);
  markHowToPlaySeen(7);
  expect(hasSeenHowToPlay(7)).toBe(true);
  expect(localStorage.getItem('gatekeeper:how-to-play-seen:7')).not.toBeNull();
});

it('keeps players apart', () => {
  markHowToPlaySeen(7);
  expect(hasSeenHowToPlay(8)).toBe(false);
  expect(hasSeenHowToPlay(null)).toBe(false);
});

it('treats a throwing storage as unseen and does not throw', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  expect(hasSeenHowToPlay(7)).toBe(false);
  expect(() => markHowToPlaySeen(7)).not.toThrow();
});
