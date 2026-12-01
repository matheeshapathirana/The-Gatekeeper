// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { isUniqueViolation } from '../../src/db/errors.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { attemptWith, seedBank } from '../helpers/game.js';
import { createUser } from '../helpers/users.js';

describe('ransomware incident schema', () => {
  let ctx: TestContext;
  let attemptId: string;
  let scenarioId: string;

  beforeEach(async () => {
    ctx = await createTestContext();
    await seedBank(ctx);
    const user = await createUser(ctx);
    const scenario = await ctx.db.scenario.findFirstOrThrow({ where: { day: 1 } });
    scenarioId = scenario.id;
    ({ id: attemptId } = await attemptWith(ctx, user.id, [scenarioId]));
  });
  afterAll(async () => {
    await ctx.close();
  });

  const incident = (status?: 'open' | 'solved' | 'failed' | 'contained') =>
    ctx.db.ransomwareIncident.create({
      data: {
        attemptId,
        scenarioId,
        deadlineAt: new Date(ctx.clock.current.getTime() + 60_000),
        ...(status ? { status } : {}),
      },
    });

  it('stores a contained incident', async () => {
    const created = await incident('contained');
    expect(created.status).toBe('contained');
    expect(created.puzzleImage).toBeNull();
  });

  it('allows only one incident per attempt and email', async () => {
    await incident();
    const error = await incident().catch((e: unknown) => e);
    expect(isUniqueViolation(error)).toBe(true);
  });

  it('puts a fake puzzle provider on the test context', async () => {
    expect(ctx.puzzles.next).toEqual({ imageBase64: 'iVBORw0KGgo=', solution: 7 });
    expect(ctx.puzzles.calls).toBe(0);
    await expect(ctx.puzzles.getPuzzle()).resolves.toEqual({ imageBase64: 'iVBORw0KGgo=', solution: 7 });
    expect(ctx.puzzles.calls).toBe(1);
  });
});
