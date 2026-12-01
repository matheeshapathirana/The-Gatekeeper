// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import { AttachmentChip } from './AttachmentChip';

let opened: GameEvents['attachmentOpened'][];
let off: () => void;

beforeEach(() => {
  opened = [];
  off = gameBus.on('attachmentOpened', (payload) => opened.push(payload));
});

afterEach(() => {
  off();
  cleanup();
});

const chip = (enabled = true) => (
  <AttachmentChip scenarioId="s1" name="statement.pdf" sizeKb={120} enabled={enabled} />
);

describe('AttachmentChip', () => {
  it('is a button named like the file', () => {
    render(chip());
    expect(screen.getByRole('button', { name: /statement\.pdf/ })).toBeTruthy();
    expect(screen.getByText('(120 KB)')).toBeTruthy();
  });

  it('a click emits attachmentOpened for its email', () => {
    render(chip());
    fireEvent.click(screen.getByRole('button'));
    expect(opened).toEqual([{ scenarioId: 's1' }]);
  });

  it('is disabled until the email is open', () => {
    render(chip(false));
    const button = screen.getByRole('button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(opened).toEqual([]);
  });

  it('shows the preview once it arrives', () => {
    render(chip());
    expect(screen.queryByText('Payslip for May')).toBeNull();

    act(() => gameBus.emit('attachmentPreviewed', { scenarioId: 's1', preview: 'Payslip for May' }));

    expect(screen.getByText('Payslip for May')).toBeTruthy();
  });

  it('shows a failure as an alert', () => {
    render(chip());

    act(() => gameBus.emit('attachmentFailed', { scenarioId: 's1', message: 'The day has not started.' }));

    expect(screen.getByRole('alert').textContent).toBe('The day has not started.');
  });

  it('a new click clears the previous failure', () => {
    render(chip());
    act(() => gameBus.emit('attachmentFailed', { scenarioId: 's1', message: 'The day has not started.' }));

    fireEvent.click(screen.getByRole('button'));

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ignores events for other emails', () => {
    render(chip());

    act(() => {
      gameBus.emit('attachmentPreviewed', { scenarioId: 's2', preview: 'Not mine' });
      gameBus.emit('attachmentFailed', { scenarioId: 's2', message: 'Not mine either' });
    });

    expect(screen.queryByText('Not mine')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
