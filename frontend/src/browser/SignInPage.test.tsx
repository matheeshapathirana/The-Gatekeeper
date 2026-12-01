// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LoginPage } from '@/events/types';
import { SignInPage } from './SignInPage';

afterEach(cleanup);

const page: LoginPage = {
  url: 'http://payfiow.com/secure',
  secure: false,
  brand: 'PayFlow',
  title: 'Verify your PayFlow account',
  fields: ['email', 'password', 'card_number'],
};

function renderPage(disabled = false) {
  const onSignIn = vi.fn();
  render(<SignInPage page={page} playerEmail="you@ravenmoor.com" disabled={disabled} onSignIn={onSignIn} />);
  return { onSignIn };
}

describe('SignInPage', () => {
  it('shows the brand, the title as a heading and the footer', () => {
    renderPage();
    expect(screen.getByText('PayFlow')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Verify your PayFlow account' })).toBeTruthy();
    expect(screen.getByText('© 2026 PayFlow')).toBeTruthy();
  });

  it('shows one read-only, filled-in field per requested field', () => {
    renderPage();
    expect(screen.getAllByRole('textbox')).toHaveLength(3);
    const expected = {
      Email: 'you@ravenmoor.com',
      Password: '••••••••••••',
      'Card number': '•••• •••• •••• 4821',
    };
    for (const [label, value] of Object.entries(expected)) {
      const input = screen.getByLabelText(label) as HTMLInputElement;
      expect(input.readOnly).toBe(true);
      expect(input.value).toBe(value);
    }
  });

  it('Sign in calls onSignIn', () => {
    const { onSignIn } = renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('Sign in is disabled while disabled', () => {
    renderPage(true);
    expect((screen.getByRole('button', { name: 'Sign in' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
