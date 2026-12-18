# Office Games

Self-paced team competition web app for company events (20–30 people). Teams join with a QR code or
PIN, pick games in any order and play at their own pace. One shared session timer decides when the
event ends; the team with the most points wins. Content is Slovak and about half of it is
developer/IT themed.

Design and scope: [SPEC.md](SPEC.md), [PLAN.md](PLAN.md). Design sources: `design/`.

## Features

- **Players** (mobile first): join by PIN or QR, create or pick a team (or let the game place them), see teammates, play 16 game types
  (emoji quiz, logos, general knowledge, true or false, pictures, music, estimation, rebus, weird facts,
  code quiz, proverbs, sorting, matching pairs, finding the buggy line of code, progressive-hint riddles and
  "more or less" duels), each with 20+ questions. A question timer, speed bonus, explanations, automatic progress saving and resuming.
- **Bonus game**: once a team has completed every game, a hard Flappy-style game unlocks (tap to flap). The host sets the
  attempts per team (default 10, 0 = off); every obstacle of every attempt adds 5 points to the team score (the best attempt is only the record).
- **Host** (`/host`): create a session (duration, maximum team size, team mode), start, pause, resume, extend or end it, watch team progress,
  remove players, hide the scoreboard on the big screen until the end.
- **Big screen** (`/display/:pin`): lobby with QR code, live ranking, highlights and awards, final results.
- Player screens fit a phone without scrolling (checked down to 375x667): compact dashboard grid, a
  picture that shrinks to the free space, pinned answer and next buttons.
- Dark theme everywhere; players can switch to light or auto in the avatar menu. Everything survives reloads, lost connections and server restarts.

## Quick start (development)

Requires Node 24+ (uses the built-in `node:sqlite`).

```bash
npm install
cp .env.example .env
npm run dev
```

- Web: http://localhost:5173 (proxies `/api` and `/ws` to the server)
- Host: http://localhost:5173/host (password from `HOST_PASSWORD`)
- Server: http://localhost:3000, health check at `/api/health`

## Running an event

### Docker (recommended)

```bash
cp .env.example .env     # set HOST_PASSWORD and PUBLIC_URL
docker compose up --build -d
```

Open `PUBLIC_URL` on the projector (`/display/<pin>`) and `/host` on the host's laptop. Data lives in
the `office-games-data` volume.

### Without Docker

```bash
npm install
npm run build
HOST_PASSWORD='choose-a-password' PUBLIC_URL='http://192.168.1.20:3000' NODE_ENV=production npm start
```

The server then also serves the built web app on `PORT` (default 3000).

### Home Assistant add-on

`homeassistant/build-addon.sh` builds a local add-on folder to copy into the Home Assistant `/addons`
share. See [homeassistant/README.md](homeassistant/README.md).

### Local network or cloud

`PUBLIC_URL` is what the QR code encodes, so it must be reachable from the players' phones:

- **LAN event:** use the host machine's LAN address, e.g. `http://192.168.1.20:3000`, and make sure the
  firewall allows that port and the Wi-Fi does not isolate clients from each other.
- **Cloud/VPS:** run the container and put it behind an HTTPS reverse proxy. The proxy must forward
  WebSocket upgrades for `/ws`. Use the public `https://` address as `PUBLIC_URL`.

In production the server refuses to start with the default or a short `HOST_PASSWORD`.

## Configuration

| Variable                   | Default                              | Purpose                                                                            |
| -------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------- |
| `HOST_PASSWORD`            | `change-me`                          | Host dashboard password (strong in prod)                                           |
| `PUBLIC_URL`               | `http://localhost:5173`              | Address encoded in the join QR code                                                |
| `PORT`                     | `3000`                               | HTTP and WebSocket port                                                            |
| `DATABASE_FILE`            | `./data/office-games.sqlite`         | SQLite file (`/data/...` in Docker)                                                |
| `CONTENT_DIR`, `MEDIA_DIR` | `./content/games`, `./content/media` | Question packs and media                                                           |
| `WEB_DIR`                  | `./apps/web/dist`                    | Built web app served by the server                                                 |
| `INACTIVE_SESSION_HOURS`   | `12`                                 | End games with no activity this long (0 = off)                                     |
| `FINISHED_RETENTION_DAYS`  | `30`                                 | Delete finished games after this long (0 = keep)                                   |
| `LOG_LEVEL`                | `info` (prod) / `warn`               | Server log level                                                                   |
| `TRUST_PROXY`              | `false`                              | `true` behind a trusted proxy: client IP from `X-Forwarded-For` (login throttling) |
| `NODE_ENV`                 | unset                                | `production` enables the password guard                                            |

