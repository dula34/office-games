# Office Games

Self-paced team competition web app for company events. Teams play quiz games at their own pace
under one shared session timer. See [SPEC.md](SPEC.md) and [PLAN.md](PLAN.md).

## Structure

```
apps/server     Fastify + WebSocket backend (hexagonal: domain, application, adapters)
apps/web        React + Vite frontend (mobile-first, dark/light/auto theme)
packages/shared DTOs, event types and zod schemas shared by both apps
content/        Question packs and media (added in M4)
design/         Design canvas sources and theme tokens
```

## Getting started

Requires Node 24+ (uses the built-in `node:sqlite`).

```bash
npm install
cp .env.example .env
npm run dev
```

- Web: http://localhost:5173 (proxies `/api` and `/ws` to the server)
- Server: http://localhost:3000, health check at `/api/health`

## Scripts

| Command             | Purpose                         |
| ------------------- | ------------------------------- |
| `npm run dev`       | Run server and web in watch mode |
| `npm test`          | Run all unit tests              |
| `npm run typecheck` | Type-check all workspaces       |
| `npm run lint`      | Lint the repository             |
| `npm run build`     | Build the web app               |

## Theme

The UI supports `auto`, `light` and `dark`. The choice is stored in localStorage and applied
before first paint. Tokens live in `apps/web/src/styles/tokens.css` (source: `design/tokens.css`).

## Status

Milestones M0 (foundation), M1 (domain core), M2 (application layer, SQLite) and M3 (REST, WebSocket, scheduler) M4 (content), M5 (player UI) and M6 (host dashboard, big screen) are done. Next: M7, hardening and release.

## Player UI

Mobile-first screens: join (`/`, supports `/?pin=123456` from the QR code), team dashboard (`/play`) and
game screen (`/play/:gameId`). The player identity is kept in localStorage, so a reload or a lost
connection resumes exactly where the team was. In Claude Code, `.claude/launch.json` defines the
`server` and `web` dev servers for the preview pane.

## Host and big screen

- `/host`: sign in with `HOST_PASSWORD`, create a session (duration, teams), then start, pause, resume,
  extend or end it. Shows the join QR code and PIN, live team progress, connected players (with
  removal) and a toggle that hides scores on the big screen until the game ends.
- `/display/:pin`: projector view. Lobby with QR code and PIN, then countdown, ranking bars, completed
  games, an activity feed and the final results. Defaults to the dark theme.
- The QR code encodes `PUBLIC_URL`; for a local event set it to the host machine's LAN address.

## API overview

- REST under `/api` (host routes need `Authorization: Bearer <token>` from `POST /api/host/login`).
- Realtime: connect to `/ws`, send `{"type":"subscribe","sessionId":"...","teamId":"..."}` (omit `teamId`
  for host and big screen). The server pushes `session.changed` and `progress.changed`; clients then
  refetch state over REST. Responses carry `serverTimeMs` for clock correction.
- A sweeper applies question deadlines and the session end every second.

## Content

All content is Slovak and lives in `content/`:

- `content/games/*.json`: 8 games with 30 questions each (240 in total), about half of them developer/IT themed.
- `content/media/logos`, `content/media/pictures`: self-made SVG illustrations. The logos are simplified
  geometric approximations, not official brand assets.
- `content/media/melodies`: public-domain or traditional melodies in RTTTL format (`m01.rtttl`), played by the
  browser synth (`apps/web/src/audio`). No copyrighted recordings are used.
- Media files have opaque names (`l01.svg`, `m07.json`) so file names never give an answer away.

To add questions, append to a game JSON file. The server validates packs and media references at
startup and `npm test` validates the shipped content.
