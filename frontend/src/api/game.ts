import type { Verdict, VerdictResult } from '@/events/types';
import { request } from './client';

export type VerdictBody = { scenarioId: string; verdict: Verdict; seconds: number };

/** Judges one decision on the server and returns the result, red flags and explanation. */
export function postVerdict(attemptId: string, body: VerdictBody): Promise<VerdictResult> {
  return request<VerdictResult>('POST', `/api/game/attempts/${attemptId}/verdicts`, body);
}
