import type { LeaderboardEntry, PublicScenario, Verdict, VerdictResult } from '@/events/types';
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

export type ReportDecision = {
  scenarioId: string;
  sender: string;
  subject: string;
  isPhishing: boolean;
  verdict: Verdict;
  correct: boolean;
  scoreDelta: number;
  missedFlags: { category: Topic; text: string }[];
  explanation: string;
};

export type DayReport = DaySummary & {
  day: number;
  accuracy: number;
  decisions: ReportDecision[];
  categories: { topic: Topic; correct: number; decided: number }[];
  weakestTopic: Topic | null;
};

/** The full report of a finished day. */
export function fetchReport(attemptId: string): Promise<DayReport> {
  return request<DayReport>('GET', `/api/game/attempts/${attemptId}/report`);
}

export type Progress = {
  unlockedDay: number;
  days: { day: number; emailCount: number; clockSeconds: number; passed: boolean; bestScore: number }[];
  topics: { topic: Topic; correct: number; decided: number }[];
  weakestTopic: Topic | null;
  leaderboardScore: number;
};

/** What the player may start, and how they are doing across all their play. */
export function fetchProgress(): Promise<Progress> {
  return request<Progress>('GET', '/api/game/progress');
}

/** The top 10, and your own row when you rank below 10 (otherwise null). */
export type Leaderboard = { entries: LeaderboardEntry[]; you: LeaderboardEntry | null };

export function fetchLeaderboard(): Promise<Leaderboard> {
  return request<Leaderboard>('GET', '/api/game/leaderboard');
}

export type AchievementId =
  | 'first_shift'
  | 'zero_breach'
  | 'perfect_shift'
  | 'ransomware_survivor'
  | 'gatekeeper'
  | 'untouchable';

export type Achievement = {
  id: AchievementId;
  title: string;
  description: string;
  earned: boolean;
  days: number[];
  earnedAt: string | null;
  firstAttemptId: string | null;
};

/** Achievements plus the viewer's own rank and score: everything a share card needs in one request. */
export type AchievementsResponse = {
  achievements: Achievement[];
  rank: number | null;
  leaderboardScore: number;
  displayName: string;
};

export function fetchAchievements(): Promise<AchievementsResponse> {
  return request<AchievementsResponse>('GET', '/api/game/achievements');
}
