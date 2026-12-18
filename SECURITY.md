# Security policy

## Supported versions

Only the latest release receives security fixes.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private vulnerability reporting:
**Security → Report a vulnerability** on this repository. You will get a first answer within a few days.

## Deployment notes

- Set a strong `HOST_PASSWORD` (the server refuses to start in production with a weak or default one).
- Serve the app over HTTPS when it is reachable from the internet and set `TRUST_PROXY=true` only behind a
  reverse proxy you control.
- The host login is rate limited, but there are no user accounts: treat the host password like a shared secret.
