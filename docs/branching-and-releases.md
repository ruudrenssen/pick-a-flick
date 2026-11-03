# Branching and releases

## Branches

| Branch | Purpose | Deploys to |
| --- | --- | --- |
| `main` | Integration branch. Always releasable. | Staging: the Raspberry Pi, on the home network |
| `release/<major>.<minor>` | One branch per release, cut from `main`. | Production: the VPS, at moviematch.tech |
| anything else | Feature and fix branches. | nowhere |

Nobody pushes to `main` or a `release/*` branch directly. Every change goes through a pull request. Deploys are started by hand in Coolify; see [deploying.md](deploying.md) for the setup.

## Day-to-day work

1. Branch off `main` (for example `feature/kids-mode-picker` or `fix/vote-race`).
2. Open a pull request into `main`. CI must be green before it merges.
3. Merge with a merge commit (GitHub's "Create a merge commit"), so the branch's history stays visible on `main`.
4. To try it on staging, click **Deploy** on the staging resource in Coolify.

## Cutting a release

1. Deploy `main` to staging and check that it works.
2. Create `release/1.2` from `main`, and set `version` to `1.2.0` in `api/package.json` and `web/package.json` on it.
3. In Coolify, set the production resource's branch to `release/1.2` and click **Deploy**.
4. Check that `https://moviematch.tech/api/health` shows `1.2.0`, then tag the release branch `v1.2.0`.
5. After the cut, `main` carries on toward the next minor release.

Version numbers follow [semantic versioning](https://semver.org): a new minor release for features, a new major release for breaking API changes. `GET /api/health` shows the running version.

## Hotfixes

1. Branch off the release branch (for example `fix/1.2-login`), and open a pull request into `release/1.2` that also bumps the patch version (`1.2.1`).
2. After it merges, click **Deploy** on the production resource and tag `v1.2.1`.
3. Cherry-pick the fix into `main` in a separate pull request, unless `main` has already fixed it differently.

Only fixes go onto a release branch. Features always wait for the next release.

## Environments

Staging runs on the Raspberry Pi and production on the VPS, each as its own Coolify resource with its own Redis, so a staging session never shows up in production.
