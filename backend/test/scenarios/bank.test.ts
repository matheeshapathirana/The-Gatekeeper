import { describe, expect, it } from 'vitest';
import { loadScenarios } from '../../src/scenarios/load.js';

// The checks from docs/08 §6, run over the real files in src/scenarios/.
const scenarios = loadScenarios();

// docs/08 §1: scenarios in the bank for each day. Day 5 arrives in a later phase.
const bankSize: Record<number, number> = { 1: 9, 2: 11, 3: 11, 4: 13, 5: 0 };

// docs/08 §2: the Rulebook. Genuine mail may only use these.
const officialDomains = ['ravenmoor.com', 'payflow.com', 'cloudbox.com'];
const isOfficial = (host: string) =>
  officialDomains.some((domain) => host === domain || host.endsWith(`.${domain}`));

describe('the scenario bank', () => {
  it.each(Object.entries(bankSize))('day %s has the planned number of scenarios', (day, size) => {
    expect(scenarios.filter((s) => s.day === Number(day))).toHaveLength(size);
  });

  it('has unique ids', () => {
    const ids = scenarios.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each([1, 2, 3, 4])('keeps day %s phishing share between 40% and 60%', (day) => {
    const ofDay = scenarios.filter((s) => s.day === day);
    const share = ofDay.filter((s) => s.answer.isPhishing).length / ofDay.length;
    expect(share).toBeGreaterThanOrEqual(0.4);
    expect(share).toBeLessThanOrEqual(0.6);
  });

  it('has a red flag in the main category on every phishing scenario', () => {
    for (const s of scenarios.filter((s) => s.answer.isPhishing)) {
      expect(
        s.answer.redFlags.map((f) => f.category),
        s.id,
      ).toContain(s.category);
    }
  });

  it('makes genuine mail look genuine: official sender, official links, nothing malicious', () => {
    for (const s of scenarios.filter((s) => !s.answer.isPhishing)) {
      expect(isOfficial(s.public.sender.address.split('@')[1]!), `${s.id} sender`).toBe(true);
      for (const link of s.public.links) {
        expect(isOfficial(new URL(link.href).hostname), `${s.id} link ${link.id}`).toBe(true);
        if (link.page) expect(link.page.secure, `${s.id} page`).toBe(true);
      }
    }
  });

  it('opens a page that matches the link it hangs off', () => {
    for (const s of scenarios) {
      for (const link of s.public.links.filter((l) => l.page)) {
        expect(new URL(link.page!.url).hostname, `${s.id} ${link.id}`).toBe(new URL(link.href).hostname);
      }
    }
  });

  it('charges 35 breach damage when a phishing page asks for a password', () => {
    const credentialPhish = scenarios.filter(
      (s) =>
        s.answer.isPhishing &&
        s.public.links.some((l) => l.page?.fields.includes('password')),
    );
    expect(credentialPhish.length).toBeGreaterThan(0);
    for (const s of credentialPhish) expect(s.answer.breachDamage, s.id).toBe(35);
  });

  it('only marks phishing scenarios that carry an attachment as malicious attachments', () => {
    for (const s of scenarios.filter((s) => s.answer.maliciousAttachment)) {
      expect(s.answer.isPhishing, `${s.id} is phishing`).toBe(true);
      expect(s.public.attachment, `${s.id} has an attachment`).not.toBeNull();
    }
  });

  it('has at least 2 malicious-attachment phishing scenarios in any day 4 draw of 10', () => {
    const day4 = scenarios.filter((s) => s.day === 4);
    const phishing = day4.filter((s) => s.answer.isPhishing);
    const malicious = day4.filter((s) => s.answer.maliciousAttachment);
    expect(malicious).toHaveLength(4);
    expect(phishing).toHaveLength(7);
    // A draw of 10 from 13 keeps 5 of the 7 phishing emails, so at most 2 malicious ones are dropped.
    const phishingInDraw = Math.ceil(10 * 0.5);
    expect(malicious.length - (phishing.length - phishingInDraw)).toBeGreaterThanOrEqual(2);
  });

  it('keeps the day 4 scenarios that later phases rely on', () => {
    const byId = new Map(scenarios.map((s) => [s.id, s]));
    const invoice = byId.get('d4-vc-invoice')!;
    expect(invoice.answer.isPhishing).toBe(true);
    expect(invoice.answer.maliciousAttachment).toBe(true);
    expect(invoice.public.attachment?.name).toBe('invoice.pdf.exe');
    expect(byId.get('d4-timetable-pdf')!.answer.isPhishing).toBe(false);
    expect(byId.get('d4-timetable-pdf')!.public.attachment?.preview).toBeTruthy();
    const payslip = byId.get('d4-hr-payslip')!;
    expect(payslip.answer.isPhishing).toBe(false);
    expect(payslip.public.attachment).toBeNull();
    expect(payslip.public.links).toHaveLength(0);
  });
});
