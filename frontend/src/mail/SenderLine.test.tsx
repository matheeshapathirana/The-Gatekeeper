import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import { SenderLine } from './SenderLine';

let inspected: GameEvents['senderInspected'][];
let off: () => void;

beforeEach(() => {
  inspected = [];
  off = gameBus.on('senderInspected', (payload) => inspected.push(payload));
});

afterEach(() => {
  off();
  cleanup();
});

const props = { scenarioId: 's1', name: 'PayFlow Security', address: 'alerts@payflow-verify.net' };

describe('SenderLine', () => {
  it('hides the address until the name is clicked', () => {
    render(<SenderLine {...props} />);
    expect(screen.queryByText(/alerts@payflow-verify\.net/)).toBeNull();
    expect(screen.getByRole('button', { name: 'click to show address' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('click reveals the address', () => {
    render(<SenderLine {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'click to show address' }));
    expect(screen.getByText('<alerts@payflow-verify.net>')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'address shown' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('emits senderInspected once, however many clicks', () => {
    render(<SenderLine {...props} />);
    const button = screen.getByRole('button', { name: 'click to show address' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(inspected).toEqual([{ scenarioId: 's1' }]);
  });

  it('a different email starts hidden again', () => {
    const { rerender } = render(<SenderLine {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'click to show address' }));
    rerender(<SenderLine scenarioId="s2" name="CloudBox" address="share@cloudbox.example" />);
    expect(screen.queryByText(/share@cloudbox\.example/)).toBeNull();
  });
});
