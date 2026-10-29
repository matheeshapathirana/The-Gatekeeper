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

  it('a verdict shows the feedback card', async () => {
    fetchMock.mockResolvedValue(reply(phishingResult));
    render(<MailApp />);
    startDay();
    arrive('a');
    fireEvent.click(row('a'));

    fireEvent.click(screen.getByRole('button', { name: 'REPORT PHISH' }));
    expect(await screen.findByRole('dialog', { name: 'NICE CATCH!' })).toBeTruthy();
    expect(screen.getByText('Sender is a lookalike')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'NEXT EMAIL' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Reported')).toBeTruthy();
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
