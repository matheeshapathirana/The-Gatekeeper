// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Inbox } from './Inbox';
import type { InboxRow } from './inboxState';
import { makeResult, makeScenario } from './testFixtures';

afterEach(cleanup);

const row = (id: string, change: Partial<InboxRow> = {}): InboxRow => ({
  scenario: makeScenario({ id, sender: { name: `Sender ${id}`, address: `${id}@x.com` }, subject: `Subject ${id}` }),
  arrivedAt: '09:14',
  openedAt: null,
  verdict: null,
  result: null,
  error: null,
  ...change,
});

const renderInbox = (rows: InboxRow[], extra: Partial<Parameters<typeof Inbox>[0]> = {}) =>
  render(<Inbox rows={rows} selectedId={null} unread={rows.length} onSelect={() => {}} {...extra} />);

describe('Inbox', () => {
  it('lists each email with sender, subject and arrival time', () => {
    renderInbox([row('a')]);
    expect(screen.getByText('Sender a')).toBeTruthy();
    expect(screen.getByText('Subject a')).toBeTruthy();
    expect(screen.getByText('09:14')).toBeTruthy();
  });

  it('shows the unread count as a NEW pill, and none when all are read', () => {
    const { unmount } = render(<Inbox rows={[]} selectedId={null} unread={3} onSelect={() => {}} />);
    expect(screen.getByText('3 NEW')).toBeTruthy();
    unmount();
    renderInbox([], { unread: 0 });
    expect(screen.queryByText(/NEW/)).toBeNull();
  });

  it('shows the next-email strip when it knows the schedule', () => {
    renderInbox([row('a')], { arrival: { secondsToNext: 12, progress: 0.5, decided: 3, total: 8 } });
    expect(screen.getByText('0:12')).toBeTruthy();
    expect(screen.getByText('3 of 8 emails decided today')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Next email' }).getAttribute('aria-valuenow')).toBe('50');
  });

  it('says so once every email has arrived', () => {
    renderInbox([row('a')], { arrival: { secondsToNext: null, progress: 1, decided: 1, total: 1 } });
    expect(screen.getByText('All emails have arrived')).toBeTruthy();
  });

  it('marks unread rows for assistive tech', () => {
    renderInbox([row('a'), row('b', { openedAt: 1 })]);
    expect(screen.getAllByText('Unread')).toHaveLength(1);
    expect(within(screen.getByRole('button', { name: /Subject a/ })).getByText('Unread')).toBeTruthy();
  });

  it('calls onSelect with the id when a row is clicked', () => {
    const onSelect = vi.fn();
    renderInbox([row('a'), row('b')], { onSelect });
    fireEvent.click(screen.getByRole('button', { name: /Subject b/ }));
    expect(onSelect).toHaveBeenCalledWith('b');
  });

  it('marks the selected row with aria-current', () => {
    renderInbox([row('a'), row('b')], { selectedId: 'b' });
    expect(screen.getByRole('button', { name: /Subject b/ }).getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('button', { name: /Subject a/ }).getAttribute('aria-current')).toBeNull();
  });

  it('shows the decision as a SAFE or REPORTED pill', () => {
    renderInbox([
      row('a', { openedAt: 1, verdict: 'safe', result: makeResult() }),
      row('b', { openedAt: 1, verdict: 'report', result: makeResult() }),
      row('c', { openedAt: 1 }),
    ]);
    expect(within(screen.getByRole('button', { name: /Subject a/ })).getByText('SAFE')).toBeTruthy();
    expect(within(screen.getByRole('button', { name: /Subject b/ })).getByText('REPORTED')).toBeTruthy();
    const undecided = within(screen.getByRole('button', { name: /Subject c/ }));
    expect(undecided.queryByText('SAFE')).toBeNull();
    expect(undecided.queryByText('REPORTED')).toBeNull();
  });

  it('keeps arrival order', () => {
    renderInbox([row('a'), row('b'), row('c')]);
    const names = screen.getAllByRole('button').map((button) => button.textContent);
    expect(names[0]).toContain('Subject a');
    expect(names[1]).toContain('Subject b');
    expect(names[2]).toContain('Subject c');
  });
});
