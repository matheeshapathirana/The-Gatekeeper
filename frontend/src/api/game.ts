import type { PublicScenario, Verdict, VerdictResult } from '@/events/types';
import type { DayRule } from '@/game/dayTimer';
import { request } from './client';

export type VerdictBody = { scenarioId: string; verdict: Verdict; seconds: number };

export type StartedAttempt = DayRule & { attemptId: string; day: number };

export type DaySummary = {
  status: 'passed' | 'failed';
  failReason: 'breach' | 'ransomware' | null;
  score: number;
  breach: number;
  correct: number;
  decided: number;
  total: number;
  missed: number;
};

/** Starts a day and returns its id and rules. */
export function startAttempt(day: number): Promise<StartedAttempt> {
  return request<StartedAttempt>('POST', '/api/game/attempts', { day });
}

/** Fetches the next email of the day, or undefined when none is left. */
export function fetchNext(attemptId: string): Promise<{ scenario: PublicScenario } | undefined> {
  return request<{ scenario: PublicScenario } | undefined>('GET', `/api/game/attempts/${attemptId}/next`);
}

/** Judges one decision on the server and returns the result, red flags and explanation. */
export function postVerdict(attemptId: string, body: VerdictBody): Promise<VerdictResult> {
  return request<VerdictResult>('POST', `/api/game/attempts/${attemptId}/verdicts`, body);
}

/** Ends the day and returns its summary. */
export function finishAttempt(attemptId: string, reason: 'clock' | 'all_decided'): Promise<DaySummary> {
  return request<DaySummary>('POST', `/api/game/attempts/${attemptId}/finish`, { reason });
}

export type Topic = 'sender' | 'links' | 'login_page' | 'attachments' | 'pressure';

export type DayProgress = {
  day: number;
  emailCount: number;
  clockSeconds: number;
  passed: boolean;
  /** Best score of a passed attempt; null until the day is passed. */
  bestScore: number | null;
};

export type Progress = {
  /** The highest day the player may start. */
  unlockedDay: number;
  days: DayProgress[];
  /** Decisions per red-flag topic, across all of the player's attempts. */
  topics: { topic: Topic; correct: number; decided: number }[];
  weakestTopic: Topic | null;
  leaderboardScore: number;
};

export type LeaderboardEntry = { rank: number; displayName: string; score: number; you: boolean };

export type Leaderboard = {
  entries: LeaderboardEntry[];
  /** The player's own row when they rank below `entries`. */
  you: LeaderboardEntry | null;
};

/** What the office shows about the player: unlocked days, best scores and accuracy per topic. */
export function fetchProgress(): Promise<Progress> {
  return request<Progress>('GET', '/api/game/progress');
}

/** The top 10 players, plus the player's own row when they rank lower. */
export function fetchLeaderboard(): Promise<Leaderboard> {
  return request<Leaderboard>('GET', '/api/game/leaderboard');
}
