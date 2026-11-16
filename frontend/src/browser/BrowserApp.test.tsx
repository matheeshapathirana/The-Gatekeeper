import { useLayoutEffect } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents, LoginPage } from '@/events/types';
import { BrowserApp } from './BrowserApp';
import type { OpenBrowserState } from './browserState';

const NOW = 1_000_000_000_000;

const page: LoginPage = {
  url: 'http://payfiow.com/secure',
  secure: false,
  brand: 'PayFlow',
  title: 'Verify your PayFlow account',
  fields: ['email', 'password'],
};

const state = (partial: Partial<OpenBrowserState> = {}): OpenBrowserState => ({
  status: 'ready',
  scenarioId: 's1',
  page,
  openedAt: NOW - 4_000,
  error: null,
  ...partial,
});

let given: GameEvents['verdictGiven'][];
let off: () => void;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  given = [];
  off = gameBus.on('verdictGiven', (payload) => given.push(payload));
});

afterEach(() => {
  off();
  cleanup();
  vi.useRealTimers();
});

function renderApp(partial: Partial<OpenBrowserState> = {}) {
  const onClose = vi.fn();
  const view = render(<BrowserApp state={state(partial)} playerEmail="you@ravenmoor.com" onClose={onClose} />);
  return { onClose, ...view };
}

const signIn = () => screen.getByRole('button', { name: 'Sign in' }) as HTMLButtonElement;
const report = () => screen.getByRole('button', { name: /report phishing/i }) as HTMLButtonElement;

describe('BrowserApp', () => {
  it('is a region named Browser with the page title on its tab and the legend', () => {
    renderApp();
    const region = screen.getByRole('region', { name: 'Browser' });
    expect(region).toBeTruthy();
    expect(screen.getAllByText('Verify your PayFlow account').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('YOUR CALL:')).toBeTruthy();
    expect(region.textContent).toContain('= you trust this page (counts as SAFE)');
    expect(region.textContent).toContain("= you don't (counts as REPORT)");
    expect(screen.getByText('Esc closes the browser')).toBeTruthy();
  });

  it('Sign in sends signed_in, timed from opening the email', () => {
    renderApp();
    fireEvent.click(signIn());
    expect(given).toEqual([{ scenarioId: 's1', verdict: 'signed_in', seconds: 4 }]);
  });

  it('REPORT PHISHING sends report', () => {
    renderApp();
    fireEvent.click(report());
    expect(given).toEqual([{ scenarioId: 's1', verdict: 'report', seconds: 4 }]);
  });

  it('sends one verdict for a double click', () => {
    renderApp();
    fireEvent.click(signIn());
    fireEvent.click(signIn());
    fireEvent.click(report());
    expect(given).toHaveLength(1);
  });

  it.each(['sending', 'decided'] as const)('both buttons are off while %s', (status) => {
    renderApp({ status });
    expect(signIn().disabled).toBe(true);
    expect(report().disabled).toBe(true);
  });

  it('shows the error as an alert', () => {
    renderApp({ error: "Couldn't send your answer. Try again." });
    expect(screen.getByRole('alert').textContent).toBe("Couldn't send your answer. Try again.");
  });

  it('Esc closes; a held or modified Esc does not', () => {
    const { onClose } = renderApp();
    fireEvent.keyDown(window, { key: 'Escape', repeat: true });
    fireEvent.keyDown(window, { key: 'Escape', ctrlKey: true });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('the tab × closes', () => {
    const { onClose } = renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Close Browser' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('focuses the address on open', () => {
    renderApp();
    expect(document.activeElement).toBe(screen.getByLabelText('Address'));
  });

  it('gives focus back to the opener after Esc', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const { unmount } = renderApp();
    fireEvent.keyDown(window, { key: 'Escape' });
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('remembers the opener even when hiding the Inbox blurs it before effects run', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    // In a real browser, hiding the Inbox in the same commit drops focus from the link before effects run.
    function BlurFirst() {
      useLayoutEffect(() => opener.blur(), []);
      return null;
    }
    const onClose = vi.fn();
    const { unmount } = render(
      <>
        <BlurFirst />
        <BrowserApp state={state()} playerEmail="you@ravenmoor.com" onClose={onClose} />
      </>,
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('leaves focus alone when closed by a verdict', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const { unmount } = renderApp();
    unmount();
    expect(document.activeElement).not.toBe(opener);
    opener.remove();
  });
});
