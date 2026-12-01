// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import type { InboxRow } from './inboxState';
import { makeScenario } from './testFixtures';
import { useDeskShortcuts } from './useDeskShortcuts';

const NOW = new Date(2026, 10, 7, 9, 30).getTime();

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
  cleanup();
  vi.useRealTimers();
});

const makeRow = (id: string, change: Partial<InboxRow> = {}): InboxRow => ({
  scenario: makeScenario({ id }),
  arrivedAt: '09:14',
  openedAt: NOW - 4000,
  verdict: null,
  result: null,
  error: null,
  ...change,
});

const rows = [makeRow('a'), makeRow('b'), makeRow('c')];

type Args = Parameters<typeof useDeskShortcuts>[0];

function setup(change: Partial<Args> = {}) {
  const onSelect = vi.fn();
  const onCloseCard = vi.fn();
  const args: Args = { enabled: true, rows, selectedId: null, cardOpen: false, onSelect, onCloseCard, ...change };
  const view = renderHook((props: Args) => useDeskShortcuts(props), { initialProps: args });
  return { ...view, onSelect, onCloseCard, args };
}

const press = (key: string, init: KeyboardEventInit = {}, target: Element | Window = window) =>
  fireEvent.keyDown(target, { key, ...init });

describe('useDeskShortcuts', () => {
  it('J selects the next row and K the previous, clamped at the ends', () => {
    const { onSelect, rerender, args } = setup({ selectedId: 'b' });

    press('j');
    press('k');
    expect(onSelect.mock.calls).toEqual([['c'], ['a']]);

    onSelect.mockClear();
    rerender({ ...args, selectedId: 'c' });
    press('J');
    rerender({ ...args, selectedId: 'a' });
    press('K');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('J with nothing selected selects the first row', () => {
    const { onSelect } = setup();
    press('j');
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('a');
  });

  it('K with nothing selected selects the first row, and J/K do nothing in an empty inbox', () => {
    const { onSelect, rerender, args } = setup();
    press('k');
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('a');

    onSelect.mockClear();
    rerender({ ...args, rows: [] });
    press('j');
    press('k');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('S and R send safe and report for the open undecided email', () => {
    const { rerender, args } = setup({ selectedId: 'a' });
    press('s');
    rerender({ ...args, selectedId: 'b' });
    press('R');

    expect(given).toEqual([
      { scenarioId: 'a', verdict: 'safe', seconds: 4 },
      { scenarioId: 'b', verdict: 'report', seconds: 4 },
    ]);
  });

  it('S and R do nothing without a selection, before the email is opened, or after a verdict', () => {
    const { rerender, args } = setup();
    press('s');
    press('r');

    rerender({ ...args, rows: [makeRow('a', { openedAt: null })], selectedId: 'a' });
    press('s');
    rerender({ ...args, rows: [makeRow('a', { verdict: 'safe' })], selectedId: 'a' });
    press('r');

    expect(given).toEqual([]);
  });

  it('sends one verdict when S and R are pressed before the inbox re-renders', () => {
    setup({ selectedId: 'a' });
    press('s');
    press('r');
    press('s');
    expect(given).toEqual([{ scenarioId: 'a', verdict: 'safe', seconds: 4 }]);
  });

  it('ignores auto-repeat', () => {
    const { onSelect } = setup({ selectedId: 'a' });
    press('s', { repeat: true });
    press('j', { repeat: true });
    expect(given).toEqual([]);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('ignores keys typed in an input or with Ctrl, Alt or Meta', () => {
    const { onSelect } = setup({ selectedId: 'a' });
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    document.body.append(input, textarea, editable);

    press('s', {}, input);
    press('j', {}, textarea);
    press('r', {}, editable);
    press('s', { ctrlKey: true });
    press('j', { altKey: true });
    press('r', { metaKey: true });
    input.remove();
    textarea.remove();
    editable.remove();

    expect(given).toEqual([]);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('with the card open only Esc works and calls onCloseCard', () => {
    const { onSelect, onCloseCard } = setup({ selectedId: 'a', cardOpen: true });
    press('j');
    press('s');
    press('Escape');

    expect(onSelect).not.toHaveBeenCalled();
    expect(given).toEqual([]);
    expect(onCloseCard).toHaveBeenCalledOnce();
  });

  it('Esc with the card closed does nothing', () => {
    const { onCloseCard } = setup({ selectedId: 'a' });
    press('Escape');
    expect(onCloseCard).not.toHaveBeenCalled();
  });

  it('does nothing when disabled', () => {
    const { onSelect, onCloseCard, rerender, args } = setup({ enabled: false, selectedId: 'a' });
    press('j');
    press('s');
    rerender({ ...args, enabled: false, cardOpen: true });
    press('Escape');

    expect(onSelect).not.toHaveBeenCalled();
    expect(onCloseCard).not.toHaveBeenCalled();
    expect(given).toEqual([]);
  });

  it('removes its listener on unmount', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount, onSelect } = setup();
    unmount();
    press('j');

    expect(onSelect).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith('keydown', expect.any(Function));
    remove.mockRestore();
  });
});
