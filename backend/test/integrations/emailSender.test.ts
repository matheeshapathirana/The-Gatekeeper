// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it, vi } from 'vitest';
import {
  createConsoleEmailSender,
  createResendEmailSender,
} from '../../src/integrations/emailSender.js';

describe('console email sender', () => {
  it('prints the recipient and the code', async () => {
    const lines: string[] = [];
    await createConsoleEmailSender((line) => lines.push(line)).sendOtp('ann@example.com', '482913');

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('ann@example.com');
    expect(lines[0]).toContain('482913');
  });
});

describe('Resend email sender', () => {
  const options = { apiKey: 're_test', from: 'The Gatekeeper <security@mail.example.com>' };

  it('sends a link-free message that contains the code and the warning', async () => {
    const send = vi.fn(async () => ({ error: null }));
    await createResendEmailSender({ ...options, client: { emails: { send } } }).sendOtp(
      'ann@example.com',
      '482913',
    );

    expect(send).toHaveBeenCalledTimes(1);
    const args = (send.mock.calls[0] as unknown as [Record<string, string>])[0];
    expect(args.to).toBe('ann@example.com');
    expect(args.from).toBe(options.from);
    expect(args.subject).toBe('Your Gatekeeper sign-in code');
    for (const body of [args.text, args.html]) {
      expect(body).toContain('482913');
      expect(body).toContain('We will never ask for this code');
      expect(body).not.toContain('http');
    }
  });

  it('rejects when Resend reports an error', async () => {
    const send = vi.fn(async () => ({ error: { message: 'domain not verified' } }));
    const sender = createResendEmailSender({ ...options, client: { emails: { send } } });

    await expect(sender.sendOtp('ann@example.com', '482913')).rejects.toThrow(/domain not verified/);
  });
});
