# Office Games

Team quiz games for office events. Players join on their phones, the projector shows the board and
the host runs the game from `/host`.

## Configuration

| Option                    | Purpose                                                                         |
| ------------------------- | ------------------------------------------------------------------------------- |
| `host_password`           | Host dashboard password, at least 8 characters (required)                       |
| `public_url`              | Address encoded in the join QR code, reachable from the players' phones         |
| `trust_proxy`             | `true` only when a proxy (e.g. Cloudflare Tunnel) is the sole way to the add-on |
| `inactive_session_hours`  | End games with no activity this long (0 = off)                                  |
| `finished_retention_days` | Delete finished games after this long (0 = keep)                                |

`public_url` must use the Home Assistant LAN address and the host port of the add-on, e.g.
`http://192.168.1.20:3000`, or the public `https://` address when it runs behind a tunnel.

## Use

- Host: `<public_url>/host`
- Projector: `<public_url>/display/<pin>`

The game database lives in the add-on config folder (`/addon_configs/<id>_office_games`), so Home Assistant
backups include it and you can see the file next to other add-ons' configs. Older installations are moved
there automatically on the first start.
