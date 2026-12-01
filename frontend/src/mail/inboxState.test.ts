// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import { initialInboxState, inboxReducer, unreadCount, type InboxAction, type InboxState } from './inboxState';
import { makeResult, makeScenario } from './testFixtures';

const run = (actions: InboxAction[], from: InboxState = initialInboxState) => actions.reduce(inboxReducer, from);
const arrive = (id: string, arrivedAt = '09:00'): InboxAction => ({
  type: 'arrived',
  scenario: makeScenario({ id }),
  arrivedAt,
});
const row = (state: InboxState, id: string) => state.rows.find((r) => r.scenario.id === id)!;

describe('inboxReducer', () => {
  it('appends arrivals in order', () => {
    const state = run([arrive('a', '09:01'), arrive('b', '09:02')]);
    expect(state.rows.map((r) => [r.scenario.id, r.arrivedAt])).toEqual([
      ['a', '09:01'],
      ['b', '09:02'],
    ]);
    expect(row(state, 'a')).toMatchObject({ openedAt: null, verdict: null, result: null, error: null });
  });

  it('ignores a duplicate arrival of the same id', () => {
    const state = run([arrive('a'), arrive('a', '09:30')]);
    expect(state.rows).toHaveLength(1);
    expect(row(state, 'a').arrivedAt).toBe('09:00');
  });

  it('selected sets selectedId', () => {
    expect(run([arrive('a'), { type: 'selected', scenarioId: 'a' }]).selectedId).toBe('a');
  });

  it('opened records openedAt only the first time', () => {
    const state = run([
      arrive('a'),
      { type: 'opened', scenarioId: 'a', openedAt: 1000 },
      { type: 'opened', scenarioId: 'a', openedAt: 9000 },
    ]);
    expect(row(state, 'a').openedAt).toBe(1000);
  });

  it('verdictGiven sets the verdict and clears the error', () => {
    const state = run([
      arrive('a'),
      { type: 'failed', scenarioId: 'a', message: 'Oops', retryable: true },
      { type: 'verdictGiven', scenarioId: 'a', verdict: 'safe' },
    ]);
    expect(row(state, 'a')).toMatchObject({ verdict: 'safe', error: null });
  });

  it('resolved stores the result', () => {
    const result = makeResult({ score: 100 });
    const state = run([arrive('a'), { type: 'verdictGiven', scenarioId: 'a', verdict: 'safe' }, { type: 'resolved', scenarioId: 'a', result }]);
    expect(row(state, 'a').result).toBe(result);
  });

  it('resolved is ignored while the row has no verdict', () => {
    const before = run([arrive('a')]);
    expect(inboxReducer(before, { type: 'resolved', scenarioId: 'a', result: makeResult() })).toEqual(before);
  });

  it('resolved for an unknown id changes nothing', () => {
    const before = run([arrive('a')]);
    expect(inboxReducer(before, { type: 'resolved', scenarioId: 'zzz', result: makeResult() })).toEqual(before);
  });

  it('a retryable failure clears the verdict and stores the message', () => {
    const state = run([
      arrive('a'),
      { type: 'verdictGiven', scenarioId: 'a', verdict: 'report' },
      { type: 'failed', scenarioId: 'a', message: 'Offline', retryable: true },
    ]);
    expect(row(state, 'a')).toMatchObject({ verdict: null, error: 'Offline' });
  });

  it('a non-retryable failure keeps the verdict and stores the message', () => {
    const state = run([
      arrive('a'),
      { type: 'verdictGiven', scenarioId: 'a', verdict: 'report' },
      { type: 'failed', scenarioId: 'a', message: 'Already decided', retryable: false },
    ]);
    expect(row(state, 'a')).toMatchObject({ verdict: 'report', error: 'Already decided' });
  });

  it('reset returns the initial state', () => {
    const state = run([arrive('a'), { type: 'selected', scenarioId: 'a' }, { type: 'reset' }]);
    expect(state).toEqual(initialInboxState);
  });
});

describe('unreadCount', () => {
  it('counts rows with no openedAt', () => {
    const state = run([arrive('a'), arrive('b'), { type: 'opened', scenarioId: 'a', openedAt: 1 }]);
    expect(unreadCount(state)).toBe(1);
  });
});
