# Deploying

The web app and the API run on servers managed by [Coolify](https://coolify.io). Each environment is one Coolify **Docker Compose** resource, built from [`docker-compose.coolify.yml`](../docker-compose.coolify.yml) at the repo root:

| Service | What it is |
| --- | --- |
| `web` | nginx with the built web app ([web/Dockerfile](../web/Dockerfile), [web/nginx.conf](../web/nginx.conf)). It serves the app and forwards `/api/*` to `api`. This is the only service with a domain. |
| `api` | The API ([api/Dockerfile](../api/Dockerfile)). |
| `redis` | Redis 7 with nothing saved to disk, because Sessions last at most 12 hours. |

Coolify builds the images on the server itself, so the Raspberry Pi builds ARM64 and the VPS builds AMD64. Coolify runs at home, so GitHub can't reach it: every deploy is started by hand with **Deploy**.

| Environment | Server | Branch | Address |
| --- | --- | --- | --- |
| Staging | Raspberry Pi | `main` | `http://<pi hostname or IP>`, home network only |
| Production | VPS | the current `release/x.y` | `https://moviematch.tech` |

The domain lives only in Coolify. Nothing in the repo names it, so moving to another domain means changing the domain field and redeploying. People who installed the app on the old domain have to install it again.

## Setting up an environment

1. In Coolify, open the project and add a resource: **Docker Compose**, from the GitHub repository `ruudrenssen/pick-a-flick`.
2. Pick the server: the Raspberry Pi for staging, or the VPS for production.
3. Branch: `main` for staging, or the current `release/x.y` for production. Docker Compose location: `/docker-compose.coolify.yml`.
4. Environment variables: set `TMDB_TOKEN` (a TMDB "API Read Access Token"). Each environment has its own.
5. Domain: set it on the `web` service only.
   - Staging: `http://<pi hostname or IP>`.
   - Production: `https://moviematch.tech`. Coolify gets the Let's Encrypt certificate itself.
6. Click **Deploy**.
7. Check that `<address>/api/health` answers with `{"ok":true,"version":"…"}` and the version you expect.

For production, the DNS A (and AAAA) records for the domain point at the VPS, and ports 80 and 443 are open on it.

## Staging over plain HTTP

Browsers only allow some features on HTTPS. On staging:

- The app can't be installed and works online only, because the service worker doesn't register.
- The invite button can't use the share sheet or the clipboard, so it shows the invite link to copy by hand.

Everything else, including voting and live updates, works as in production.

## Deploying a new version

See [branching-and-releases.md](branching-and-releases.md): `main` goes to staging, and a release branch goes to production.
