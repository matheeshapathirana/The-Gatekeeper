// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { gameBus } from '@/events/gameBus';
import { useOpenIncident } from './useOpenIncident';

afterEach(cleanup);

const trigger = (incidentId: string) => act(() => gameBus.emit('ransomwareTriggered', { incidentId }));
const resolve = (incidentId: string, extra: { solved?: boolean; contained?: boolean } = {}) =>
  act(() => gameBus.emit('ransomwareResolved', { incidentId, solved: false, ...extra }));
const startDay = () => act(() => gameBus.emit('dayStarted', { attemptId: 'a2', day: 4, clockSeconds: 180 }));

describe('useOpenIncident', () => {
  it('is null until an incident is triggered', () => {
    const { result } = renderHook(() => useOpenIncident());
    expect(result.current).toBeNull();
  });

  it('returns the id after ransomwareTriggered', () => {
    const { result } = renderHook(() => useOpenIncident());
    trigger('i1');
    expect(result.current).toBe('i1');
  });

  it('is null again after that incident resolves', () => {
    const { result } = renderHook(() => useOpenIncident());
    trigger('i1');
    resolve('i1', { solved: true });
    expect(result.current).toBeNull();
  });

  it('is null again after a contained incident resolves', () => {
    const { result } = renderHook(() => useOpenIncident());
    trigger('i1');
    resolve('i1', { contained: true });
    expect(result.current).toBeNull();
  });

  it('is null after the next dayStarted', () => {
    const { result } = renderHook(() => useOpenIncident());
    trigger('i1');
    startDay();
    expect(result.current).toBeNull();
  });

  it('a resolve for a different id leaves it open', () => {
    const { result } = renderHook(() => useOpenIncident());
    trigger('i1');
    resolve('other');
    expect(result.current).toBe('i1');
  });

  it('a second trigger keeps the first on screen, then shows the next after the first resolves', () => {
    const { result } = renderHook(() => useOpenIncident());
    trigger('i1');
    trigger('i2');
    expect(result.current).toBe('i1');
    resolve('i1', { solved: true });
    expect(result.current).toBe('i2');
    resolve('i2');
    expect(result.current).toBeNull();
  });

  it('a repeated trigger for the same id does not queue it twice', () => {
    const { result } = renderHook(() => useOpenIncident());
    trigger('i1');
    trigger('i1');
    resolve('i1');
    expect(result.current).toBeNull();
  });

  it('a second incident resolving first leaves the first showing', () => {
    const { result } = renderHook(() => useOpenIncident());
    trigger('i1');
    trigger('i2');
    resolve('i2');
    expect(result.current).toBe('i1');
  });
});
