import { request } from './client';

/**
 * What opening an attachment did. A malicious file starts a ransomware incident; `incidentId` is
 * null when that incident was already solved, failed or contained, so there is nothing to show.
 */
export type OpenAttachmentResult =
  | { malicious: false; preview: string }
  | { malicious: true; incidentId: string | null };

/** The puzzle of an incident: the picture to solve while it is open, otherwise only how it ended. */
export type PuzzleResult =
  | { status: 'open'; image: string; triesLeft: number; secondsLeft: number }
  | { status: 'solved' | 'failed' | 'contained' };

/** The verdict on one answer; `dayFailed` is true when it pushed the Breach to 100. */
export type AnswerResult = {
  correct: boolean;
  triesLeft: number;
  status: 'open' | 'solved' | 'failed';
  breach: number;
  dayFailed: boolean;
};

/** Opens an email's attachment and returns its preview, or the ransomware incident it started. */
export function openAttachment(attemptId: string, scenarioId: string): Promise<OpenAttachmentResult> {
  return request<OpenAttachmentResult>('POST', `/api/game/attempts/${attemptId}/attachments/${scenarioId}/open`);
}

/** Fetches the incident's puzzle. The server creates it on the first call and keeps the solution. */
export function fetchPuzzle(incidentId: string): Promise<PuzzleResult> {
  return request<PuzzleResult>('POST', `/api/game/ransomware/${incidentId}/puzzle`);
}

/** Submits one digit as the answer to the incident's puzzle. */
export function submitAnswer(incidentId: string, answer: number): Promise<AnswerResult> {
  return request<AnswerResult>('POST', `/api/game/ransomware/${incidentId}/answer`, { answer });
}
