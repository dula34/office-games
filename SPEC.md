# Office Games – Specification

Self-paced team competition web app for company events (20–30 participants).
Status: **CONFIRMED (2026-10-30) – all defaults in section 9 accepted.**

## 1. Goal

Teams compete in quiz-style mini-games at their own pace. There is no per-game time limit,
only one shared session timer. The team with the most points when the session ends wins.

## 2. Decisions Already Made

| Topic | Decision |
|---|---|
| Team play | Every member uses their own phone; the team shares one live state |
| Stack | TypeScript: React (Vite) frontend, Node (Fastify) backend, WebSocket realtime |
| Hosting | One Docker image, runnable locally (LAN) and in the cloud |
| Content | All questions and media are created by the AI and shipped in the repo (Slovak) |
| UI | Mobile-first, minimal, no confirmation dialogs, autosave |
| Theme | Switchable `auto` / `light` / `dark`. Default `auto` (follows OS `prefers-color-scheme`). Dark is the primary design. Choice stored per device in localStorage; switcher available on all screens (Big Screen defaults to dark) |
| Language | UI and content in Slovak; code, docs, commits in English |

## 3. Roles and Screens

| Role | Screen | Access |
|---|---|---|
| Host | Host Dashboard | Host password (env var), desktop-first |
| Player | Join, Team Dashboard, Game Screen | PIN / QR + nickname, no account |
| Display | Big Screen | `/display/:pin`, read-only, projector |

## 4. Session Lifecycle

`LOBBY → RUNNING ⇄ PAUSED → FINISHED`

1. Host creates session: total duration, enabled games, number of teams. Gets PIN + QR.
2. Players join with PIN/QR and nickname, then pick a team (teams pre-created by the host).
3. Host starts the session; the session deadline is set server-side.
4. Host can pause/resume and extend (+N minutes). Pause freezes the session timer and all open question timers.
5. When the deadline passes (or host ends it), the session becomes FINISHED: all open questions are closed with 0 points, no more scoring, final results shown.

Server is the single source of truth for time. Clients only render countdowns from server timestamps.

## 5. Gameplay Rules

- Each team has an independent progress record per game: `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`.
- A game is a fixed list of 30 questions, answered in order. Content is a mix of general knowledge and developer/IT-themed questions, since the audience are programmers.
- Team may leave a game anytime and resume at the current question.
- A question timer (default 30 s, per question configurable) starts when the team first opens the question and is stored as a server-side deadline.
- Leaving the game does not pause the question timer (prevents looking up answers). On expiry the answer closes with 0 points.
- After an answer or expiry, a result view shows the correct answer, explanation and points. Team continues to the next question.
- Answered questions cannot be replayed.
- Team answer: any member can submit; the first submission locks the answer for the team. Other members see it live.

## 6. Scoring

- Correct answer: 100 base points.
- Speed bonus: up to +50, linear in remaining question time.
- Wrong / unanswered: 0.
- Estimation game: points by closeness (relative error bands: ≤5 % = 100, ≤15 % = 70, ≤30 % = 40, ≤50 % = 20, else 0), plus the same speed bonus only if > 0 base points.
- Team score = sum over all questions. Ties broken by who reached the score earlier.
- Leaderboard: rank, team, score, completed games.

## 7. Game Types

All games share one question model: `prompt`, optional `media`, `answerType`, `options`/`correct`, `explanation`, `timeLimitSec`.

| Game | Answer type | Media |
|---|---|---|
| Emoji Quiz | multiple choice | emoji text |
| Guess the Logo | multiple choice | SVG logo |
| General Knowledge | multiple choice | none |
| True or False | boolean | none |
| Guess the Picture | multiple choice | image/SVG |
| Music Quiz | multiple choice | generated audio clip |
| Estimation Game | number input | optional |
| Rebus / Word Puzzle | multiple choice (free text later) | emoji/text |

New game types are added by registering a new content pack plus (if needed) a new answer evaluator. No changes to session or scoring logic.

## 8. Architecture (Hexagonal)

```
apps/
  server/   domain (pure) → application (use cases) → adapters (http, ws, sqlite)
  web/      ui (pages, components) → state (stores) → api client
packages/
  shared/   DTOs, event types, zod schemas
content/    JSON question packs + media assets
```

- Domain: Session, Team, Player, GameProgress, Question, Scoring, Clock port. No framework imports.
- Ports: SessionRepository, ContentRepository, Clock, EventBus.
- Persistence: SQLite (single file, works in Docker and locally). Every answer is written immediately (autosave, crash-safe).
- Realtime: WebSocket channels per session, per team, and display. Reconnect restores state from the server.
- Player identity: device token in localStorage, allowing rejoin without login.

## 9. Open Questions (defaults are my proposal – confirm or change)

1. **Team formation** – Changed (2026-10-30): the host only sets duration and maximum team size. Players create or pick teams (name optional, fun names generated); whoever has no team is placed automatically at the start. A second mode forms balanced random teams at the start. The host can move and remove players.
2. **Team answer rule** – Default: first submit locks the answer for the team. Alternative: majority vote of team members.
3. **Question timer on leave** – Default: keeps running (see section 5). Alternative: pauses while the team is away.
4. **Scoring numbers** – Default: 100 + up to 50 speed bonus. OK?
5. **Games per session** – Decided: 8 games × 30 questions (240 questions, about half IT-themed). Teams are not expected to finish everything in 60 minutes.
6. **Music Quiz** – I cannot download copyrighted music. Default: short melodies of public-domain/folk songs synthesized in the browser (Web Audio), e.g. folk songs, classical themes. Alternative: link to licensed previews later.
7. **Guess the Logo / Picture** – Trademarks and photos cannot be fetched by me reliably. Default: self-made simplified SVG logos and illustrations plus emoji; media adapter allows swapping in real images later. Alternative: you provide an image folder.
8. **Answer input** – Default: multiple choice everywhere except Estimation (number). Free-text with fuzzy match later?
9. **Big Screen spoilers** – Default: live leaderboard always visible. Alternative: freeze the leaderboard for the last 5 minutes for suspense (host toggle).
10. **Host security** – Default: single host password from env var; no user accounts.
11. **Multiple parallel sessions** – Default: supported, isolated by PIN.
12. **Content language** – Default: Slovak only, UI strings in one file to ease later i18n.
13. **Hosting details** – Default: `docker compose up`; for LAN the QR encodes the host's LAN IP (configurable `PUBLIC_URL`).
14. **Dependencies** – I will add npm project dependencies (React, Fastify, etc.) to package.json but will not install any system software. You run `npm install` yourself – OK?

## 10. Non-Goals (v1)

User accounts, admin question editor, free-text answers, native apps, internationalization beyond Slovak, anti-cheat beyond server-side timing.

## 11. Delivery Plan

1. SPEC.md (this document) – confirm open questions
2. PLAN.md – implementation plan with milestones
3. Design – via design skill (Team Dashboard, Game Screen, Big Screen, Host Dashboard, dark theme tokens)
4. Implementation – milestone by milestone
