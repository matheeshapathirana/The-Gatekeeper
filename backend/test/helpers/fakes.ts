import type { Puzzle, PuzzleProvider } from '../../src/integrations/bananaClient.js';
import type { EmailSender } from '../../src/integrations/emailSender.js';

export class RecordingEmailSender implements EmailSender {
  sent: { to: string; code: string }[] = [];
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

export class FakePuzzleProvider implements PuzzleProvider {
  next: Puzzle | null = { imageBase64: 'iVBORw0KGgo=', solution: 7 };
  calls = 0;

  async getPuzzle(): Promise<Puzzle | null> {
    this.calls++;
    return this.next;
  }
}
