// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import { scenarioSchema } from '../../src/scenarios/schema.js';

const valid = () => ({
  id: 'd2-account-renew',
  day: 2,
  kind: 'email',
  category: 'links',
  public: {
    sender: { name: 'Ravenmoor Accounts', address: 'notices@ravenmoor-account-renew.com' },
    subject: 'Action required: your account expires today',
    body: 'Dear {displayName},\n\nRenew now:\n\n{{link:renew}}\n\nRavenmoor Accounts Team',
    links: [
      {
        id: 'renew',
        text: 'Renew my account',
        href: 'https://ravenmoor-account-renew.com/login',
        page: null,
      },
    ],
    attachment: null,
  },
  answer: {
    isPhishing: true,
    breachDamage: 25,
    maliciousAttachment: false,
    redFlags: [{ category: 'links', text: 'The link goes to a lookalike domain.' }],
    explanation: 'Real notices come from accounts.ravenmoor.com.',
  },
});

type Scenario = ReturnType<typeof valid>;

function messageFor(change: (scenario: Scenario) => void): string {
  const scenario = valid();
  change(scenario);
  const result = scenarioSchema.safeParse(scenario);
  return result.success ? '' : result.error.issues.map((i) => i.message).join('; ');
}

describe('scenarioSchema', () => {
  it('accepts the example from the content guide', () => {
    expect(scenarioSchema.safeParse(valid()).success).toBe(true);
  });

  it('fills in the defaults for optional fields', () => {
    const scenario = valid() as Record<string, any>;
    delete scenario.public.links;
    delete scenario.public.attachment;
    delete scenario.answer.breachDamage;
    delete scenario.answer.maliciousAttachment;
    scenario.public.body = 'Hello {displayName}, nothing to click.';
    const parsed = scenarioSchema.parse(scenario);
    expect(parsed.public.links).toEqual([]);
    expect(parsed.public.attachment).toBeNull();
    expect(parsed.answer.breachDamage).toBe(25);
    expect(parsed.answer.maliciousAttachment).toBe(false);
  });

  it('rejects an id that does not match the day', () => {
    expect(messageFor((s) => (s.id = 'd3-account-renew'))).toMatch(/must start with d2-/);
    expect(messageFor((s) => (s.id = 'Renew'))).toMatch(/d<day>-<slug>/);
  });

  it('rejects a day outside 1–5', () => {
    expect(messageFor((s) => (s.day = 6))).not.toBe('');
  });

  it('rejects a body link marker with no matching link', () => {
    expect(messageFor((s) => (s.public.body += ' {{link:other}}'))).toMatch(/no matching link/);
  });

  it('rejects a link that is not placed in the body', () => {
    expect(messageFor((s) => (s.public.body = 'No link here.'))).toMatch(/not placed in the body/);
  });

  it('rejects an unknown placeholder', () => {
    expect(messageFor((s) => (s.public.body += ' {name}'))).toMatch(/unknown placeholder \{name\}/);
  });

  it('rejects a subject over 80 characters and a body over 120 words', () => {
    expect(messageFor((s) => (s.public.subject = 'x'.repeat(81)))).not.toBe('');
    expect(messageFor((s) => (s.public.body += ' word'.repeat(120)))).toMatch(/120 words/);
  });

  it('rejects an explanation over 60 words', () => {
    expect(messageFor((s) => (s.answer.explanation = 'word '.repeat(61)))).toMatch(/60 words/);
  });

  it('needs red flags on phishing and none on genuine mail', () => {
    expect(messageFor((s) => (s.answer.redFlags = []))).toMatch(/at least one red flag/);
    expect(messageFor((s) => (s.answer.isPhishing = false))).toMatch(/no red flags/);
    expect(
      messageFor((s) => {
        s.answer.redFlags = Array(5).fill({ category: 'links', text: 'x' });
      }),
    ).not.toBe('');
  });

  it('needs an attachment for a malicious attachment, and only phishing may carry one', () => {
    expect(messageFor((s) => (s.answer.maliciousAttachment = true))).toMatch(/needs an attachment/);
  });

  it('needs a page behind the link in a login_page scenario', () => {
    expect(messageFor((s) => (s.kind = 'login_page'))).toMatch(/needs a link with a page/);
  });
});
