import type { Progress, Topic } from '@/api/game';

/** The red-flag topics in the order the performance review lists them. */
export const TOPIC_ORDER: Topic[] = ['sender', 'links', 'pressure', 'login_page', 'attachments'];

export const TOPIC_LABELS: Record<Topic, string> = {
  sender: 'Suspicious sender',
  links: 'Lookalike links',
  pressure: 'Pressure & urgency',
  login_page: 'Fake login pages',
  attachments: 'Attachments',
};

// The server names a weakest topic only from this many decisions in it (docs/02-gameplay.md §8).
const ENOUGH_DECISIONS = 3;

export const accuracy = ({ correct, decided }: { correct: number; decided: number }) =>
  decided === 0 ? null : correct / decided;

export type Standing = 'new' | 'learning' | 'sharp';

/**
 * What the coach can say when the server names no weakest topic: nothing played yet, too few decisions
 * in some topic to judge it, or every played topic judged and none weak.
 */
export function coachStanding(topics: Progress['topics']): Standing {
  const played = topics.filter((topic) => topic.decided > 0);
  if (played.length === 0) return 'new';
  return played.every((topic) => topic.decided >= ENOUGH_DECISIONS) ? 'sharp' : 'learning';
}
