// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import type { InboxRow } from './inboxState';
import { ReadingPane } from './ReadingPane';
import { makeScenario } from './testFixtures';

afterEach(cleanup);

const row: InboxRow = {
  scenario: makeScenario({ id: 's1', subject: 'Unusual sign-in detected', body: 'We noticed a sign-in from a new device.' }),
  arrivedAt: '09:14',
  openedAt: 1,
  verdict: null,
  result: null,
  error: null,
};

describe('ReadingPane', () => {
  it('shows a prompt when no email is selected', () => {
    render(<ReadingPane row={null} />);
    expect(screen.getByText('Pick an email to read.')).toBeTruthy();
  });

  it('shows the subject, sender and letter for the selected email', () => {
    render(<ReadingPane row={row} />);
    expect(screen.getByRole('heading', { name: 'Unusual sign-in detected' })).toBeTruthy();
    expect(screen.getByText('PayFlow Security')).toBeTruthy();
    expect(screen.getByText('to me · Today 09:14')).toBeTruthy();
    expect(screen.getByTestId('sender-address').textContent).toBe('<alerts@payflow-verify.net>');
    expect(screen.getByText('We noticed a sign-in from a new device.')).toBeTruthy();
  });

  it('shows the "Your call, officer" bar with SAFE and REPORT PHISH', () => {
    render(<ReadingPane row={row} />);
    expect(screen.getByText('YOUR CALL, OFFICER')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'SAFE' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'REPORT PHISH' })).toBeTruthy();
  });

  it.each([
    [null, false],
    ['report', true],
  ] as const)('a page link opens the browser with the row openedAt (verdict %s)', (verdict, decided) => {
    const page = { url: 'https://cloudbox.com/login', secure: true, brand: 'CloudBox', title: 'Sign in to CloudBox', fields: ['email'] };
    const scenario = makeScenario({ id: 's1', kind: 'login_page', body: '{{link:go}}', links: [{ id: 'go', text: 'Open file', href: page.url, page }] });
    const opened: GameEvents['linkOpened'][] = [];
    const off = gameBus.on('linkOpened', (payload) => opened.push(payload));
    render(<ReadingPane row={{ ...row, scenario, openedAt: 42, verdict }} />);
    fireEvent.click(screen.getByRole('link', { name: 'Open file' }));
    off();
    expect(opened).toEqual([{ scenarioId: 's1', page, openedAt: 42, decided }]);
  });
});
