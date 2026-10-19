import type { EmailSender } from '../../src/integrations/emailSender.js';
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

// Lets a test "read the email": every code that would have been sent is kept.
export class RecordingEmailSender implements EmailSender {
  sent: { to: string; code: string }[] = [];
  // When true, the next send fails once (like a provider outage), then sending works again.
  failNext = false;

  async sendOtp(to: string, code: string): Promise<void> {
    if (this.failNext) {
      this.failNext = false;
      throw new Error('provider unavailable');
    }
    this.sent.push({ to, code });
  }

  last(): { to: string; code: string } {
    const message = this.sent.at(-1);
    if (!message) throw new Error('no email was sent');
    return message;
  }
}
