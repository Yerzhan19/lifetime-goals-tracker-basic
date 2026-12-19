# Life Time Goals Tracker — Basic

A standalone, single-page version of the Glass Ball goals tracker. It runs entirely in the
browser and stores an **encrypted vault** in `localStorage`; there is no backend, account, sync
server, or analytics.

This repository is intentionally separate from the private, PocketBase-backed full app. Do not
copy user data, tokens, or private configuration into this public repository.

## What it does

- Up to five glass balls (life areas) with health thresholds (warning 60%, critical 30%).
- Goals with manual 0–100 progress and optional weights.
- Daily habits per goal with today's check-ins, streaks, and 30-day completion rates.
- Ball health: weighted goal progress when any weights are set, otherwise the average 30-day
  habit completion rate, otherwise plain average goal progress.
- Encrypted backup download and encrypted restore.
- Local nickname that labels the on-device profile; it is **not** a login or identity.

## Run locally

```sh
npm install
npm run dev
```

Open the URL Vite prints (the app is served under `/lifetime-goals-tracker-basic/`).

```sh
npm run build    # type-check + production bundle
npm run preview  # serve the production build locally
```

## Security model

- Passphrase → PBKDF2-SHA-256, 600,000 iterations, random 16-byte salt → non-extractable
  AES-GCM 256-bit key.
- Payload → JSON → AES-GCM with a fresh random 12-byte IV on every save.
- Only the encrypted envelope is persisted:

  ```json
  {
    "version": 1,
    "kdf": { "name": "PBKDF2", "hash": "SHA-256", "iterations": 600000, "salt": "…" },
    "cipher": { "name": "AES-GCM", "iv": "…" },
    "data": "…base64 ciphertext…"
  }
  ```

- The derived key lives only in memory. Reloading the page or pressing **Lock** clears it.
- The passphrase is never stored, so **there is no recovery**. If it is lost, the vault cannot be
  decrypted by anyone, including the repository owner.
- Clearing site data deletes the local vault. Keep an encrypted backup file and its passphrase.

## Backup and restore

- **Backup → Download backup** saves `lifetime-goals-backup-YYYY-MM-DD.ltgt.json`. It is
  ciphertext and safe to store in cloud drives; it is useless without its passphrase.
- **Backup → Restore** requires the backup's own passphrase and **replaces** the vault in the
  current browser. This is also how data moves between devices, since there is no sync backend.

## Deploy to GitHub Pages

1. Create a public repository named `lifetime-goals-tracker-basic` (the Vite `base` in
   `vite.config.ts` assumes this name; update it if the repository differs).
2. Push this project with `main` as the default branch.
3. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
4. The included workflow (`.github/workflows/deploy.yml`) builds and deploys on every push to
   `main`.

The workflow downloads the commit tarball instead of using `actions/checkout`, because that
action does not yet support repositories using the SHA-256 object format (actions/checkout#1843).

**One-time manual step:** GitHub Pages must be enabled by a repository admin. The default
`GITHUB_TOKEN` cannot create the Pages site (`Resource not accessible by integration`). Open
**Settings → Pages**, set **Source** to **GitHub Actions**, then re-run the workflow. The workflow
checks for this and fails with an explicit instruction until it is done.

## Limitations

- Data belongs to one browser profile; cross-device use requires encrypted export/import.
- No password reset, account recovery, or server-side sync.
- No scheduled reminders or notification rules in this basic version; the full private app has
  those features.
- This is a static site: never place secrets or user data in the repository, and never use a
  build-time GitHub secret as a client-side encryption key.
