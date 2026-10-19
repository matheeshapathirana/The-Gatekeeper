import type { BreachChecker } from '../../src/integrations/hibpClient.js';

// Stands in for Have I Been Pwned: set `result` to a count, or null to simulate an outage.
export class FakeBreachChecker implements BreachChecker {
  result: number | null = 0;
  asked: string[] = [];

  async timesSeen(password: string): Promise<number | null> {
    this.asked.push(password);
    return this.result;
  }
}
