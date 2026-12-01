// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameBus } from '@/events/gameBus';
import { isMuted, play, setMuted, SOUNDS } from './sfx';
import { useSfx } from './useSfx';

describe('sfx', () => {
  const playMock = vi.fn<() => Promise<void>>();
  const created: { src: string; volume: number }[] = [];

  beforeEach(() => {
    localStorage.clear();
    created.length = 0;
    playMock.mockReset().mockResolvedValue(undefined);

    vi.stubGlobal(
      'Audio',
      class MockAudio {
        src: string;
        volume = 1;
        constructor(src: string) {
          this.src = src;
          const record = { src, volume: 1 };
          created.push(record);
          return new Proxy(this, {
            set(target, prop, value) {
              if (prop === 'volume') record.volume = value;
              (target as Record<PropertyKey, unknown>)[prop] = value;
              return true;
            },
          });
        }
        play = playMock;
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('plays the requested sound asset at configured volume', () => {
    play('mail');
    expect(created).toHaveLength(1);
    expect(created[0].src).toBe(SOUNDS.mail);
    expect(created[0].volume).toBe(0.4);
    expect(playMock).toHaveBeenCalledTimes(1);
  });

  it('respects mute state in localStorage', () => {
    setMuted(true);
    expect(isMuted()).toBe(true);
    play('click');
    expect(created).toHaveLength(0);

    setMuted(false);
    expect(isMuted()).toBe(false);
    play('click');
    expect(created).toHaveLength(1);
  });

  it('swallows rejected play() promises without throwing', () => {
    playMock.mockRejectedValueOnce(new Error('NotAllowedError'));
    expect(() => play('alarm')).not.toThrow();
  });

  it('plays mapped sounds for gameBus events via useSfx', () => {
    renderHook(() => useSfx());

    gameBus.emit('dayStarted', { attemptId: 'a1', day: 1, clockSeconds: 120 });
    gameBus.emit('ransomwareTriggered', { incidentId: 'inc1' });
    gameBus.emit('dayEnded', { reason: 'all_decided' });

    expect(created.map((c) => c.src)).toEqual([SOUNDS.start, SOUNDS.alarm, SOUNDS.win]);
  });
});
