import { useGameEvent } from '@/events/useGameEvent';
import { play } from './sfx';

/** Plays a sound for each game event. Mount once, on the desk. */
export function useSfx() {
  useGameEvent('dayStarted', () => play('start'));
  useGameEvent('emailArrived', () => play('mail'));
  useGameEvent('emailOpened', () => play('click'));
  useGameEvent('linkOpened', () => play('click'));
  useGameEvent('attachmentOpened', () => play('click'));
  useGameEvent('verdictGiven', () => play('click'));
  useGameEvent('verdictResolved', ({ result }) => play(result.correct ? 'correct' : 'wrong'));
  useGameEvent('breachChanged', ({ breach }) => breach >= 70 && play('breach'));
  useGameEvent('ransomwareTriggered', () => play('alarm'));
  useGameEvent('ransomwareResolved', ({ solved }) => play(solved ? 'win' : 'lose'));
  useGameEvent('dayEnded', ({ reason }) => play(reason === 'breach' || reason === 'ransomware' ? 'lose' : 'win'));
}
