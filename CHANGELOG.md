# Changelog

All notable changes to The Gatekeeper are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/) using the release tags in [docs/04 §9](docs/04-version-control.md).

## [Unreleased]

### Added

- **Office dashboard**: the start screen on `/desk` now follows the detailed Figma dashboard (`design/screens-detailed/04-dashboard.png`).
  - `GET /api/game/progress` also returns each day's length, email count and best passed score, correct and decided counts per red-flag topic across all attempts, the weakest topic (lowest accuracy with at least 3 decisions, only when below 80%) and the leaderboard score (best passed score per day, summed).
  - `GET /api/game/leaderboard` returns the top 10 by leaderboard score and, when the player ranks lower, their own row. Display names only, never email addresses. Live updates arrive with the SSE work in Phase 4.
  - `DayStartScreen` is a full-screen office: header with the staff chip and CLOCK OUT, the THIS WEEK'S SHIFTS calendar (PASSED stamps with best score, UP NEXT, padlocked days), START / REPLAY DAY with the shift length and email count, a RULEBOOK overlay (Esc closes it), the PERFORMANCE REVIEW clipboard with accuracy bars and a WEAKEST tag, the coach's sticky note, and the cork-board leaderboard. The parts live in `frontend/src/desktop/office/`.
  - START and the day tiles wait for `/progress`, so an early Enter cannot start the wrong day; focus stays inside the office while START is disabled, and CLOCK OUT is off while a day starts. Replay and Next day keep the day report on screen (buttons disabled, "Opening the inbox…") until the new day begins, instead of flashing the office.
