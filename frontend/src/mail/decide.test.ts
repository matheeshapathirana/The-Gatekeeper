// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import { decide, decideAt } from './decide';
import type { InboxRow } from './inboxState';
import { makeScenario } from './testFixtures';

const NOW = 1_000_000_000_000;

let given: GameEvents['verdictGiven'][];
let off: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  given = [];
  off = gameBus.on('verdictGiven', (payload) => given.push(payload));
});

afterEach(() => {
  off();
  vi.useRealTimers();
});

const row = (openedAt: number | null): InboxRow => ({
  scenario: makeScenario({ id: 's1' }),
  arrivedAt: '09:00',
  openedAt,
  verdict: null,
  result: null,
  error: null,
});

describe('decideAt', () => {
  it('emits signed_in with the seconds since opening', () => {
    decideAt('s1', NOW - 12_000, 'signed_in');
    expect(given).toEqual([{ scenarioId: 's1', verdict: 'signed_in', seconds: 12 }]);
  });

  it('clamps the seconds to 0..3600', () => {
    decideAt('s1', NOW + 5_000, 'report');
    decideAt('s1', NOW - 5_000_000, 'report');
    expect(given.map((g) => g.seconds)).toEqual([0, 3600]);
  });
});

describe('decide', () => {
  it('emits the verdict for an opened row', () => {
    decide(row(NOW - 2_000), 'report');
    expect(given).toEqual([{ scenarioId: 's1', verdict: 'report', seconds: 2 }]);
  });

  it('does nothing for a row that was never opened', () => {
    decide(row(null), 'safe');
    expect(given).toEqual([]);
  });
});
