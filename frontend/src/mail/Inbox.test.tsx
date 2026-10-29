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

  it('shows the unread count next to the INBOX heading', () => {
    renderInbox([], { unread: 5 });
    const heading = screen.getByRole('heading', { name: /inbox/i });
    expect(within(heading.parentElement!).getByText('5')).toBeTruthy();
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

  it('shows the decision as an icon and a word', () => {
    renderInbox([
      row('a', { openedAt: 1, verdict: 'safe', result: makeResult() }),
      row('b', { openedAt: 1, verdict: 'report', result: makeResult() }),
      row('c', { openedAt: 1 }),
    ]);
    expect(within(screen.getByRole('button', { name: /Subject a/ })).getByText('Safe')).toBeTruthy();
    expect(within(screen.getByRole('button', { name: /Subject b/ })).getByText('Reported')).toBeTruthy();
    const undecided = within(screen.getByRole('button', { name: /Subject c/ }));
    expect(undecided.queryByText('Safe')).toBeNull();
    expect(undecided.queryByText('Reported')).toBeNull();
  });

  it('keeps arrival order', () => {
    renderInbox([row('a'), row('b'), row('c')]);
    const names = screen.getAllByRole('button').map((button) => button.textContent);
    expect(names[0]).toContain('Subject a');
    expect(names[1]).toContain('Subject b');
    expect(names[2]).toContain('Subject c');
  });
});
