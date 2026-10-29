import { randomInt } from 'node:crypto';
import type { Scenario } from '../scenarios/schema.js';

// What the player may see before deciding (docs/03 §6). Everything that gives the answer away
// (is_phishing, category, breach damage, red flags, explanation) stays in the database.

type Content = Scenario['public'];

export interface PublicScenario extends Omit<Content, 'attachment'> {
  id: string;
  kind: Scenario['kind'];
  // The preview is sent by the attachment route, which is also where ransomware triggers.
  attachment: Omit<NonNullable<Content['attachment']>, 'preview'> | null;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});

// {time} reads as "a few minutes before the email arrived" (docs/08 §3).
const TIME_OFFSET_MS = 4 * 60 * 1000;

export function toPublicScenario(
  scenario: { id: string; kind: Scenario['kind']; content: unknown },
  player: { displayName: string; now: Date },
): PublicScenario {
  // Validated by the scenario schema before it was seeded.
  const { attachment, ...content } = scenario.content as Content;
  const values: Record<string, string> = {
    displayName: player.displayName,
    date: dateFormat.format(player.now),
    time: timeFormat.format(new Date(player.now.getTime() - TIME_OFFSET_MS)),
  };
  // One pass, so a value is never itself searched for placeholders.
  const fill = (text: string) => text.replace(/\{(displayName|date|time)\}/g, (_, key: string) => values[key]!);

  return {
    id: scenario.id,
    kind: scenario.kind,
    ...content,
    subject: fill(content.subject),
    body: fill(content.body),
    attachment: attachment ? { name: attachment.name, sizeKb: attachment.sizeKb } : null,
  };
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

// Roughly half phishing, so that reporting everything is punished (docs/02 §3).
export function pickScenarios<T extends { isPhishing: boolean }>(pool: T[], count: number): T[] {
  const phishing = shuffle(pool.filter((s) => s.isPhishing));
  const genuine = shuffle(pool.filter((s) => !s.isPhishing));

  const picked = [
    ...phishing.splice(0, Math.floor(count / 2)),
    ...genuine.splice(0, Math.ceil(count / 2)),
  ];
  // Top up from whatever is left when one kind ran short.
  picked.push(...shuffle([...phishing, ...genuine]).slice(0, count - picked.length));
  return shuffle(picked);
}
