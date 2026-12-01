// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents, LoginPage } from '@/events/types';
import { EmailBody } from './EmailBody';
import { makeScenario } from './testFixtures';

let hovered: GameEvents['linkHovered'][];
let off: () => void;

beforeEach(() => {
  hovered = [];
  off = gameBus.on('linkHovered', (payload) => hovered.push(payload));
});

afterEach(() => {
  off();
  cleanup();
});

const REAL_URL = 'https://payflow-verify.net/login';
const link = (id: string, text = 'Review activity') => ({ id, text, href: REAL_URL, page: null });

describe('EmailBody', () => {
  it('renders a link alone on its line as a CTA', () => {
    render(<EmailBody scenario={makeScenario({ body: 'Hi\n\n{{link:renew}}\n\nBye', links: [link('renew')] })} />);
    expect(screen.getByRole('link', { name: 'Review activity' }).dataset.variant).toBe('cta');
  });

  it('renders an inline link as underlined text', () => {
    render(<EmailBody scenario={makeScenario({ body: 'Click {{link:a}} now', links: [link('a', 'here')] })} />);
    expect(screen.getByRole('link', { name: 'here' }).dataset.variant).toBe('inline');
    expect(screen.getByText(/Click/)).toBeTruthy();
    expect(screen.getByText(/now/)).toBeTruthy();
  });

  it('never uses the real href', () => {
    render(<EmailBody scenario={makeScenario({ body: '{{link:a}}', links: [link('a')] })} />);
    expect(screen.getByRole('link').getAttribute('href')).toBe('#');
  });

  it('hover and focus emit the real URL, leave and blur emit null', () => {
    render(<EmailBody scenario={makeScenario({ body: '{{link:a}}', links: [link('a')] })} />);
    const anchor = screen.getByRole('link');

    fireEvent.mouseEnter(anchor);
    fireEvent.mouseLeave(anchor);
    fireEvent.focus(anchor);
    fireEvent.blur(anchor);

    expect(hovered).toEqual([{ url: REAL_URL }, { url: null }, { url: REAL_URL }, { url: null }]);
  });

  it('click and auxclick are default-prevented', () => {
    render(<EmailBody scenario={makeScenario({ body: '{{link:a}}', links: [link('a')] })} />);
    const anchor = screen.getByRole('link');
    expect(fireEvent.click(anchor)).toBe(false);
    expect(fireEvent(anchor, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }))).toBe(false);
  });

  it('renders HTML in the body as text', () => {
    const { container } = render(<EmailBody scenario={makeScenario({ body: '<img src=x onerror=alert(1)>' })} />);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy();
  });

  it('leaves an unknown placeholder as text and skips unreferenced links', () => {
    render(<EmailBody scenario={makeScenario({ body: 'See {{link:zzz}} here', links: [link('unused')] })} />);
    expect(screen.getByText('See {{link:zzz}} here')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  describe('the attachment', () => {
    const attached = makeScenario({ attachment: { name: 'statement.pdf', sizeKb: 120 } });

    it('shows as a chip that cannot be opened before the email is', () => {
      render(<EmailBody scenario={attached} />);
      const button = screen.getByRole('button', { name: /statement\.pdf/ }) as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(screen.queryByRole('link')).toBeNull();
    });

    it('can be opened once the email is open', () => {
      render(<EmailBody scenario={attached} openedAt={1000} />);
      const button = screen.getByRole('button', { name: /statement\.pdf/ }) as HTMLButtonElement;
      expect(button.disabled).toBe(false);
    });

    it('is absent from an email without one', () => {
      render(<EmailBody scenario={makeScenario()} openedAt={1000} />);
      expect(screen.queryByRole('button')).toBeNull();
    });
  });

  describe('opening the page behind a link', () => {
    const page: LoginPage = {
      url: 'http://payfiow.com/secure',
      secure: false,
      brand: 'PayFlow',
      title: 'Verify your PayFlow account',
      fields: ['email', 'password'],
    };
    const withPage = makeScenario({ id: 's1', kind: 'login_page', body: '{{link:go}}', links: [{ ...link('go'), page }] });

    let opened: GameEvents['linkOpened'][];
    let offOpened: () => void;
    beforeEach(() => {
      opened = [];
      offOpened = gameBus.on('linkOpened', (payload) => opened.push(payload));
    });
    afterEach(() => offOpened());

    it('a link with a page emits linkOpened and still stays in the game', () => {
      render(<EmailBody scenario={withPage} openedAt={1000} decided={false} />);
      expect(fireEvent.click(screen.getByRole('link'))).toBe(false);
      expect(opened).toEqual([{ scenarioId: 's1', page, openedAt: 1000, decided: false }]);
    });

    it('passes on that the email is already decided', () => {
      render(<EmailBody scenario={withPage} openedAt={1000} decided />);
      fireEvent.click(screen.getByRole('link'));
      expect(opened[0]?.decided).toBe(true);
    });

    it('a page on an ordinary email opens nothing: the browser is for login_page emails (Day 3 on)', () => {
      render(<EmailBody scenario={{ ...withPage, kind: 'email' }} openedAt={1000} decided={false} />);
      fireEvent.click(screen.getByRole('link'));
      expect(opened).toEqual([]);
    });

    it('a link without a page opens nothing', () => {
      render(<EmailBody scenario={makeScenario({ body: '{{link:a}}', links: [link('a')] })} openedAt={1000} decided={false} />);
      fireEvent.click(screen.getByRole('link'));
      expect(opened).toEqual([]);
    });

    it('an email that was never opened opens nothing', () => {
      render(<EmailBody scenario={withPage} />);
      fireEvent.click(screen.getByRole('link'));
      expect(opened).toEqual([]);
    });
  });
});