Cleanup: every 10 minutes (and at startup) the server ends games that saw no activity (a change, an answer
or a bonus run) for `INACTIVE_SESSION_HOURS`, including games that were never started, paused ones and games
without a timer. Finished games are deleted with all their data after `FINISHED_RETENTION_DAYS`. There is no
limit on the number of games running at the same time.

Backups: copy the SQLite file (and its `-wal`/`-shm` siblings, or stop the server first).

## Game setup (host)

When creating a game the host chooses:

- **Duration** in minutes (35 by default), or **no timer**: the game runs until the host ends it (the clocks then count
  elapsed time up, and the time cannot be extended).
  The form shows the recommended duration (the time limits of the chosen questions plus a 15% reserve) and
  warns when the chosen one is shorter, but a shorter game is allowed: teams then play as many questions as fit.
- **Team size** (1–20, 4 by default) or **no limit**. Automatic team formation needs a limit.
- **Join QR code during the game** (on by default): keep the QR code and PIN on the big screen while the game runs, so
  people can still join a game in progress (late joiners are placed into a team automatically). It can
  also be switched on or off at any time from the host dashboard.
- **Start without players**: the host may start the game before anyone has joined (for example with the QR
  code on the big screen); everyone who joins afterwards is placed into a team on arrival.
- **Games**: tick which games take part; unticked games do not appear for the players.
- **Topics**: questions are drawn only from the ticked topics. A game with no question in them is left out.
- **Questions per game**: 6 by default, or all. Each game can have its own number (a game can never get
  more than it offers in the chosen topics; the form shows the maximum).

## History and statistics (host)

`/host/history` (sign in as host) lists every stored game with its winner, accuracy and time played.
Opening a game shows its full report: highlights (close race, lead changes, longest streak, perfect games,
biggest speed bonus, best bonus run, MVP, hardest and easiest question), teams, players, questions from the
hardest, games and the bonus game. The "Otázky" tab ranks questions over all stored games, which shows what
to rework in the content.

- **Export**: "Exportovať PDF" opens the print dialog with a one-page A4 summary; choose "Save as PDF".
- **Keep or delete**: a game can be protected from the automatic cleanup (finished games are deleted after
  `FINISHED_RETENTION_DAYS`, 30 by default) or deleted by hand. A running game cannot be deleted.
- **Big screen**: when the game finishes, the big screen shows the closing statistics next to the results.

## Teams, rankings and play

- **Team pictures**: a team picks one of 16 built-in avatars (animals) when it is created; pictures already
  taken are disabled. Teams created by the host or formed automatically get a free one.
- **Joining**: players see every team with its avatar, members and free places before choosing.
- **Team statistics**: each team sees its progress, correct, wrong and unanswered questions and what every
  teammate contributed (the player who submitted an answer gets the credit).
- **Ranking** (big screen and host panel): one animated list with the avatar, members, progress in percent,
  correct and wrong answers and the score of every team; rows slide when the order changes.
- **Theme** is dark by default; the icon switch and "leave game" open from the team picture.
- **Team names**: players name the team they create (no generated names); teams placed automatically are
  numbered ("Tím 1").
- **Big screen highlights**: lead changes, streaks of correct answers, perfect games and bonus runs, plus live
  awards (MVP, lightning, streak, accuracy). Everything is derived from the answers.
- **Result feedback**: a correct answer pops and counts the points up with a short remark ("Bleskovo!" for a
  big speed bonus); a wrong one shakes. Three or more correct answers in a row show a flame, and a game
  finished here fires confetti. Animations respect the device's reduced-motion setting.
- **Sound and vibration** (off by default): synthesized jingles for correct, wrong and streak results plus a
  short vibration, switched on per device from the menu under the team picture. No audio files are shipped.
- **Answer lock**: the first teammate to touch the open question is shown to the others ("Jana is answering"),
  who wait; the claim expires after 20 s without a heartbeat and is released when the answer is sent.
- **Sorting and pairing** questions can be answered by dragging (a handle for sorting, an item onto its
  partner for pairing); the buttons and taps keep working.

When the game starts, the questions of every game are fixed: all teams play exactly the same questions,
each team in its own random order.

## Teams

The host never has to create teams. A session has a maximum team size and one of two modes:

- **Players choose (default):** each player creates a team (with an optional name, otherwise the server
  invents a fun one such as "Tichí Vydry"), joins a team that still has room, or asks to be placed
  anywhere.
- **Automatic:** players only join; at the start the server forms balanced teams at random.

