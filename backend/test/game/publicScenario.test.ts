// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import { pickScenarios, toPublicScenario } from '../../src/game/publicScenario.js';

const content = {
  sender: { name: 'Finance', address: 'finance@ravenmoor.com' },
  subject: 'Invoice for {displayName}',
  body: 'Hi {displayName}, paid on {date} at {time}. {{link:pay}}',
  links: [{ id: 'pay', text: 'Pay', href: 'https://payflow.com/pay', page: null }],
  attachment: { name: 'invoice.pdf', sizeKb: 120, preview: 'Invoice #4411' },
};

describe('toPublicScenario', () => {
  const now = new Date('2026-10-27T09:30:00.000Z');
  const scenario = toPublicScenario({ id: 'd4-invoice', kind: 'email', content }, { displayName: 'Ann Lee', now });

  it('fills the placeholders: name, in-game date, and a time a few minutes earlier', () => {
    expect(scenario.subject).toBe('Invoice for Ann Lee');
    expect(scenario.body).toBe('Hi Ann Lee, paid on 27 October 2026 at 09:26. {{link:pay}}');
  });

  it('keeps the attachment name and size but not its preview', () => {
    expect(scenario.attachment).toEqual({ name: 'invoice.pdf', sizeKb: 120 });
  });

  it('keeps links, including any login page, for the status bar and Browser app', () => {
    expect(scenario.links).toEqual(content.links);
  });

  it('does not let a display name smuggle in another placeholder', () => {
    const sneaky = toPublicScenario({ id: 'x', kind: 'email', content }, { displayName: '{date}', now });
    expect(sneaky.subject).toBe('Invoice for {date}');
  });
});

describe('pickScenarios', () => {
  const pool = [
    ...Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, isPhishing: true })),
    ...Array.from({ length: 4 }, (_, i) => ({ id: `g${i}`, isPhishing: false })),
  ];

  it('picks the requested number of distinct scenarios, half phishing', () => {
    for (let run = 0; run < 20; run++) {
      const picked = pickScenarios(pool, 6);
      expect(new Set(picked.map((s) => s.id)).size).toBe(6);
      expect(picked.filter((s) => s.isPhishing)).toHaveLength(3);
    }
  });

  it('tops up from the other kind when one kind runs short', () => {
    const picked = pickScenarios(pool, 9);
    expect(picked.filter((s) => s.isPhishing)).toHaveLength(5);
    expect(picked).toHaveLength(9);
  });

  it('shuffles the order', () => {
    const orders = new Set(Array.from({ length: 20 }, () => pickScenarios(pool, 6).map((s) => s.id).join()));
    expect(orders.size).toBeGreaterThan(1);
  });
});
