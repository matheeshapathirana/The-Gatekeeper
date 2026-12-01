// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AddressBar } from './AddressBar';

afterEach(cleanup);

const URL_TEXT = 'https://ravenmoor.com.login-portal.net/staff';

function renderBar(props: Partial<Parameters<typeof AddressBar>[0]> = {}) {
  const onReport = vi.fn();
  render(<AddressBar url={URL_TEXT} secure disabled={false} onReport={onReport} {...props} />);
  return { onReport };
}

describe('AddressBar', () => {
  it('says "Not secure" for an insecure page', () => {
    renderBar({ url: 'http://payfiow.com/secure', secure: false });
    expect(screen.getByText('Not secure')).toBeTruthy();
    expect(screen.queryByLabelText('Secure connection')).toBeNull();
  });

  it('shows a padlock named "Secure connection" for a secure page', () => {
    renderBar();
    expect(screen.getByLabelText('Secure connection')).toBeTruthy();
    expect(screen.queryByText('Not secure')).toBeNull();
  });

  it('shows the whole URL with the host in bold', () => {
    renderBar();
    const address = screen.getByLabelText('Address');
    expect(address.textContent).toBe(URL_TEXT);
    expect(address.querySelector('strong')?.textContent).toBe('ravenmoor.com.login-portal.net');
  });

  it('never cuts the URL short', () => {
    renderBar();
    const address = screen.getByLabelText('Address');
    expect(address.className).not.toMatch(/truncate|ellipsis/);
  });

  it('has back, forward and reload, all disabled', () => {
    renderBar();
    for (const name of ['Back', 'Forward', 'Reload']) {
      expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(true);
    }
  });

  it('REPORT PHISHING calls onReport', () => {
    const { onReport } = renderBar();
    fireEvent.click(screen.getByRole('button', { name: /report phishing/i }));
    expect(onReport).toHaveBeenCalledTimes(1);
  });

  it('REPORT PHISHING is disabled while disabled', () => {
    renderBar({ disabled: true });
    expect((screen.getByRole('button', { name: /report phishing/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});
