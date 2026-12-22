# Deploy & Live-Verifikation Mobile-Layout (Item #125) — 2026-12-22

## Git

- **PR:** https://github.com/steimerbyte/omp-web/pull/7 (self-merged,
  `state: MERGED`, `mergedAt: 2026-12-22T12:57:08Z`).
- **Feature-Commit:** `817ad4e2124600bcfe26cf782d1ec067674f20d6`
  (`fix(mobile): put sidebar toggle first in topbar and fix mobile layout`),
  Basis `d79825439ccddcb6c8cca60447b44d201f5df6f8`.
- **Merge-Commit / Prod-SHA:**
  `1e0dab530d3e79e3bf9ab3a04c17d0c6f70cff9a`.

## Deploy LXC 101 (`agent-pc`)

- **Route:** `ssh pve` → `pct push 101` / `pct exec 101` (kein direkter SSH auf
  `agent-pc`).
- **Bundle:** `git bundle create /tmp/mobile-layout-deploy.bundle
  d79825439ccddcb6c8cca60447b44d201f5df6f8..refs/heads/main`, nach pve und
  in Container 101 kopiert.
- **Vorher:** HEAD `d79825439ccddcb6c8cca60447b44d201f5df6f8`; `.next` nach
  `/home/pi/omp-web-next-prev-d798254` verschoben (Backup vorhanden).
- **Ablauf als `pi` in `/home/pi/omp-web`:**
  `git fetch /tmp/mobile-layout-deploy.bundle refs/heads/main:refs/heads/deploy-mobile-layout`,
  `git checkout --detach 1e0dab530d3e79e3bf9ab3a04c17d0c6f70cff9a`,
  vorher `omp-web-healthcheck.timer` und `omp-web.service` gestoppt, dann Build:
  `PATH=/home/pi/.bun/bin:$PATH flock -w 900 /tmp/omp-global-build.lock -c
  'taskset -c 5,6 env UV_THREADPOOL_SIZE=2 RAYON_NUM_THREADS=2
  CARGO_BUILD_JOBS=2 bun run build'` → Exit 0 (92 s inkl. SSH,
  Log `/home/pi/omp-web-backups/build-mobile-layout.log`),
  `git checkout -- tsconfig.json`, `git status --short` leer.
- **Prod-BUILD_ID:** `N9hQE_fzllOWaNSOL3XFk` (derselbe Commit wie der lokale
  Build `VJJQEN-uEbpxH1kwsxeRW`; Next vergibt BUILD_IDs pro Build).
- **Dienste:** `omp-web.service` active, `MainPID=65240`, `NRestarts=0`;
  `omp-web-healthcheck.timer` active; einmaliger
  `systemctl start omp-web-healthcheck.service`:
  `Result=success`, `ExecMainStatus=0`; Journal `Finished omp-web-healthcheck.service`.

## Live-Check `https://omp.steimercloud.xyz`

Gemessen von außen nach dem Deploy:

| Prüfung | Ergebnis |
|---|---|
| `GET https://omp.steimercloud.xyz/` | `302` → `https://omp.steimercloud.xyz/login`, `ssl_verify_result=0` |
| `GET https://omp.steimercloud.xyz/login` | `200`, 12.962 B, `ssl_verify_result=0`, HSTS `max-age=63072000;includeSubDomains; preload`, `x-content-type-options: nosniff` |
| `GET http://omp.steimercloud.xyz/login` | `301` → `https://omp.steimercloud.xyz/login` |
| Static-Assets (CSS/JS) | Live-SHA256 identisch mit Container `.next`: CSS `2f46e0db0d4a3aed` = `3b6df25a…`, `4fa13fbfe0dc0f2b` = `9825e70d…`, `d9c99ab9ca0abc82` = `a7dc9a3c…`; Chunk `18938-64e0178046b0de91.js` = `62df53ae…`; `app/layout-0e8c820b0edc69f9.js` = `3c6b7b31…` |
| App-Chunk (Sidebar-Fix) | `/_next/static/chunks/app/page-fb8715a77ae310da.js` Live-SHA256 `b40a5048baadc306c21d9cd2e8d8c85f6eb1da5ced95b0b7275889b9324d6d3b` = Container; enthält `data-mobile-sidebar-trigger` (1 Treffer) |
| Container-HEAD | `1e0dab530d3e79e3bf9ab3a04c17d0c6f70cff9a` |

Authentifizierter Live-Klickpfad wurde nicht zusätzlich geprüft (keine
Zugangsdaten in diesem Lauf verwendet); die Mobile-Interaktion ist gegen den
identischen Build-Inhalt (Asset-Hash-Gleichheit) im QA-Audit belegt. Keine
Zugangsdaten oder Tokens in diesem Dokument.

## Rollback LXC 101

Als `pi` in `/home/pi/omp-web` (bzw. via `pct exec 101`):

```bash
systemctl stop omp-web-healthcheck.timer omp-web
cd /home/pi/omp-web
git checkout --detach d79825439ccddcb6c8cca60447b44d201f5df6f8
mv .next /home/pi/omp-web-next-failed-mobile-layout
mv /home/pi/omp-web-next-prev-d798254 .next
systemctl start omp-web omp-web-healthcheck.timer
systemctl start omp-web-healthcheck.service
```

Das Backup `/home/pi/omp-web-next-prev-d798254` bleibt bis zur Abnahme liegen.
