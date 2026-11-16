# The Gatekeeper

A single-player, web-based 2D desk-simulator game that teaches students and teachers to recognise phishing emails and fake login pages.

**Play it:** <https://gatekeeper.matheeshapathirana.dev>

![The office dashboard: the week's shifts, the leaderboard and the performance review](docs/screenshots/04-dashboard.png)

The player is the new cyber-safety officer at the fictional company **Ravenmoor**. Genuine and suspicious emails arrive on a simulated desktop in real time. The player inspects each one (sender, links, attachments, login pages) and decides whether to let it through or report it. Every decision is explained, so the player learns the warning signs as they play.

The game is the vehicle for **CIS046-3 Software for Enterprise, Assignment 1**. It is designed first to demonstrate four themes in real, explainable code:

| Theme | Where it lives |
| --- | --- |
| Version control | Git + GitHub flow, pull requests, CI, protected `main`, tagged releases |
| Event-driven programming | Browser events, a typed game event bus, server domain events + Server-Sent Events |
| Interoperability | Own REST API + Banana API + Have I Been Pwned + Resend |
| Virtual identity | Breach-checked passwords, bcrypt, emailed one-time codes, JWT in an httpOnly cookie |

## How it plays

The week has five shifts, each with its own theme. Days unlock in order: pass one to open the next.

| Day | Theme | What's new |
| --- | --- | --- |
| 1 | Obvious scams | Free-mail senders, prizes, inheritance and money scams |
| 2 | Lookalike links | Domains that are one letter off, or a brand on someone else's domain |
| 3 | Fake login pages | Links open an in-game browser; sign in or report the page |
| 4 | Attachments | Opening a malicious file locks the desk with ransomware |
| 5 | Everything mixed | All of the above, at a faster pace |

A right call scores points (faster is worth more). A wrong call costs points or fills the **Breach** meter; at 100% Ravenmoor is breached and the day fails. Keyboard players can use **J / K** to move through the inbox, **S** for Safe, **R** for Report and **Esc** to close a card. The full rules are in [docs/02-gameplay.md](docs/02-gameplay.md).

## Screenshots

### Sign in with a password and an emailed code

| Sign in | Register | One-time code |
| --- | --- | --- |
| ![Sign-in screen on the staff terminal](docs/screenshots/01-login.png) | ![Registration screen](docs/screenshots/02-register.png) | ![Six-digit keycode screen](docs/screenshots/03-keycode.png) |

New passwords are checked against Have I Been Pwned (only the first five characters of the SHA-1 hash leave the server), and every sign-in needs a six-digit code sent by email.

### The inbox

![The desk: inbox on the left, an open phishing email on the right, and the status bar showing where the hovered link really goes](docs/screenshots/05-inbox.png)

The sender's real address is always shown next to their name. Hovering a link shows its real destination in the bar along the bottom, just like a real browser.

### Feedback after every decision

![The NICE CATCH! feedback card explaining why the email was phishing](docs/screenshots/06-feedback.png)

### Fake login pages

![The in-game browser showing a fake CloudBox sign-in page on cloudbox-secure.com](docs/screenshots/07-fake-login.png)

From Day 3, some links open an in-game browser. The address bar shows the full URL with the domain in bold. The fields are filled in already, so the player never types real details. Sign in if the page is genuine, or report it.

### Ransomware

![The ransomware lock screen with a countdown and a Banana API puzzle](docs/screenshots/08-ransomware.png)

Open a malicious attachment, or trust a malicious email, and the desk locks. The player has 60 seconds and three tries to find the digit hidden in a puzzle from the [Banana API](https://marcconrad.com/uob/banana/doc.php). The answer never leaves the server.

### End-of-day report

![The shift report for Day 1: score, accuracy, every decision with what was missed, and accuracy per red flag](docs/screenshots/09-day-report.png)

Each shift ends with a report: every decision, the red flags missed on wrong calls, and accuracy for each kind of red flag. The office dashboard adds those up across the week, and the leaderboard updates live in every open desk over Server-Sent Events.

## Tech stack

TypeScript everywhere · React 19 + Vite + Tailwind CSS (frontend) · Node.js 24 + Express 5 (backend) · PostgreSQL (Prisma Postgres) with Prisma ORM · Vitest + Testing Library + Supertest · GitHub Actions · deployed on Vercel.

## Repository layout

A monorepo with two npm workspaces. Each has its own `package.json`, dependencies and scripts; they talk to each other only through the REST API.

```
the-gatekeeper/
├── frontend/            # React 19 + Vite — the game in the browser
├── backend/             # Express 5 — REST API, Prisma + PostgreSQL, outside services
│   ├── prisma/          #   schema.prisma (the data model) + migrations/
│   └── src/scenarios/   #   day1.json … day5.json, the emails for each day
├── design/              # Figma exports of every screen
├── docs/                # design documents (gameplay, architecture, the four themes, testing)
├── tsconfig.base.json   # strict TypeScript options both workspaces extend
├── package.json         # workspaces + root scripts
└── CHANGELOG.md
```

## Getting started

Requires **Node.js 24** or later (npm comes with it) and a PostgreSQL database.

Create `backend/.env` with at least:

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `DIRECT_URL` | no | Used by Prisma migrations when set; falls back to `DATABASE_URL` |
| `JWT_SECRET` | yes | Random string of 32 characters or more |
| `EMAIL_TRANSPORT` | no | `console` (default: sign-in codes are printed in the backend terminal) or `resend` |
| `RESEND_API_KEY` | with `resend` | API key for sending real emails |
| `EMAIL_FROM` | no | Sender address for the codes |
| `COOKIE_SECURE` | no | `true` in production (HTTPS only), `false` locally (default) |
| `PORT` | no | Backend port, default `3000` |
| `ARRIVAL_SECONDS` | no | Dev only: makes emails arrive every N seconds on every day |

Then:

```bash
npm install                     # installs both workspaces and generates Prisma Client
npm run db:deploy -w backend    # creates the tables from the migrations
npm run db:seed -w backend      # loads the scenario emails; without it every day answers DAY_NOT_READY
npm run dev                     # backend on :3000, frontend on :5173
```

Open <http://localhost:5173>, register, and sign in. With `EMAIL_TRANSPORT=console` the six-digit code appears in the backend terminal.

| Command | Does |
| --- | --- |
| `npm run dev` | Starts the backend and the frontend together |
| `npm run dev:backend` / `npm run dev:frontend` | Starts one side only |
| `npm test` | Runs the backend and frontend Vitest suites (the backend starts its own throwaway Postgres) |
| `npm run typecheck` | Type-checks both workspaces |
| `npm run build` | Builds `frontend/dist` and `backend/dist` |
| `npm start` | Runs the built backend |
| `npm run db:migrate -- --name <change>` | After editing `backend/prisma/schema.prisma`: creates and applies a migration, regenerates Prisma Client |
| `npm run db:seed -w backend` | Validates `backend/src/scenarios/day*.json` and upserts them; run again after editing a scenario |
| `npm run db:studio` | Opens Prisma Studio to browse the local database |
| `npm install <pkg> -w frontend` | Adds a dependency to one workspace (`-w backend` for the other) |

**Port already in use?** Run the backend on another port and point Vite's proxy at it:

```bash
# Git Bash / macOS / Linux — two terminals
PORT=3100 npm run dev:backend
API_PROXY_TARGET=http://localhost:3100 npm run dev -w frontend -- --port 5174
```

```powershell
# PowerShell — two terminals
$env:PORT=3100; npm run dev:backend
$env:API_PROXY_TARGET="http://localhost:3100"; npm run dev -w frontend -- --port 5174
```

## Documentation

| Document | Covers |
| --- | --- |
| [01 · Overview](docs/01-overview.md) | Aims, audience and scope |
| [02 · Gameplay](docs/02-gameplay.md) | Days, scoring, Breach, ransomware |
| [03 · Architecture](docs/03-architecture.md) | Components, API and error codes |
| [04 · Version control](docs/04-version-control.md) | Branching, pull requests, CI, releases |
| [05 · Event-driven programming](docs/05-event-driven.md) | Game bus, domain events, Server-Sent Events |
| [06 · Interoperability](docs/06-interoperability.md) | Banana API, Have I Been Pwned, Resend |
| [07 · Virtual identity](docs/07-virtual-identity.md) | Passwords, one-time codes, sessions |
| [08 · Content guide](docs/08-content-guide.md) | How to write scenario emails |
| [09 · Testing and quality](docs/09-testing-and-quality.md) | Test strategy and quality gates |
| [10 · Roadmap](docs/10-roadmap.md) | Phases and milestones |
| [11 · Attribution](docs/11-attribution.md) | Third-party code and services |

## Status

**v1.0.0** is released: all five days are playable end to end. See the [changelog](CHANGELOG.md) for everything in it.

## Credits

Ransomware puzzles are provided by the [Banana API](https://marcconrad.com/uob/banana/doc.php) by Marc Conrad, used for non-commercial educational purposes. Third-party code is listed in [docs/11-attribution.md](docs/11-attribution.md).
