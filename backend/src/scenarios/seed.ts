import type { DbClient } from '../db/client.js';
import type { Scenario } from './schema.js';

// Upserts rather than replaces: attempts and verdicts point at scenario rows, so rows are never deleted.
export async function seedScenarios(db: DbClient, scenarios: Scenario[]): Promise<number> {
  for (const { id, day, kind, category, public: content, answer } of scenarios) {
    const data = {
      day,
      kind,
      category,
      isPhishing: answer.isPhishing,
      breachDamage: answer.breachDamage,
      maliciousAttachment: answer.maliciousAttachment,
      content,
      redFlags: answer.redFlags,
      explanation: answer.explanation,
    };
    await db.scenario.upsert({ where: { id }, create: { id, ...data }, update: data });
  }
  return scenarios.length;
}
