# Deploy on a NAS with Portainer

Runs the app and a Cloudflare Tunnel as one Portainer stack. No router ports are opened; the tunnel
gives a free HTTPS address with WebSocket support.

## 1. Cloudflare (free account, domain with DNS managed by Cloudflare)

1. Zero Trust > Networks > Tunnels > Create tunnel > Cloudflared. Copy the token.
2. Add a public hostname, e.g. `hra.example.com`, service `http://office-games:3000`.

## 2. Portainer

1. Stacks > Add stack > **Repository**, repository URL of this project, compose path
   `NAS/portainer-stack.yml`. Portainer builds the image from the repository `Dockerfile`.
2. Add the environment variables from [stack.env.example](stack.env.example):
   `HOST_PASSWORD`, `PUBLIC_URL` (the public hostname with `https://`), `TUNNEL_TOKEN`.
3. Deploy the stack.

If the repository is private or not reachable, build the image on the NAS (`docker build -t office-games .`
in the project folder), replace the `build:` block with `image: office-games` and use the **Web editor**.

## 3. Use

- Projector: `https://<PUBLIC_URL>/display/<pin>`
- Host: `https://<PUBLIC_URL>/host`
- Data lives in the `office-games-data` volume; back it up by copying the SQLite file.

## Without an own domain

Replace the `cloudflared` command with `tunnel --no-autoupdate --url http://office-games:3000` and drop
`TUNNEL_TOKEN`. The address then appears in the container log and changes on every restart, so
`PUBLIC_URL` has to be updated each time.
