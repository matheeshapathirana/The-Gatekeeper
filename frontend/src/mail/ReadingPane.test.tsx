import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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
    expect(screen.getByRole('button', { name: 'PayFlow Security' })).toBeTruthy();
    expect(screen.getByText('We noticed a sign-in from a new device.')).toBeTruthy();
  });

  it('shows the "Your call:" row with SAFE and REPORT PHISH', () => {
    render(<ReadingPane row={row} />);
    expect(screen.getByText('Your call:')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'SAFE' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'REPORT PHISH' })).toBeTruthy();
  });
});
