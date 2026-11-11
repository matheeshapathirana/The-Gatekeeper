import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import { useAttachmentOpener } from './useAttachmentOpener';

type Logged = { [K in keyof GameEvents]: [K, GameEvents[K]] }[keyof GameEvents];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const apiError = (status: number, code: string, message: string) =>
  json({ error: { code, message } }, status);

let log: Logged[];
let unsubscribe: (() => void)[];
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  log = [];
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  unsubscribe = (['ransomwareTriggered', 'attachmentPreviewed', 'attachmentFailed'] as const).map((type) =>
    gameBus.on(type, ((payload: never) => log.push([type, payload] as Logged)) as never),
  );
});

afterEach(() => {
  cleanup();
  unsubscribe.forEach((off) => off());
  vi.unstubAllGlobals();
});

const startDay = (attemptId = 'a1') => gameBus.emit('dayStarted', { attemptId, day: 4, clockSeconds: 180 });
const open = (scenarioId = 's1') => gameBus.emit('attachmentOpened', { scenarioId });
const settled = () => vi.waitFor(() => expect(log.length).toBeGreaterThan(0));

describe('useAttachmentOpener', () => {
  it('posts to the attachment of the current attempt', async () => {
    fetchMock.mockResolvedValue(json({ malicious: false, preview: 'Hello' }));
    renderHook(() => useAttachmentOpener());
    startDay();
    open();
    await settled();

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/game/attempts/a1/attachments/s1/open');
    expect(init.method).toBe('POST');
  });

  it('a malicious file triggers the ransomware incident', async () => {
    fetchMock.mockResolvedValue(json({ malicious: true, incidentId: 'i1' }));
    renderHook(() => useAttachmentOpener());
    startDay();
    open();
    await settled();

    expect(log).toEqual([['ransomwareTriggered', { incidentId: 'i1' }]]);
  });

  it('a malicious file whose incident is already closed only reports it', async () => {
    fetchMock.mockResolvedValue(json({ malicious: true, incidentId: null }));
    renderHook(() => useAttachmentOpener());
    startDay();
    open();
    await settled();

    expect(log).toEqual([
      ['attachmentFailed', { scenarioId: 's1', message: 'That file was already dealt with.' }],
    ]);
  });

  it('a safe file announces its preview', async () => {
    fetchMock.mockResolvedValue(json({ malicious: false, preview: 'Payslip for May' }));
    renderHook(() => useAttachmentOpener());
    startDay();
    open();
    await settled();

    expect(log).toEqual([['attachmentPreviewed', { scenarioId: 's1', preview: 'Payslip for May' }]]);
  });

  it('an API error is reported with its message', async () => {
    fetchMock.mockResolvedValue(apiError(409, 'ATTEMPT_OVER', 'This day has already ended.'));
    renderHook(() => useAttachmentOpener());
    startDay();
    open();
    await settled();

    expect(log).toEqual([['attachmentFailed', { scenarioId: 's1', message: 'This day has already ended.' }]]);
  });

  it('any other error gets a generic message', async () => {
    // A failed fetch becomes an ApiError in `request`; a body that cannot be read is not one.
    fetchMock.mockResolvedValue({ status: 200, text: () => Promise.reject(new Error('boom')) });
    renderHook(() => useAttachmentOpener());
    startDay();
    open();
    await settled();

    expect(log).toEqual([
      ['attachmentFailed', { scenarioId: 's1', message: 'Something went wrong. Please try again.' }],
    ]);
  });

  it('fails when the day has not started', async () => {
    // A previous test's dayStarted must not leak in: this hook instance has seen none.
    renderHook(() => useAttachmentOpener());
    open();
    await settled();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(log).toEqual([['attachmentFailed', { scenarioId: 's1', message: 'The day has not started.' }]]);
  });

  it('a second click for the same email while the first is in flight sends one request', async () => {
    let reply!: (response: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((resolve) => (reply = resolve)));
    renderHook(() => useAttachmentOpener());
    startDay();
    open();
    open();
    reply(json({ malicious: true, incidentId: 'i1' }));
    await settled();

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(log).toEqual([['ransomwareTriggered', { incidentId: 'i1' }]]);
  });

  it('the same email can be opened again once the first request is done', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({ malicious: false, preview: 'Hello' })));
    renderHook(() => useAttachmentOpener());
    startDay();
    open();
    await vi.waitFor(() => expect(log).toHaveLength(1));
    open();
    await vi.waitFor(() => expect(log).toHaveLength(2));

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('different emails open independently', async () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => {}));
    renderHook(() => useAttachmentOpener());
    startDay();
    open('s1');
    open('s2');

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('drops a reply that arrives after a new dayStarted', async () => {
    let reply!: (response: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((resolve) => (reply = resolve)));
    renderHook(() => useAttachmentOpener());
    startDay('a1');
    open();
    startDay('a2');
    reply(json({ malicious: true, incidentId: 'i1' }));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(log).toEqual([]);
  });

  it('drops a failure that arrives after a new dayStarted', async () => {
    let fail!: (error: Error) => void;
    fetchMock.mockReturnValue(new Promise<Response>((_, reject) => (fail = reject)));
    renderHook(() => useAttachmentOpener());
    startDay('a1');
    open();
    startDay('a2');
    fail(new TypeError('Failed to fetch'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(log).toEqual([]);
  });

  it('a new day starts with nothing in flight', async () => {
    fetchMock.mockReturnValueOnce(new Promise<Response>(() => {}));
    fetchMock.mockResolvedValue(json({ malicious: false, preview: 'Hello' }));
    renderHook(() => useAttachmentOpener());
    startDay('a1');
    open();
    startDay('a2');
    open();
    await settled();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]![0]).toBe('/api/game/attempts/a2/attachments/s1/open');
  });
});
