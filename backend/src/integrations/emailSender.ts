import { Resend } from 'resend';
import { OTP_TTL_MS } from '../auth/otp.js';

export interface EmailSender {
  sendOtp(to: string, code: string): Promise<void>;
}

export function createConsoleEmailSender(log: (line: string) => void = console.log): EmailSender {
  return {
    async sendOtp(to, code) {
      log(`[email:console] sign-in code for ${to}: ${code}`);
    },
  };
}

export interface ResendClient {
  emails: { send(args: object): Promise<{ error?: { message: string } | null }> };
}

const MINUTES = OTP_TTL_MS / 60_000;

function otpText(code: string): string {
  return [
    `Your Gatekeeper sign-in code is ${code}.`,
    `It expires in ${MINUTES} minutes and only works on The Gatekeeper.`,
    'We will never ask for this code by email, phone or chat.',
  ].join('\n\n');
}

function otpHtml(code: string): string {
  return [
    '<p>Your Gatekeeper sign-in code is:</p>',
    `<p style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p>`,
    `<p>It expires in ${MINUTES} minutes and only works on The Gatekeeper.</p>`,
    '<p>We will never ask for this code by email, phone or chat.</p>',
  ].join('');
}

export function createResendEmailSender(options: {
  apiKey: string;
  from: string;
  client?: ResendClient;
}): EmailSender {
  const client = options.client ?? new Resend(options.apiKey);

  return {
    async sendOtp(to, code) {
      const { error } = await client.emails.send({
        from: options.from,
        to,
        subject: 'Your Gatekeeper sign-in code',
        text: otpText(code),
        html: otpHtml(code),
      });
      if (error) throw new Error(`Resend rejected the message: ${error.message}`);
    },
  };
}
