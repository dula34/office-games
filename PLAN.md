# Office Games – Implementation Plan

Based on SPEC.md (confirmed). Each milestone ends in a runnable, testable state.

## Tech Choices

- Monorepo with npm workspaces: `apps/server`, `apps/web`, `packages/shared`, `content`.
- Server: Node 24, Fastify, `ws` (WebSocket), built-in `node:sqlite` (no native dependency), zod, Vitest.
- Web: React 18, Vite, React Router, Zustand, CSS modules with design tokens, Vitest + Testing Library.
- Shared: TypeScript DTOs, WS event types, zod schemas.
- Packaging: multi-stage Dockerfile, `docker-compose.yml`, `.env.example` (`HOST_PASSWORD`, `PUBLIC_URL`, `PORT`).

## Milestones

### M0 – Foundation
- Workspace setup, tsconfig, eslint/prettier, Vitest.
- `packages/shared`: event and DTO types.
- Server skeleton with health endpoint; web skeleton with routing.
- Design tokens for dark and light themes (CSS variables on `[data-theme]`) imported from the design step.
- Theme store (`auto`/`light`/`dark`), applied before first paint to avoid flash, persisted in localStorage, reusable `ThemeSwitcher` component.
- Done when: `npm run dev` serves empty pages, tests run.

### M1 – Domain core (pure, test-first)
- Entities: Session (state machine), Team, Player, GameProgress, Question.
- Ports: `Clock`, `SessionRepository`, `ContentRepository`, `EventBus`.
- Scoring: base + speed bonus, estimation bands, tie-break.
- Pause/resume/extend deadline math, question deadline handling.
- Done when: unit tests cover the lifecycle, scoring and timers with a fake clock.

### M2 – Application layer and persistence
- Use cases: create session, join, pick team, start, pause, resume, extend, end, open game, open question, submit answer, expire question, leaderboard.
- SQLite adapter with migrations; every answer persisted immediately.
- Content loader and validation of JSON packs.
- Done when: use-case tests pass against in-memory and SQLite adapters.

### M3 – Transport
- REST: host auth, session CRUD, join, content metadata.
- WebSocket: channels for session, team and display; server-pushed state and timer timestamps; reconnect restore.
- Server-side expiry scheduler for questions and the session.
- Done when: a scripted multi-client test plays a full session.

### M4 – Content (AI-created, Slovak)
- 8 game packs × 30 questions with explanations, about half developer/IT-themed.
- SVG logos and picture illustrations, emoji and rebus sets.
- Music: melody note sequences plus a Web Audio synth player.
- Schema validation test for all packs.

### M5 – Player UI
- Join (PIN/QR), team pick, lobby.
- Team Dashboard: score, session countdown, game list with states and points, continue/start.
- Game Screen: question, media, answers, question timer, result and explanation, back navigation.
- Live team sync (teammates see the locked answer).
- Done when: full player flow works on a phone viewport.

### M6 – Host and Big Screen
- Host Dashboard: create/start/pause/resume/extend/end, players and teams, team progress, leaderboard freeze toggle.
- Big Screen: countdown, leaderboard, completed games, activity feed, final results.

### M7 – Hardening and release
- Reconnect and crash-recovery tests, 30-client load check.
- Docker image, compose file, README (local LAN and cloud setup, QR/`PUBLIC_URL`).
- Final pass on accessibility and mobile polish.

## Design Step (before M0 UI work)

Design skill produces: dark and light theme tokens (both must pass contrast checks), Team Dashboard, Game Screen, Big Screen, Host Dashboard, Join flow. Output is reviewed by the user before M5.

## Order and Dependencies

M0 → M1 → M2 → M3, with M4 in parallel after M1. M5 needs M3 + design + M4. M6 needs M3 + design. M7 last.

## Risks

- Time drift between devices: mitigated by server-authoritative deadlines.
- Venue Wi-Fi drops: reconnect with state restore, autosave.
- Content quality: user reviews packs after M4.
