# The Gatekeeper

A single-player, web-based 2D desk-simulator game that teaches students and teachers to recognise phishing emails and fake login pages.

The player is the new cyber-safety officer at the fictional company **Ravenmoor**. Genuine and suspicious emails arrive on a simulated desktop in real time. The player inspects each one (sender, links, attachments, login pages) and decides whether to let it through or report it. Every decision is explained, so the player learns the warning signs as they play.

The game is the vehicle for **CIS046-3 Software for Enterprise, Assignment 1**. It is designed first to demonstrate four themes in real, explainable code:

| Theme | Where it lives |
| --- | --- |
| Version control | Git + GitHub flow, pull requests, CI, protected `main`, tagged releases |
| Event-driven programming | Browser events, a typed game event bus, server domain events + Server-Sent Events |
| Interoperability | Own REST API + Banana API + Have I Been Pwned + Resend |
| Virtual identity | Breach-checked passwords, bcrypt, emailed one-time codes, JWT in an httpOnly cookie |

## Tech stack (summary)

TypeScript everywhere · React + Vite (frontend) · Node.js 24 + Express (backend) · PostgreSQL (Prisma Postgres) managed with Prisma ORM · Vitest + Supertest · GitHub Actions.

## Repository layout

A monorepo with two npm workspaces. Each has its own `package.json`, dependencies and scripts; they talk to each other only through the REST API.

```
the-gatekeeper/
├── frontend/            # React 19 + Vite — the game in the browser
├── backend/             # Express 5 — REST API, Prisma + PostgreSQL, outside services
│   └── prisma/          #   schema.prisma (the data model) + migrations/
├── tsconfig.base.json   # strict TypeScript options both workspaces extend
├── package.json         # workspaces + root scripts
└── CHANGELOG.md
```

## Getting started

Requires **Node.js 24** or later (npm comes with it).

```bash
npm install                                   # installs both workspaces and generates Prisma Client
cp backend/.env.example backend/.env          # local settings: database URLs and a random 32+ char JWT_SECRET
npm run db:deploy -w backend                  # creates the tables in the DATABASE_URL database from the migrations
npm run db:seed -w backend                    # loads the scenario emails; without it every day answers DAY_NOT_READY
npm run dev                                   # backend on :3000, frontend on :5173
```

Open <http://localhost:5173>. The page shows **API status: online** when the frontend can reach the backend and the backend can reach the database.

| Command | Does |
| --- | --- |
| `npm run dev` | Starts the backend and the frontend together |
| `npm run dev:backend` / `npm run dev:frontend` | Starts one side only |
| `npm test` | Runs the backend Vitest test suite |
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

## Status

Phase 0 in progress: the monorepo scaffold is in place; quality tooling, CI and GitHub setup are next. See the [changelog](CHANGELOG.md).

## Credits

Ransomware puzzles are provided by the [Banana API](https://marcconrad.com/uob/banana/doc.php) by Marc Conrad, used for non-commercial educational purposes.
