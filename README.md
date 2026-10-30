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

Milestones M0 (foundation), M1 (domain core), M2 (application layer, SQLite) and M3 (REST, WebSocket, scheduler) are done. Next: M4, content.

## API overview

- REST under `/api` (host routes need `Authorization: Bearer <token>` from `POST /api/host/login`).
- Realtime: connect to `/ws`, send `{"type":"subscribe","sessionId":"...","teamId":"..."}` (omit `teamId`
  for host and big screen). The server pushes `session.changed` and `progress.changed`; clients then
  refetch state over REST. Responses carry `serverTimeMs` for clock correction.
- A sweeper applies question deadlines and the session end every second.
