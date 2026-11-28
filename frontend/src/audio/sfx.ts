import alarmSfx from '@/assets/sounds/alarm.mp3';
import breachSfx from '@/assets/sounds/breach.mp3';
import clickSfx from '@/assets/sounds/click.mp3';
import correctSfx from '@/assets/sounds/correct.mp3';
import loseSfx from '@/assets/sounds/lose.mp3';
import mailSfx from '@/assets/sounds/mail.mp3';
import startSfx from '@/assets/sounds/start.mp3';
import winSfx from '@/assets/sounds/win.mp3';
import wrongSfx from '@/assets/sounds/wrong.mp3';

// Modern UI and game sound effects from Mixkit, bundled as static assets.
export const SOUNDS = {
  click: clickSfx,
  mail: mailSfx,
  correct: correctSfx,
  wrong: wrongSfx,
  breach: breachSfx,
  alarm: alarmSfx,
  start: startSfx,
  win: winSfx,
  lose: loseSfx,
} as const;

export type SoundName = keyof typeof SOUNDS;

const MUTE_KEY = 'gatekeeper.muted';
const VOLUME = 0.4;

export function isMuted(): boolean {
  return localStorage.getItem(MUTE_KEY) === '1';
}

export function setMuted(muted: boolean) {
  localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
}

export function play(name: SoundName) {
  if (isMuted() || typeof Audio === 'undefined') return;
  try {
    const audio = new Audio(SOUNDS[name]);
    audio.volume = VOLUME;
    // Browsers may reject play() before a user gesture; jsdom's stub may return undefined.
    const result = audio.play();
    if (result && typeof result.catch === 'function') {
      result.catch(() => {});
    }
  } catch {
    // Audio failing must never break the game.
  }
}