- **Day flow** (roadmap Phase 2, "Day flow"): Days 1 to 3 are playable end to end on `/desk`.
  - `GET /api/game/progress` returns the highest day the player may start (one past their best passed day). `POST /api/game/attempts/:id/finish` (`clock` or `all_decided`) checks the clock really ran out (`409 TOO_EARLY`) or every email was decided (`409 NOT_ALL_DECIDED`), closes the attempt as passed, and returns its summary: score, Breach, correct, decided, total and missed. A finished attempt returns its summary unchanged.
  - `useDayClock`: a pausable clock that counts only time while the tab is visible (`visibilitychange`) and emits `dayEnded` with reason `clock`. Each tick adds at most 5 s.
  - `useArrivals`: the first email at once, then one per `arrivalSeconds`, fetched from `/next` only when due, with one request in flight; network errors and 5xx retry, a 4xx or 204 stops the arrivals.
  - `useDayFlow`: starts the attempt, emits `all_decided` after the last verdict, waits for verdicts in flight and (for `breach` and `all_decided`) for the last feedback card before calling `finish`, and ignores replies that belong to an earlier day.
  - Shortcuts: J / K move through the inbox, S / R decide the open email, Esc closes the feedback card. They are ignored on auto-repeat, in inputs, with Ctrl/Alt/Meta, and (except Esc) while the card is open. Buttons and keys share `mail/decide.ts`.
  - `DayStartScreen` (the five days, open up to the player's progress) and `DayEndScreen` (passed or failed with the reason, score, correct of decided, missed; next day, retry and back to office; a retry when the result cannot be saved), on a shared modal `DayDialog`.
  - `DeskPage` wires it together on `/desk` and keeps the inbox mounted across days; the new `feedbackClosed` event tells the day flow the player has read the last card.
- **Email app** (roadmap Phase 2, "Email app"):
  - `frontend/src/mail/`: `MailApp` on the `/desk` desktop with the `Inbox` (arrival order, unread dot, decided icon and word), the `ReadingPane`, and the `FeedbackCard` shown after each decision.
  - The sender name expands to the real address on click (`senderInspected`); links render as `href="#"` and report their real URL through `linkHovered`, so hovering shows it in the status bar and a middle-click cannot leave the game. The attachment is an inert chip until Phase 3.
  - SAFE and REPORT PHISH emit `verdictGiven` with the seconds since opening (kept within the server's 0–3600 range). The feedback card shows NICE CATCH!, ALL CLEAR!, FALSE ALARM or YOU GOT PHISHED with the server's red flags and explanation.
  - `useVerdictSender` calls `POST /api/game/attempts/:id/verdicts` and announces `verdictResolved`, `breachChanged` and `dayEnded`; the new `verdictFailed` event (with `retryable`) re-enables the buttons or keeps them off after `ALREADY_DECIDED` / `ATTEMPT_OVER`.
  - `AppWindow` gained `bare`, `Button` gained an `alarm` variant, and `window.gameBus` is exposed in dev builds.
- **Attempts and verdicts API** (roadmap Phase 2, "Attempts and verdicts API"):
  - `backend/src/game/`: `dayRules` (emails, arrival interval and clock per day from [docs/02 §3](docs/02-gameplay.md)) and `scoring` (`judgeVerdict`: +100 plus speed bonus, −25 false alarm, breach damage for a trusted phish; Sign in counts as Safe).
  - `POST /api/game/attempts`: days unlock in order; picks the day's emails at random, half phishing.
  - `GET /api/game/attempts/:id/next`: serves the next email in order with only its public fields and the `{displayName}`, `{date}` and `{time}` placeholders filled; 204 when all are served.
  - `POST /api/game/attempts/:id/verdicts`: judges on the server, stores the verdict and the attempt's score and Breach in one transaction, then reveals the red flags and explanation; a Breach of 100 fails the day.
  - Ownership (`403 NOT_YOUR_ATTEMPT`) on every attempt route; error codes listed in [docs/03 §8](docs/03-architecture.md).
  - Prisma error helpers moved to `backend/src/db/errors.ts` for both routers.
  - Tests: scoring and day rules, scenario redaction and picking, and the three routes against the throwaway Postgres (answer secrecy, unlock order, one verdict per email, breach failure).
- **Desktop shell** (roadmap Phase 2, "Desktop shell"):
  - `frontend/src/desktop/`: `DesktopShell` (HUD on top, app windows in the middle, status bar and Rulebook toggle at the bottom) and `AppWindow`, the titled window the Inbox and Browser apps will render in.
  - `Hud` with day, day clock, score, unread count and Breach meter; `useHudState` keeps them in step with the game bus (`dayStarted`, `emailArrived`, `emailOpened`, `verdictResolved`, `breachChanged`).
  - `StatusBar` shows the hovered link's real URL from `linkHovered`.
  - `Rulebook` window listing Ravenmoor's official domains from [docs/08 §2](docs/08-content-guide.md).
  - `/desk` route behind `RequireAuth`, linked from the home page.
- **Client game event bus** (roadmap Phase 2, "Event bus"):
  - `frontend/src/events/types.ts`: the `GameEvents` map with the 12 events and payloads from the catalogue in [docs/05 §3](docs/05-event-driven.md).
  - `gameBus.ts`: `createBus()` with `on` (returns an unsubscribe function) and `emit`, and the shared `gameBus` instance.
  - `useGameEvent(type, handler)`: subscribes while the component is mounted and always calls the latest handler, so inline functions do not resubscribe on every render.
  - Frontend test setup (Vitest, jsdom, Testing Library) with `npm test -w frontend`; the root `npm test` now runs both workspaces.
- **Scenario bank (Days 1–3)** (roadmap Phase 2, "Scenario format and seed"):
  - `backend/src/scenarios/schema.ts`: the zod schema for the scenario format in [docs/08 §3](docs/08-content-guide.md), including the structural rules (every `{{link:id}}` has a link and vice versa, only `{displayName}`, `{date}` and `{time}` placeholders, a `login_page` scenario needs a page, phishing needs 1–4 red flags and genuine mail none).
  - `day1.json`, `day2.json`, `day3.json`: 9, 11 and 11 hand-written scenarios (5, 6 and 5 phishing); `day4.json` and `day5.json` are empty until Phases 3–4.
  - `loadScenarios()` validates all five files and rejects duplicate IDs, naming the file and scenario; `seedScenarios()` upserts them into the `scenarios` table; `npm run db:seed -w backend` runs both.
  - Tests: schema rules, bank-wide checks (unique IDs, phishing share 40–60%, genuine mail uses only Rulebook domains), and the seed against the throwaway Postgres.
- **Authentication system (API and frontend)** covering registration, login with emailed one-time code, JWT session cookie, protected routes, and Figma-matched UI (roadmap Phase 1, "Virtual identity: registration, login and session"):
  - **Backend routes under `/api/auth`**:
    - `POST /register`: creates users with email, display name, and password; bcrypt-hashes with cost 12.
    - `POST /login`: authenticates email and password (timing-safe dummy compare for nonexistent accounts) and generates a 6-digit cryptographic OTP expiring in 5 minutes; emails the code via Resend or logs to console.
    - `POST /otp/resend`: resends codes with rate limit (at least 60s gap, max 3 resends per challenge).
    - `POST /otp/verify`: timing-safe code verification; atomically consumes challenge (max 5 attempts); issues signed HS256 JWT in `HttpOnly; SameSite=Strict; Path=/` session cookie (`gk_session`).
    - `GET /me`: returns current public user profile (`id`, `email`, `displayName`).
    - `POST /logout`: clears session cookie.
    - `POST /logout-all`: increments user `token_version` to invalidate all active sessions across devices, then clears cookie.
    - `createRequireAuth` middleware guarding protected endpoints with cookie authentication and token version validation.
  - **Vitest test harness**: 108 tests across 11 test suites verifying config validation, error mapping, login, resend rate limits, OTP verification concurrency, session management, and logout.
  - **Frontend authentication pages and UI**:
    - Tailwind CSS v4 (`@tailwindcss/vite`) and Neobrutalism Components themed to match Figma "Screens · Simple" frames (`design/screens-simple/01–03`) with Lilita One, Nunito, and Space Mono fonts.
    - `RegisterPage`: "Get your staff badge" form with inline field errors and show/hide password toggle.
    - `LoginPage`: "Clock in, officer!" form with show/hide password toggle and redirect notices.
    - `CodePage`: "Check your inbox!" verification with 6 OTP slot boxes, autofocus, digit-only validation, paste support, expiry countdown, and resend cooldown timer.
    - `AuthContext`, `RequireAuth`, and `GuestOnly` navigation guards using `react-router`.
- **Monorepo scaffold** with two npm workspaces (roadmap Phase 0, "Workspace scaffold"):
  - `frontend/` — `@gatekeeper/frontend`: React 19 + Vite 8. A placeholder page calls the backend's health route and shows whether the API is online. The Vite dev server (port 5173) proxies `/api/*` to the backend; the target can be changed with `API_PROXY_TARGET`.
  - `backend/` — `@gatekeeper/backend`: Express 5. `src/app.ts` builds the app (`createApp(deps)`), `src/index.ts` starts it on `PORT` (default 3000) and exits with a clear message if the port is taken. Runs with `tsx watch` in development and from compiled `dist/` in production.
  - `GET /api/health` → `200 { "status": "ok" }` when the database answers, `503 DATABASE_UNAVAILABLE` when it does not; added to the API reference in [docs/03 §8](docs/03-architecture.md).
- **Prisma ORM 7 manages the PostgreSQL database** (Prisma Postgres, `backend/`):
  - `prisma/schema.prisma` models all eight tables from [docs/03 §7](docs/03-architecture.md) (`users`, `login_challenges`, `scenarios`, `day_attempts`, `attempt_scenarios`, `verdicts`, `ransomware_incidents`, `audit_log`), with enums for the fixed value sets, `Json` columns, foreign keys and indexes on them.
  - First migration `prisma/migrations/…_init/migration.sql`.
  - `prisma.config.ts` for the Prisma CLI; `src/db/client.ts` creates Prisma Client with the `pg` driver adapter (`@prisma/adapter-pg`); the generated client lives in `src/generated/prisma/` (not committed, regenerated by `npm install` and `npm run build`).
  - `createApp({ db })` now receives the database client, as planned for `createApp(deps)` in [docs/09 §2](docs/09-testing-and-quality.md); `index.ts` loads `backend/.env` with dotenv and stops with a clear message if `DATABASE_URL` is missing.
  - Scripts: `db:migrate`, `db:studio` (root and backend) and `db:generate`, `db:deploy`, `db:reset` (backend).
- `allowScripts` in the root `package.json`: the packages allowed to run install scripts (`prisma`, `@prisma/engines`, `esbuild`, `bcrypt`) — see [docs/04 §10](docs/04-version-control.md).
- Root `package.json` with the workspaces and scripts: `dev` (both sides together through `concurrently`), `dev:frontend`, `dev:backend`, `build`, `typecheck`, `start`. Requires Node.js 24 or later.
- `tsconfig.base.json` with the strict compiler options that both workspaces extend; TypeScript is pinned to 6.0.x (the version the current Vite template uses).
- `backend/.env.example` listing every backend setting from [docs/03 §5](docs/03-architecture.md).
- `.gitignore` for dependencies, build output, coverage, `.env` files, SQLite files and editor folders.
- This changelog.

### Changed

- Error response body format may now carry an optional `details` object (`{ "error": { "code", "message", "details"? } }`), e.g. `attemptsLeft` for `401 INVALID_CODE`.
- Dropped external password breach checking with Have I Been Pwned API at registration; registration permits any password meeting the length requirement, reducing external services to Resend (for OTP codes) and Banana API (for puzzle challenges).
- Per-IP rate limits (`express-rate-limit`), account lockout (`failed_logins`, `locked_until`, `423 ACCOUNT_LOCKED`), and audit logging/domain events were deliberately deferred from Phase 1 to Phase 2/3.
- **Repository layout:** the planned `apps/client`, `apps/server` and `packages/shared` are now top-level `frontend/` and `backend/`. There is no shared types package: the REST API reference ([docs/03 §8](docs/03-architecture.md)) is the contract, the backend validates requests with its own zod schemas, and the frontend keeps its own API types in `frontend/src/api/`. The reasoning and the trade-off are in [docs/04 §2](docs/04-version-control.md).
- `.env.example` moved from the repository root to `backend/.env.example`; the local `.env` now lives in `backend/`, since only the backend reads it.
- **Database access: better-sqlite3 directly → Prisma ORM** (still SQLite, still one file). The database is now described by `schema.prisma` instead of a hand-written `schema.sql`, changes ship as generated migrations, and queries are type-checked. Consequences, all documented in [docs/03 §7](docs/03-architecture.md):
  - `CHECK` constraints become Prisma enums (fixed value sets) and zod validation (`day` 1–5); Prisma cannot declare them, and SQLite table rebuilds in later migrations would drop hand-written ones.
  - `COLLATE NOCASE` on `users.email` is replaced by storing emails lower-case, as [docs/07](docs/07-virtual-identity.md) already required.
  - Database access is asynchronous (`await db.user.findUnique(…)`) instead of better-sqlite3's synchronous calls.
- Setting `DATABASE_FILE=./data/gatekeeper.db` renamed to `DATABASE_URL="file:./data/gatekeeper.db"`, the form Prisma expects.
- API integration tests will use a throwaway SQLite file built by `prisma migrate deploy` instead of an in-memory database ([docs/09](docs/09-testing-and-quality.md)).
- **Database: SQLite → PostgreSQL on Prisma Postgres**, so the same database works locally and once the game is hosted online (Vercel). Consequences, documented in [docs/03 §5 and §7](docs/03-architecture.md) and [docs/06 §6](docs/06-interoperability.md):
  - The schema provider is `postgresql`, and the server connects through `@prisma/adapter-pg` instead of `@prisma/adapter-better-sqlite3`; `better-sqlite3` leaves `allowScripts`.
  - The SQLite init migration is replaced by a PostgreSQL one (`20261023000000_init`). Enums become native PostgreSQL enum types, `Json` columns `JSONB`, times `TIMESTAMP(3)`.
  - `DATABASE_URL` is now the pooled connection used by the server; the new optional `DIRECT_URL` is the direct connection the Prisma CLI uses for migrations.
  - API tests start a throwaway local Postgres with `@prisma/dev` instead of a temporary SQLite file, so they still need no database or secrets and never touch the real one ([docs/09 §2](docs/09-testing-and-quality.md)).
  - Roadmap risk "`better-sqlite3` fails to install" replaced by "Prisma Postgres unreachable during the demo" ([docs/10](docs/10-roadmap.md)).
- Roadmap: the Phase 1 "Server foundation" item shrinks (Prisma setup is done); the `better-sqlite3` install risk now falls back to Prisma's libSQL adapter; new risk noted for the Prisma 8 release ([docs/10](docs/10-roadmap.md)).
- Conventional Commit scopes `client`, `server` and `shared` replaced by `frontend` and `backend` ([docs/04 §4](docs/04-version-control.md)).
- The PR checklist gains an item requiring an API change to update the backend route, its test, the frontend types and the API reference together ([docs/04 §6](docs/04-version-control.md)).
- Docs updated for the new paths and for Prisma: [01](docs/01-overview.md), [03](docs/03-architecture.md), [04](docs/04-version-control.md), [05](docs/05-event-driven.md), [06](docs/06-interoperability.md), [08](docs/08-content-guide.md), [09](docs/09-testing-and-quality.md), [10](docs/10-roadmap.md), [11](docs/11-attribution.md).

### Fixed

- `npm run dev` on Windows: the backend never came up under `concurrently`. `tsx watch` reads its stdin (a pipe under `concurrently`) while the server it spawns inherits that same pipe, and on Windows the pending read stalls the server. The backend now runs with `node --watch --import tsx`, which leaves stdin alone.
