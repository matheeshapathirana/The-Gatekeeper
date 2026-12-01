// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SenderLine } from './SenderLine';

afterEach(cleanup);

const props = { name: 'PayFlow Security', address: 'alerts@payflow-verify.net' };

describe('SenderLine', () => {
  it('shows the name and the real address with no click needed', () => {
    render(<SenderLine {...props} />);
    expect(screen.getByText('PayFlow Security')).toBeTruthy();
    expect(screen.getByTestId('sender-address').textContent).toBe('<alerts@payflow-verify.net>');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('makes the domain bold and leaves the verdict to the player', () => {
    render(<SenderLine {...props} />);
    const address = screen.getByTestId('sender-address');
    expect(address.querySelector('strong')?.textContent).toBe('payflow-verify.net');
    expect(screen.queryByText(/NOT /)).toBeNull();
  });

  it('shows the arrival time under the name', () => {
    render(<SenderLine {...props} arrivedAt="09:14" />);
    expect(screen.getByText('to me · Today 09:14')).toBeTruthy();
  });
});
