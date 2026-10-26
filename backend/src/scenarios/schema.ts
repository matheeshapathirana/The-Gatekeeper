import { z } from 'zod';

// The scenario format from docs/08-content-guide.md §3. Only the backend reads scenario files.

export const categories = ['sender', 'links', 'login_page', 'attachments', 'pressure'] as const;
export const pageFields = ['email', 'password', 'card_number', 'date_of_birth', 'phone'] as const;

const placeholders = new Set(['displayName', 'date', 'time']);

const wordCount = (text: string) => text.trim().split(/\s+/).length;

const category = z.enum(categories);

const page = z.object({
  url: z.url(),
  secure: z.boolean(), // false shows "Not secure" instead of the padlock
  brand: z.string().min(1),
  title: z.string().min(1),
  fields: z.array(z.enum(pageFields)).min(1),
});

const link = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  text: z.string().min(1),
  href: z.url(),
  page: page.nullable(),
});

const attachment = z.object({
  name: z.string().min(1),
  sizeKb: z.number().int().positive(),
  preview: z.string().min(1), // the harmless text shown when the file is safe
});

const publicPart = z.object({
  sender: z.object({ name: z.string().min(1), address: z.email() }),
  subject: z.string().min(1).max(80),
  body: z
    .string()
    .min(1)
    .refine((body) => wordCount(body) <= 120, 'at most 120 words'),
  links: z.array(link).default([]),
  attachment: attachment.nullable().default(null),
});

const answerPart = z.object({
  isPhishing: z.boolean(),
  breachDamage: z.number().int().min(1).max(100).default(25),
  maliciousAttachment: z.boolean().default(false),
  redFlags: z.array(z.object({ category, text: z.string().min(1) })).max(4),
  explanation: z
    .string()
    .min(1)
    .refine((text) => wordCount(text) <= 60, 'at most 60 words'),
});

export const scenarioSchema = z
  .object({
    id: z.string().regex(/^d[1-5]-[a-z0-9-]+$/, 'd<day>-<slug>'),
    day: z.number().int().min(1).max(5),
    kind: z.enum(['email', 'login_page']),
    category,
    public: publicPart,
    answer: answerPart,
  })
  .superRefine((scenario, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });
    const { public: pub, answer } = scenario;

    if (!scenario.id.startsWith(`d${scenario.day}-`)) {
      issue(['id'], `id must start with d${scenario.day}-`);
    }

    // Every {{link:id}} marks a real link, and every link appears in the body.
    const linkIds = pub.links.map((l) => l.id);
    if (new Set(linkIds).size !== linkIds.length) issue(['public', 'links'], 'duplicate link id');
    const used = [...pub.body.matchAll(/\{\{link:([a-z0-9-]+)\}\}/g)].map((m) => m[1]!);
    for (const id of used) {
      if (!linkIds.includes(id)) issue(['public', 'body'], `{{link:${id}}} has no matching link`);
    }
    for (const id of linkIds) {
      if (!used.includes(id)) issue(['public', 'links'], `link "${id}" is not placed in the body`);
    }

    // Single-brace placeholders are filled in by the server; anything else would show up as typed.
    const singles = pub.body.replace(/\{\{link:[a-z0-9-]+\}\}/g, '');
    for (const m of [...singles.matchAll(/\{(\w*)\}/g), ...pub.subject.matchAll(/\{(\w*)\}/g)]) {
      if (!placeholders.has(m[1]!)) issue(['public', 'body'], `unknown placeholder {${m[1]}}`);
    }

    if (scenario.kind === 'login_page' && !pub.links.some((l) => l.page)) {
      issue(['public', 'links'], 'a login_page scenario needs a link with a page');
    }

    if (answer.maliciousAttachment && !pub.attachment) {
      issue(['answer', 'maliciousAttachment'], 'a malicious attachment needs an attachment');
    }
    if (answer.maliciousAttachment && !answer.isPhishing) {
      issue(['answer', 'maliciousAttachment'], 'a genuine email cannot carry malware');
    }

    if (answer.isPhishing && answer.redFlags.length === 0) {
      issue(['answer', 'redFlags'], 'a phishing scenario needs at least one red flag');
    }
    if (!answer.isPhishing && answer.redFlags.length > 0) {
      issue(['answer', 'redFlags'], 'a genuine scenario has no red flags');
    }
  });

export type Scenario = z.infer<typeof scenarioSchema>;