When the game starts, everyone without a team is placed into the smallest team with room (or a new
team), and teams nobody joined disappear. Players who join later are placed immediately. The host can
move or remove players at any time.

## Structure

```
apps/server     Fastify + WebSocket backend (hexagonal: domain, application, adapters)
apps/web        React + Vite frontend (mobile-first, dark/light/auto theme)
packages/shared DTOs, REST/WS protocol, view models, RTTTL parser
content/        Question packs (JSON) and media (SVG, RTTTL melodies)
design/         Design canvas sources and theme tokens
```

Architecture in short: the **domain** is pure functions over immutable data (session state machine,
scoring, game progress, leaderboard). The **application** layer wires use cases with a per-session lock.
**Adapters** provide SQLite persistence, REST, WebSocket, a time sweeper and content loading. Session
time is tracked as "active time" that only advances while running, so pausing freezes all question
timers. Realtime messages only say "something changed"; clients refetch over REST, so reconnecting
is always safe.

## API overview

- REST under `/api` (host routes need `Authorization: Bearer <token>` from `POST /api/host/login`;
  logins are throttled after 5 failures per minute; player and team routes require the `X-Player-Token`
  issued by `POST /api/join`).
- Realtime: connect to `/ws`, send `{"type":"subscribe","sessionId":"...","teamId":"..."}` (omit `teamId`
  for host and big screen). The server pushes `session.changed` and `progress.changed`.
- Responses carry `serverTimeMs`. A sweeper applies question deadlines and the session end every second.
- Correct answers are never sent before a question is answered or has expired, and question content
  is withheld until the team starts the question timer.

## Content

All content is Slovak and lives in `content/`:

- `content/games/*.json`: 16 games with 1,046 questions in total (emoji, logos, general knowledge, true or
  false, pictures, music, estimation, riddles, "Neuveriteľné fakty", a code quiz, proverbs, "Zoraď to",
  "Spoj páry", "Nájdi chybu", "Kto alebo čo som?" and "Viac alebo menej").
  A prompt may contain a fenced code block (`js ... `), shown in a monospace box. Every question has a topic:
  film, games, programming, sport, facts or Slovensko (`"category"` in the JSON).
- `content/media/logos`, `content/media/pictures`: self-made SVG illustrations. The logos are simplified
  geometric approximations, not official brand assets.
- `content/media/melodies`: public-domain or traditional melodies in RTTTL format (`m01.rtttl`), played by
  the browser synth. They were transcribed by hand, so a few notes may be off.
- Media files have opaque names (`l01.svg`, `m07.rtttl`) so file names never give an answer away.

Besides `choice`, `boolean` and `number` questions there are four more shapes (examples in
`content/games/12-*.json` to `16-*.json`):

- `order`: `items` listed in their correct order. The server scrambles them (the same way for every team).
  Every item must be in place to score.
- `pairs`: `pairs` as `{ left, right }` objects. The right column is scrambled; every pair must be right.
- `line`: `lines` of code, `correctLine` (0-based index of the buggy line) and `language` (js, ts, python,
  java, csharp, c, sql, css, json); players tap a line. Fenced code blocks in prompts name their language
  the same way, and the UI shows it as a small caption above the code.
- `choice` with `hints`: 2–6 hints, weakest first. The team sees the first one and may reveal the next
  ones, each taking an equal share of the 100 base points (the speed bonus stays).

To add questions, append to a game JSON file. The server validates packs and media references at startup
and `npm test` validates the shipped content.

## Development

| Command             | Purpose                                    |
| ------------------- | ------------------------------------------ |
| `npm run dev`       | Server and web in watch mode               |
| `npm test`          | All unit, integration and end-to-end tests |
| `npm run typecheck` | Type-check all workspaces                  |
| `npm run lint`      | Lint the repository                        |
| `npm run build`     | Build the web app                          |
| `npm start`         | Run the server (serves `apps/web/dist`)    |

In Claude Code, `.claude/launch.json` defines the `server` and `web` dev servers for the preview pane.

## Troubleshooting

- **Phones cannot open the QR link:** `PUBLIC_URL` is wrong or the port is blocked. Open it from a phone first.
- **Scoreboard does not update behind a proxy:** forward WebSocket upgrades for `/ws`.
- **Host is locked out:** too many wrong passwords. Wait a minute, or restart the server.
- **A player closed the app:** they stay in the team until they use "Odísť z hry" or the host removes them.

## Status

All milestones (M0–M7) are done. Known limitations: single host password, no user accounts, free-text
answers are not supported yet.
