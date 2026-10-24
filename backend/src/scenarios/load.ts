import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { scenarioSchema, type Scenario } from './schema.js';

const directory = fileURLToPath(new URL('.', import.meta.url));

// Reads day1.json … day5.json and refuses anything invalid, naming the file and the scenario.
export function loadScenarios(dir = directory): Scenario[] {
  const scenarios: Scenario[] = [];
  const seen = new Set<string>();

  for (let day = 1; day <= 5; day++) {
    const file = `day${day}.json`;
    const raw: unknown = JSON.parse(readFileSync(`${dir}/${file}`, 'utf8'));
    const parsed = z.array(scenarioSchema).safeParse(raw);
    if (!parsed.success) {
      const first = parsed.error.issues[0]!;
      const where = typeof first.path[0] === 'number' ? (raw as { id?: string }[])[first.path[0]]?.id : undefined;
      throw new Error(`${file}${where ? ` (${where})` : ''}: ${first.path.slice(1).join('.')} ${first.message}`);
    }
    for (const scenario of parsed.data) {
      if (scenario.day !== day) throw new Error(`${file}: ${scenario.id} has day ${scenario.day}`);
      if (seen.has(scenario.id)) throw new Error(`${file}: duplicate id ${scenario.id}`);
      seen.add(scenario.id);
      scenarios.push(scenario);
    }
  }
  return scenarios;
}
