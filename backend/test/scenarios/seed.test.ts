// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadScenarios } from '../../src/scenarios/load.js';
import { seedScenarios } from '../../src/scenarios/seed.js';
import { createTestContext, type TestContext } from '../helpers/app.js';

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(() => ctx.close());

describe('seedScenarios', () => {
  const scenarios = loadScenarios();

  it('stores the public part, red flags and explanation of each scenario', async () => {
    expect(await seedScenarios(ctx.db, scenarios)).toBe(scenarios.length);

    const source = scenarios.find((s) => s.answer.isPhishing)!;
    const row = await ctx.db.scenario.findUniqueOrThrow({ where: { id: source.id } });
    expect(row).toMatchObject({
      day: source.day,
      kind: source.kind,
      category: source.category,
      isPhishing: true,
      breachDamage: source.answer.breachDamage,
      explanation: source.answer.explanation,
    });
    expect(row.content).toEqual(source.public);
    expect(row.redFlags).toEqual(source.answer.redFlags);
  });

  it('can run twice without duplicating rows', async () => {
    await seedScenarios(ctx.db, scenarios);
    await seedScenarios(ctx.db, scenarios);
    expect(await ctx.db.scenario.count()).toBe(scenarios.length);
  });
});
