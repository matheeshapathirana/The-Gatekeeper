import request from 'supertest';
import { loadScenarios } from '../../src/scenarios/load.js';
import { seedScenarios } from '../../src/scenarios/seed.js';
import type { TestContext } from './app.js';

const bank = loadScenarios();

export const seedBank = (ctx: TestContext) => seedScenarios(ctx.db, bank);

// Marks `day` as passed so the next day unlocks, without playing it through the API.
export function passDay(ctx: TestContext, userId: number, day: number, score = 500) {
  return ctx.db.dayAttempt.create({ data: { userId, day, status: 'passed', score } });
}

// An attempt holding exactly these scenarios, already served, for tests that need a known email.
export async function attemptWith(ctx: TestContext, userId: number, scenarioIds: string[], day = 1) {
  const attempt = await ctx.db.dayAttempt.create({ data: { userId, day } });
  await ctx.db.attemptScenario.createMany({
    data: scenarioIds.map((scenarioId, position) => ({
      attemptId: attempt.id,
      scenarioId,
      position,
      servedAt: ctx.clock.current,
    })),
  });
  return attempt;
}

export function startDay(ctx: TestContext, cookie: string, day = 1) {
  return request(ctx.app).post('/api/game/attempts').set('Cookie', cookie).send({ day });
}

export function nextEmail(ctx: TestContext, cookie: string, attemptId: string) {
  return request(ctx.app).get(`/api/game/attempts/${attemptId}/next`).set('Cookie', cookie);
}

export function giveVerdict(ctx: TestContext, cookie: string, attemptId: string, body: object) {
  return request(ctx.app).post(`/api/game/attempts/${attemptId}/verdicts`).set('Cookie', cookie).send(body);
}

export function openAttachment(ctx: TestContext, cookie: string, attemptId: string, scenarioId: string) {
  return request(ctx.app).post(`/api/game/attempts/${attemptId}/attachments/${scenarioId}/open`).set('Cookie', cookie);
}

export function requestPuzzle(ctx: TestContext, cookie: string, incidentId: string) {
  return request(ctx.app).post(`/api/game/ransomware/${incidentId}/puzzle`).set('Cookie', cookie);
}

// `answer` is unknown so tests can send values the schema must reject.
export function answerPuzzle(ctx: TestContext, cookie: string, incidentId: string, answer: unknown) {
  return request(ctx.app).post(`/api/game/ransomware/${incidentId}/answer`).set('Cookie', cookie).send({ answer });
}

export function finishAttempt(ctx: TestContext, cookie: string, attemptId: string, body: object) {
  return request(ctx.app).post(`/api/game/attempts/${attemptId}/finish`).set('Cookie', cookie).send(body);
}

// The answer for a scenario, read from the bank the way the server would.
export const answerOf = (scenarioId: string) => {
  const scenario = bank.find((s) => s.id === scenarioId);
  if (!scenario) throw new Error(`no scenario ${scenarioId}`);
  return scenario;
};

export const firstScenario = (filter: (s: (typeof bank)[number]) => boolean) => {
  const scenario = bank.find(filter);
  if (!scenario) throw new Error('no scenario matches');
  return scenario;
};
