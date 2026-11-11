import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { answerOf, answerPuzzle, attemptWith, openAttachment, requestPuzzle, seedBank } from '../helpers/game.js';
import { loginAs } from '../helpers/users.js';

describe('ransomware puzzle and answer', () => {
  let ctx: TestContext;
  let cookie: string;
  let userId: number;

  const malicious = answerOf('d4-vc-invoice');

  beforeEach(async () => {
    ctx = await createTestContext();
    await seedBank(ctx);
    ({ cookie, user: { id: userId } } = await loginAs(ctx));
  });
  afterAll(async () => {
    await ctx.close();
  });

  // An open incident, created the way a player creates one: by opening the malicious file.
  async function openIncident() {
    const attempt = await attemptWith(ctx, userId, [malicious.id], 4);
    const opened = await openAttachment(ctx, cookie, attempt.id, malicious.id);
    if (opened.status !== 200) throw new Error(`open failed: ${opened.status} ${JSON.stringify(opened.body)}`);
    return { attempt, incidentId: opened.body.incidentId as string };
  }

  const incidentRow = (id: string) => ctx.db.ransomwareIncident.findUniqueOrThrow({ where: { id } });
  const attemptRow = (id: string) => ctx.db.dayAttempt.findUniqueOrThrow({ where: { id } });

  it('puzzle returns the image as a data URL with 3 tries and 60 seconds', async () => {
    const { incidentId } = await openIncident();

    const res = await requestPuzzle(ctx, cookie, incidentId);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'open', image: 'data:image/png;base64,iVBORw0KGgo=', triesLeft: 3, secondsLeft: 60 });
    expect(res.body.image.startsWith('data:image/png;base64,')).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('solution');
    expect(await incidentRow(incidentId)).toMatchObject({ solution: 7, puzzleImage: 'iVBORw0KGgo=' });
  });

  it('puzzle is idempotent: a second call returns the same image and does not call Banana again', async () => {
    const { incidentId } = await openIncident();

    const first = await requestPuzzle(ctx, cookie, incidentId);
    ctx.puzzles.next = { imageBase64: 'QUFBQQ==', solution: 3 };
    ctx.clock.advance(10_000);
    const second = await requestPuzzle(ctx, cookie, incidentId);

    expect(second.status).toBe(200);
    expect(second.body.image).toBe(first.body.image);
    expect(second.body.secondsLeft).toBe(50);
    expect(ctx.puzzles.calls).toBe(1);
  });

  it('two concurrent puzzle calls store one puzzle', async () => {
    const { incidentId } = await openIncident();
    // Each call gets a different puzzle. The first waits until the second has reached Banana too, and the
    // second answers later still, so it tries to store its puzzle after the first one is already stored.
    let release!: () => void;
    const bothAsked = new Promise<void>((resolve) => (release = resolve));
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    ctx.puzzles.getPuzzle = async () => {
      const call = ++ctx.puzzles.calls;
      if (call === 2) release();
      await Promise.race([bothAsked, sleep(1000)]);
      if (call === 2) await sleep(300);
      return { imageBase64: call === 1 ? 'QUFBQQ==' : 'QkJCQg==', solution: call };
    };

    const [a, b] = await Promise.all([requestPuzzle(ctx, cookie, incidentId), requestPuzzle(ctx, cookie, incidentId)]);

    expect(ctx.puzzles.calls).toBe(2);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    const stored = await incidentRow(incidentId);
    expect(stored).toMatchObject({ puzzleImage: 'QUFBQQ==', solution: 1 });
    expect(a.body.image).toBe('data:image/png;base64,QUFBQQ==');
    expect(b.body.image).toBe(a.body.image);
  });

  it('a correct answer solves the incident and adds 10 Breach', async () => {
    const { attempt, incidentId } = await openIncident();
    await requestPuzzle(ctx, cookie, incidentId);

    const res = await answerPuzzle(ctx, cookie, incidentId, 7);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ correct: true, triesLeft: 3, status: 'solved', breach: 10, dayFailed: false });
    expect(JSON.stringify(res.body)).not.toContain('solution');
    expect(await incidentRow(incidentId)).toMatchObject({ status: 'solved' });
    expect(await attemptRow(attempt.id)).toMatchObject({ breach: 10, status: 'playing' });
  });

  it('the answer 0 is accepted', async () => {
    const { incidentId } = await openIncident();
    ctx.puzzles.next = { imageBase64: 'iVBORw0KGgo=', solution: 0 };

    const puzzle = await requestPuzzle(ctx, cookie, incidentId);
    expect(puzzle.body.status).toBe('open');
    expect((await incidentRow(incidentId)).solution).toBe(0);
    // A second puzzle call must see the stored 0 as a puzzle, not fetch a new one.
    await requestPuzzle(ctx, cookie, incidentId);
    expect(ctx.puzzles.calls).toBe(1);

    const res = await answerPuzzle(ctx, cookie, incidentId, 0);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ correct: true, status: 'solved' });
  });

  it('a wrong answer uses a try, clears the puzzle, and the next puzzle call fetches a fresh one', async () => {
    const { attempt, incidentId } = await openIncident();
    await requestPuzzle(ctx, cookie, incidentId);

    const res = await answerPuzzle(ctx, cookie, incidentId, 3);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ correct: false, triesLeft: 2, status: 'open', breach: 0, dayFailed: false });
    expect(await incidentRow(incidentId)).toMatchObject({ triesUsed: 1, solution: null, puzzleImage: null, status: 'open' });
    expect(await attemptRow(attempt.id)).toMatchObject({ breach: 0, status: 'playing' });

    ctx.puzzles.next = { imageBase64: 'QUFBQQ==', solution: 4 };
    const fresh = await requestPuzzle(ctx, cookie, incidentId);

    expect(ctx.puzzles.calls).toBe(2);
    expect(fresh.body).toMatchObject({ status: 'open', image: 'data:image/png;base64,QUFBQQ==', triesLeft: 2 });
    expect((await incidentRow(incidentId)).solution).toBe(4);
  });

  it('the third wrong answer fails the incident and the day', async () => {
    const { attempt, incidentId } = await openIncident();

    for (const expected of [2, 1]) {
      await requestPuzzle(ctx, cookie, incidentId);
      const res = await answerPuzzle(ctx, cookie, incidentId, 1);
      expect(res.body).toMatchObject({ correct: false, triesLeft: expected, status: 'open', dayFailed: false });
    }
    await requestPuzzle(ctx, cookie, incidentId);
    const last = await answerPuzzle(ctx, cookie, incidentId, 1);

    expect(last.status).toBe(200);
    expect(last.body).toEqual({ correct: false, triesLeft: 0, status: 'failed', breach: 0, dayFailed: true });
    expect(await incidentRow(incidentId)).toMatchObject({ status: 'failed', triesUsed: 3 });
    const failed = await attemptRow(attempt.id);
    expect(failed).toMatchObject({ status: 'failed', failReason: 'ransomware' });
    expect(failed.endedAt).toEqual(ctx.clock.current);
  });

  it('answer without a puzzle is 409 NO_PUZZLE', async () => {
    const { incidentId } = await openIncident();

    const res = await answerPuzzle(ctx, cookie, incidentId, 7);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NO_PUZZLE');
    expect(await incidentRow(incidentId)).toMatchObject({ triesUsed: 0, status: 'open' });
  });

  it('a closed incident is 409 INCIDENT_CLOSED', async () => {
    const { incidentId } = await openIncident();
    await requestPuzzle(ctx, cookie, incidentId);
    await ctx.db.ransomwareIncident.update({ where: { id: incidentId }, data: { status: 'solved' } });

    const res = await answerPuzzle(ctx, cookie, incidentId, 7);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INCIDENT_CLOSED');
  });

  it('a closed incident answers the puzzle call with its status', async () => {
    const { incidentId } = await openIncident();
    await ctx.db.ransomwareIncident.update({ where: { id: incidentId }, data: { status: 'solved' } });

    const res = await requestPuzzle(ctx, cookie, incidentId);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'solved' });
    expect(ctx.puzzles.calls).toBe(0);
  });

  it.each([10, -1, 1.5, '7'])('an answer of %j is 400 VALIDATION', async (answer) => {
    const { incidentId } = await openIncident();
    await requestPuzzle(ctx, cookie, incidentId);

    const res = await answerPuzzle(ctx, cookie, incidentId, answer);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
    expect(await incidentRow(incidentId)).toMatchObject({ triesUsed: 0, solution: 7 });
  });

  it('a double submit of the correct answer counts once', async () => {
    const { attempt, incidentId } = await openIncident();
    await requestPuzzle(ctx, cookie, incidentId);

    const results = await Promise.all([answerPuzzle(ctx, cookie, incidentId, 7), answerPuzzle(ctx, cookie, incidentId, 7)]);

    const correct = results.filter((r) => r.status === 200 && r.body.correct === true);
    expect(correct).toHaveLength(1);
    const other = results.find((r) => r !== correct[0])!;
    expect(other.status).toBe(409);
    expect(['NO_PUZZLE', 'INCIDENT_CLOSED']).toContain(other.body.error.code);
    expect(await attemptRow(attempt.id)).toMatchObject({ breach: 10, status: 'playing' });
  });

  it('a double submit of a wrong answer uses one try', async () => {
    const { incidentId } = await openIncident();
    await requestPuzzle(ctx, cookie, incidentId);

    const results = await Promise.all([answerPuzzle(ctx, cookie, incidentId, 1), answerPuzzle(ctx, cookie, incidentId, 1)]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await incidentRow(incidentId)).toMatchObject({ triesUsed: 1 });
  });

  it('after 60 seconds the next puzzle call fails the day', async () => {
    const { attempt, incidentId } = await openIncident();
    await requestPuzzle(ctx, cookie, incidentId);
    ctx.clock.advance(60_000);

    const res = await requestPuzzle(ctx, cookie, incidentId);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'failed' });
    expect(await incidentRow(incidentId)).toMatchObject({ status: 'failed' });
    const failed = await attemptRow(attempt.id);
    expect(failed).toMatchObject({ status: 'failed', failReason: 'ransomware' });
    expect(failed.endedAt).toEqual(ctx.clock.current);
  });

  it('after 60 seconds the next answer is 409 INCIDENT_CLOSED and fails the day', async () => {
    const { attempt, incidentId } = await openIncident();
    await requestPuzzle(ctx, cookie, incidentId);
    ctx.clock.advance(60_000);

    const res = await answerPuzzle(ctx, cookie, incidentId, 7);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INCIDENT_CLOSED');
    expect(await incidentRow(incidentId)).toMatchObject({ status: 'failed' });
    expect(await attemptRow(attempt.id)).toMatchObject({ status: 'failed', failReason: 'ransomware', breach: 0 });
  });

  it('one second before the deadline the puzzle is still open with 1 second left', async () => {
    const { incidentId } = await openIncident();
    ctx.clock.advance(59_500);

    const res = await requestPuzzle(ctx, cookie, incidentId);

    expect(res.body).toMatchObject({ status: 'open', secondsLeft: 1 });
  });

  it('Banana unavailable contains the incident', async () => {
    const { attempt, incidentId } = await openIncident();
    ctx.puzzles.next = null;

    const res = await requestPuzzle(ctx, cookie, incidentId);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'contained' });
    expect(await incidentRow(incidentId)).toMatchObject({ status: 'contained', solution: null });
    expect(await attemptRow(attempt.id)).toMatchObject({ status: 'playing', breach: 0 });
  });

  it('solving at Breach 95 fails the day with breach', async () => {
    const { attempt, incidentId } = await openIncident();
    await ctx.db.dayAttempt.update({ where: { id: attempt.id }, data: { breach: 95 } });
    await requestPuzzle(ctx, cookie, incidentId);

    const res = await answerPuzzle(ctx, cookie, incidentId, 7);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ correct: true, triesLeft: 3, status: 'solved', breach: 100, dayFailed: true });
    const failed = await attemptRow(attempt.id);
    expect(failed).toMatchObject({ status: 'failed', failReason: 'breach', breach: 100 });
    expect(failed.endedAt).toEqual(ctx.clock.current);
  });

  it('another player gets 403 NOT_YOUR_INCIDENT on both routes', async () => {
    const { incidentId } = await openIncident();
    const { cookie: bob } = await loginAs(ctx, 'bob@example.com');

    const puzzle = await requestPuzzle(ctx, bob, incidentId);
    const answer = await answerPuzzle(ctx, bob, incidentId, 7);

    expect(puzzle.status).toBe(403);
    expect(puzzle.body.error.code).toBe('NOT_YOUR_INCIDENT');
    expect(answer.status).toBe(403);
    expect(answer.body.error.code).toBe('NOT_YOUR_INCIDENT');
    expect(ctx.puzzles.calls).toBe(0);
  });

  it('an unknown incident id is 404 INCIDENT_NOT_FOUND on both routes', async () => {
    const id = randomUUID();

    const puzzle = await requestPuzzle(ctx, cookie, id);
    const answer = await answerPuzzle(ctx, cookie, id, 7);

    expect(puzzle.status).toBe(404);
    expect(puzzle.body.error.code).toBe('INCIDENT_NOT_FOUND');
    expect(answer.status).toBe(404);
    expect(answer.body.error.code).toBe('INCIDENT_NOT_FOUND');
  });

  it('both routes need a session', async () => {
    const { incidentId } = await openIncident();

    const puzzle = await requestPuzzle(ctx, '', incidentId);
    const answer = await answerPuzzle(ctx, '', incidentId, 7);

    expect(puzzle.status).toBe(401);
    expect(answer.status).toBe(401);
  });

  it('a stored solution without an image is replaced by a whole new puzzle, with one Banana call', async () => {
    const attempt = await attemptWith(ctx, userId, [malicious.id], 4);
    const { id: incidentId } = await ctx.db.ransomwareIncident.create({
      data: { attemptId: attempt.id, scenarioId: malicious.id, solution: 7, deadlineAt: new Date(ctx.clock.current.getTime() + 60_000) },
    });
    ctx.puzzles.next = { imageBase64: 'QUFBQQ==', solution: 3 };
    // A /puzzle that never stores what Banana returns would ask forever; stop it after a few calls.
    const getPuzzle = ctx.puzzles.getPuzzle.bind(ctx.puzzles);
    ctx.puzzles.getPuzzle = async () => {
      if (ctx.puzzles.calls >= 3) throw new Error('asked Banana too often');
      return getPuzzle();
    };

    const res = await requestPuzzle(ctx, cookie, incidentId);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'open', image: 'data:image/png;base64,QUFBQQ==' });
    expect(ctx.puzzles.calls).toBe(1);
    expect(await incidentRow(incidentId)).toMatchObject({ solution: 3, puzzleImage: 'QUFBQQ==' });
  });
});
