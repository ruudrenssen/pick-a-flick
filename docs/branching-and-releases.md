# Branching and releases

## Branches

| Branch | Purpose | Deploys to |
| --- | --- | --- |
| `main` | Integration branch. Always releasable. | staging.moviematch.tech |
| `release/<major>.<minor>` | One branch per release, cut from `main`. | moviematch.tech |
| anything else | Feature and fix branches. | nowhere |

Nobody pushes to `main` or a `release/*` branch directly. Every change goes through a pull request.

## Day-to-day work

1. Branch off `main` (for example `feature/kids-mode-picker` or `fix/vote-race`).
2. Open a pull request into `main`. CI must be green before it merges.
3. Merge with a merge commit (GitHub's "Create a merge commit"), so the branch's history stays visible on `main`.
4. `main` deploys to staging automatically.

## Cutting a release

1. Check that staging works.
2. Create `release/1.2` from `main`.
3. Pushing the branch tags `v1.2.0` and deploys it to production.
4. After the cut, `main` carries on toward the next minor release.

Version numbers follow [semantic versioning](https://semver.org): a new minor release for features, a new major release for breaking API changes. The version shows in the app and in `GET /health`.

## Hotfixes

1. Branch off the release branch (for example `fix/1.2-login`), and open a pull request into `release/1.2`.
2. Merging it tags the next patch version (`v1.2.1`) and deploys it to production.
3. Cherry-pick the fix into `main` in a separate pull request, unless `main` has already fixed it differently.

Only fixes go onto a release branch. Features always wait for the next release.

## Environments

Staging and production both run on the same VPS, as separate Docker Compose projects. Each has its own Redis, so a staging session never shows up in production.
