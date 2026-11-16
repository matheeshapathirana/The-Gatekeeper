import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import { MailApp } from './MailApp';
import { makeResult, makeScenario } from './testFixtures';

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const emit = <K extends keyof GameEvents>(type: K, payload: GameEvents[K]) => act(() => gameBus.emit(type, payload));
const scenario = (id: string) => makeScenario({ id, subject: `Subject ${id}`, sender: { name: `Sender ${id}`, address: `${id}@x.com` } });
const startDay = (attemptId = 'a1') => emit('dayStarted', { attemptId, day: 1, clockSeconds: 180 });
const arrive = (id: string) => emit('emailArrived', { scenario: scenario(id) });
const row = (id: string) => screen.getByRole('button', { name: new RegExp(`Subject ${id}`) });
const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

const phishingResult = makeResult({
  correct: true,
  scoreDelta: 100,
  score: 100,
  redFlags: [{ category: 'sender', text: 'Sender is a lookalike' }],
  explanation: 'Lookalike domain.',
});

describe('MailApp', () => {
  it('shows arriving emails and opens one on click', () => {
    const opened: GameEvents['emailOpened'][] = [];
    const off = gameBus.on('emailOpened', (payload) => opened.push(payload));
    render(<MailApp />);
    startDay();
    arrive('a');
    arrive('b');

    expect(screen.getAllByText('Unread')).toHaveLength(2);
    fireEvent.click(row('a'));
    fireEvent.click(row('a'));
    off();

    expect(screen.getByRole('heading', { name: 'Subject a' })).toBeTruthy();
    expect(opened).toHaveLength(1);
    expect(screen.getAllByText('Unread')).toHaveLength(1);
  });

  it('counts down to the next email from the day schedule, then says all have arrived', () => {
    const schedule = { emailCount: 2, arrivalSeconds: 20, activeMs: 8000 };
    const { rerender } = render(<MailApp schedule={schedule} />);
    startDay();
    arrive('a');
    // One email is in; the second is due 20 s into the day, so 12 s are left.
    expect(screen.getByText('0:12')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Next email' }).getAttribute('aria-valuenow')).toBe('40');
    expect(screen.getByText('0 of 2 emails decided today')).toBeTruthy();

    arrive('b');
    rerender(<MailApp schedule={schedule} />);
    expect(screen.getByText('All emails have arrived')).toBeTruthy();
  });

  it('a verdict shows the feedback card', async () => {
    fetchMock.mockResolvedValue(reply(phishingResult));
    render(<MailApp />);
    startDay();
    arrive('a');
    fireEvent.click(row('a'));

    fireEvent.click(screen.getByRole('button', { name: 'REPORT PHISH' }));
    expect(await screen.findByRole('dialog', { name: 'NICE CATCH!' })).toBeTruthy();
    expect(screen.getByText('Lookalike domain.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'NEXT EMAIL' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('REPORTED')).toBeTruthy();
  });

  it('NEXT EMAIL returns focus to the selected email', async () => {
    fetchMock.mockResolvedValue(reply(phishingResult));
    render(<MailApp />);
    startDay();
    arrive('a');
    fireEvent.click(row('a'));
    fireEvent.click(screen.getByRole('button', { name: 'REPORT PHISH' }));
    await screen.findByRole('dialog');

    fireEvent.click(screen.getByRole('button', { name: 'NEXT EMAIL' }));

    expect(document.activeElement).toBe(row('a'));
  });

  it('keeps the inbox and reading pane inert while the card is open', async () => {
    fetchMock.mockResolvedValue(reply(phishingResult));
    render(<MailApp />);
    startDay();
    arrive('a');
    fireEvent.click(row('a'));
    expect(row('a').closest('[inert]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'REPORT PHISH' }));
    await screen.findByRole('dialog');
    expect(row('a').closest('[inert]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'SAFE' }).closest('[inert]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'NEXT EMAIL' }).closest('[inert]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'NEXT EMAIL' }));
    expect(row('a').closest('[inert]')).toBeNull();
  });

  it('a result that arrives after a new day does not attach to a new email', async () => {
    let reply_!: (response: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((resolve) => (reply_ = resolve)));
    render(<MailApp />);
    startDay('a1');
    arrive('a');
    fireEvent.click(row('a'));
    fireEvent.click(screen.getByRole('button', { name: 'REPORT PHISH' }));

    startDay('a2');
    arrive('a');
    fireEvent.click(row('a'));
    await act(async () => {
      reply_(reply(phishingResult));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    fetchMock.mockReturnValue(new Promise(() => {}));
    fireEvent.click(screen.getByRole('button', { name: 'SAFE' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('sends one verdict however fast the buttons are clicked', () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    render(<MailApp />);
    startDay();
    arrive('a');
    fireEvent.click(row('a'));

    fireEvent.click(screen.getByRole('button', { name: 'SAFE' }));
    fireEvent.click(screen.getByRole('button', { name: 'REPORT PHISH' }));
    fireEvent.click(screen.getByRole('button', { name: 'SAFE' }));

    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('a retryable failure re-enables the buttons and shows the message', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    render(<MailApp />);
    startDay();
    arrive('a');
    fireEvent.click(row('a'));

    fireEvent.click(screen.getByRole('button', { name: 'SAFE' }));
    expect((await screen.findByRole('alert')).textContent).toContain("We can't reach the server");
    expect((screen.getByRole('button', { name: 'SAFE' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('a duplicate emailArrived keeps one row', () => {
    render(<MailApp />);
    startDay();
    arrive('a');
    arrive('a');
    expect(screen.getAllByRole('button', { name: /Subject a/ })).toHaveLength(1);
  });

  it('verdictResolved for an unknown email is ignored', () => {
    render(<MailApp />);
    startDay();
    arrive('a');
    emit('verdictResolved', { scenarioId: 'zzz', result: phishingResult });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closing the feedback card emits feedbackClosed with the scenario id', async () => {
    fetchMock.mockResolvedValue(reply(phishingResult));
    const closed: GameEvents['feedbackClosed'][] = [];
    const off = gameBus.on('feedbackClosed', (payload) => closed.push(payload));
    render(<MailApp />);
    startDay();
    arrive('a');
    arrive('b');
    fireEvent.click(row('b'));
    fireEvent.click(screen.getByRole('button', { name: 'REPORT PHISH' }));
    await screen.findByRole('dialog');
    expect(closed).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'NEXT EMAIL' }));
    off();

    expect(closed).toEqual([{ scenarioId: 'b' }]);
  });

  it('S decides the open email, and Esc closes the card with feedbackClosed', async () => {
    fetchMock.mockResolvedValue(reply(phishingResult));
    const closed: GameEvents['feedbackClosed'][] = [];
    const off = gameBus.on('feedbackClosed', (payload) => closed.push(payload));
    render(<MailApp />);
    startDay();
    arrive('a');
    arrive('b');

    fireEvent.keyDown(window, { key: 'j' });
    expect(screen.getByRole('heading', { name: 'Subject a' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'j' });
    expect(screen.getByRole('heading', { name: 'Subject b' })).toBeTruthy();

    fireEvent.keyDown(window, { key: 's' });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(await screen.findByRole('dialog')).toBeTruthy();
    // The key listener is re-attached in an effect once the card is open. Flush it first, or on a slow
    // run Esc reaches the old listener (card closed) and is ignored.
    await act(async () => {});

    fireEvent.keyDown(window, { key: 'Escape' });
    off();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(closed).toEqual([{ scenarioId: 'b' }]);
  });

  it('shortcutsEnabled={false} turns the keys off', () => {
    render(<MailApp shortcutsEnabled={false} />);
    startDay();
    arrive('a');

    fireEvent.keyDown(window, { key: 'j' });

    expect(screen.queryByRole('heading', { name: 'Subject a' })).toBeNull();
  });

  it('a new dayStarted clears the inbox and closes the feedback card', async () => {
    fetchMock.mockResolvedValue(reply(phishingResult));
    render(<MailApp />);
    startDay();
    arrive('a');
    fireEvent.click(row('a'));
    fireEvent.click(screen.getByRole('button', { name: 'REPORT PHISH' }));
    await screen.findByRole('dialog');

    startDay('a2');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: /Subject a/ })).toBeNull();
  });
});
