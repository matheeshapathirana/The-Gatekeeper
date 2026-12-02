# The Gatekeeper

A web-based desk-simulator game that teaches students and teachers to recognise phishing emails and fake login pages.

**Play it:** <https://gatekeeper.matheeshapathirana.dev>

![The office dashboard](screenshots/04-dashboard.png)

You are the new cyber-safety officer at the fictional company **Ravenmoor**. Emails arrive in real time. Inspect each one, then mark it safe or report it. Every decision is explained.

Built for CIS046-3 Software for Enterprise, Assignment 1.

## How it plays

| Day | Theme | What's new |
| --- | --- | --- |
| 1 | Obvious scams | Free-mail senders, prizes and money scams |
| 2 | Lookalike links | Domains that are one letter off |
| 3 | Fake login pages | Sign in or report the page |
| 4 | Attachments | Malicious files lock the desk with ransomware |
| 5 | Everything mixed | All of the above, faster |

Pass a day to unlock the next. Wrong calls cost points or fill the **Breach** meter; at 100% the day fails. Keys: **J / K** move, **S** safe, **R** report, **Esc** close.

There are six achievements to earn, and they can be shared as image cards along with your leaderboard rank.

## Screenshots

| Sign in | Register | One-time code |
| --- | --- | --- |
| ![Sign in](screenshots/01-login.png) | ![Register](screenshots/02-register.png) | ![One-time code](screenshots/03-keycode.png) |

### Inbox

![Inbox with an open phishing email](screenshots/05-inbox.png)

### Feedback

![Feedback card](screenshots/06-feedback.png)

### Fake login page

![Fake login page in the in-game browser](screenshots/07-fake-login.png)

### Ransomware

![Ransomware lock screen with a Banana API puzzle](screenshots/08-ransomware.png)

### End-of-day report

![End-of-day report](screenshots/09-day-report.png)

## Tech stack

TypeScript, React 19, Vite, Tailwind CSS, Node.js 24, Express 5, PostgreSQL, Prisma, Vitest, GitHub Actions, Vercel.

## Getting started

You need Node.js 24 or later and a PostgreSQL database.

Create `backend/.env`:

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `DIRECT_URL` | no | Used by Prisma migrations; falls back to `DATABASE_URL` |
| `JWT_SECRET` | yes | Random string, 32 characters or more |
| `EMAIL_TRANSPORT` | no | `console` (default, prints sign-in codes in the terminal) or `resend` |
| `RESEND_API_KEY` | with `resend` | Resend API key |
| `EMAIL_FROM` | no | Sender address for the codes |
| `COOKIE_SECURE` | no | `true` in production, default `false` |
| `PORT` | no | Backend port, default `3000` |
| `ARRIVAL_SECONDS` | no | Dev only: email arrival interval |

Then run:

```bash
npm install
npm run db:deploy -w backend   # create tables
npm run db:seed -w backend     # load scenario emails
npm run dev                    # backend :3000, frontend :5173
```

Open <http://localhost:5173>.

Other commands: `npm test`, `npm run typecheck`, `npm run build`.

## Credits

Ransomware puzzles come from the [Banana API](https://marcconrad.com/uob/banana/doc.php) by Marc Conrad, used for non-commercial educational purposes.
