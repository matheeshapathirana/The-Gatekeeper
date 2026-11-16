import type { Puzzle, PuzzleProvider } from '../../src/integrations/bananaClient.js';
import type { EmailSender } from '../../src/integrations/emailSender.js';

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

// Stands in for the Banana API: hands out `next`, or null to act like an outage.
export class FakePuzzleProvider implements PuzzleProvider {
  next: Puzzle | null = { imageBase64: 'iVBORw0KGgo=', solution: 7 };
  calls = 0;

  async getPuzzle(): Promise<Puzzle | null> {
    this.calls++;
    return this.next;
  }
}
