# Item #125 — omp-web mobile layouts + sidebar toggle top-left

## Result
Implemented, tested, merged, deployed to LXC 101 and live-verified on
`https://omp.steimercloud.xyz`. PR #7 merged on 2026-12-22; merge commit
`1e0dab530d3e79e3bf9ab3a04c17d0c6f70cff9a` (feature commit `817ad4e`).
Follow-up docs commit `46f7918` records DEPLOY.md on main.

## What changed
- Mobile topbar: sidebar toggle is the first control at the top-left, 44×44 px
  hit area (`44px` touch target), `aria-controls="session-sidebar"`, dynamic
  `aria-label` and `aria-expanded` matching open/closed state; drawer closes via
  the same trigger with matching icon/label. No duplicate sidebar icons or
  overlap with drag handle/title/theme/language/menu controls. Nav trigger stays
  beside it; title truncates safely.
- Dialog layers: modal dialogs at z-index 260 and date/time pickers at 270
  (above topbar 210, below row menus 300); verified on project confirm/new,
  calendar event, date/time picker, scheduled task, newsletter, subagent panel.
- Mobile overflow and touch targets: project priority filter strip scrolls with
  fade indicators (measured scroll widths 398/320 and 398/350 at 360/390 px);
  settings choice controls, wrapped scope tabs and 44 px targets; skills,
  plugins docs link, CwdPicker and model-role rows no longer overflow; settings
  header path truncates instead of clipping.
- Tests updated/added (AppShell mobile topbar + sidebar mode, DialogFocus,
  MobilePwaLayout, ProjectCard path order, dialog tests, model roles, etc.).
- No backend/API/auth/package changes; Noctalia 1:1 tokens/buttons (#124),
  calendar color dots and project priority dots (#122/#123) and desktop layout
  preserved.

## Gates (after last code change)
- `bun run typecheck`: exit 0 (23 s).
- `bun run lint`: exit 0 (50 s; 0 errors, 246 warnings).
- `bun scripts/test-gate.mjs` with `OMP_TEST_PARALLEL=2`: **3718 pass / 3 skip
  / 0 fail**, 435 files; coverage 4961/5519 (89.9 %); exit 1 only because of
  pre-existing coverage-ratchet debt in untouched `lib/system-resources.ts`
  (1 → 2 uncovered functions, Intel iGPU probe branch on this host; baseline
  expected 17/18, deterministic 16/18). Under default 8× parallel additionally
  `bin/runtime.js` reports 0 → 8 from Bun's lcov summation across two workers;
  with `OMP_TEST_PARALLEL=2` it is 0 violations. Neither file was modified.
- Isolated build (`OMP_WEB_DIST_DIR=.next-mobile-layout`, under global lock,
  `taskset -c 5,6`, 2-thread caps): exit 0 (71.35 s), Next.js 16.2.12 webpack,
  local `BUILD_ID VJJQEN-uEbpxH1kwsxeRW`; `tsconfig.json` reverted.
- Visual QA in Chromium (360×800 and 390×844; Dark/Light; Chat, Projects,
  Calendar month/agenda/sheet/dialog, Settings, Login, Sidebar open/closed):
  60 audit results, **0 errors**; topbar 52/52 44×44 with `first`, correct
  controls and `cornerDelta 0`, `overlaps []`; non-modal `hitSelf` 32/32; 24
  modal contexts intentionally covered; sidebar toggle open+close 16/16;
  Projects `expandedOpen/Closed` 4/4; Chat `toggleClosesFromTopbar` 4/4;
  Settings 21 labels 0 overflow/scroll/small targets; `.scrollContent`
  244/244 and 273/273; Login inputs 42 px inside 44 px wrappers; dialog layers
  260/270/1000; zero page/console errors.

## Evidence
`docs/evidence/2026-12-22-mobile-layout/` (129 files):
- `README.md`, `AUDIT.md`, `DEPLOY.md`;
- `before/` 39 files (35 PNG, 1 JSON, 3 text logs);
- `after/` 82 files (80 PNG, 1 JSON, 1 text log);
- `gates/` 5 logs (typecheck, lint, test-gate, test-gate-8x, build).
No secrets, cookies or tokens are present in the pack or reports.

## Deploy (LXC 101 via pve)
- Route: `ssh pve` → `pct push 101` / `pct exec 101`; no direct agent-pc SSH.
- Prior HEAD/BUILD: `d79825439ccddcb6c8cca60447b44d201f5df6f8`.
- `.next` backed up to `/home/pi/omp-web-next-prev-d798254`; bundle fetched;
  `git checkout --detach 1e0dab530d3e79e3bf9ab3a04c17d0c6f70cff9a`.
- Build as `pi` under `flock /tmp/omp-global-build.lock`, `taskset -c 5,6`,
  `UV_THREADPOOL_SIZE=2 RAYON_NUM_THREADS=2 CARGO_BUILD_JOBS=2`: exit 0
  (92 s incl. SSH; log `/home/pi/omp-web-backups/build-mobile-layout.log`);
  `tsconfig.json` reverted; working tree clean.
- Prod **BUILD_ID `N9hQE_fzllOWaNSOL3XFk`**, HEAD
  `1e0dab530d3e79e3bf9ab3a04c17d0c6f70cff9a`.
- `omp-web.service`: active, `MainPID=65240`, `NRestarts=0`;
  `omp-web-healthcheck.timer` active; healthcheck run:
  `Result=success`, `ExecMainStatus=0`.

## Live verification
- `GET https://omp.steimercloud.xyz/` → `302` to
  `https://omp.steimercloud.xyz/login`, TLS verify 0.
- `GET https://omp.steimercloud.xyz/login` → `200` (12,962 B), TLS verify 0,
  HSTS `max-age=63072000;includeSubDomains; preload`, nosniff.
- `GET http://omp.steimercloud.xyz/login` → `301` to HTTPS.
- Live static asset SHA-256 equals container `.next` for three CSS files, shared
  chunk `18938-...`, layout chunk, and app chunk
  `/_next/static/chunks/app/page-fb8715a77ae310da.js`
  (`b40a5048baadc306c21d9cd2e8d8c85f6eb1da5ced95b0b7275889b9324d6d3b`), which
  contains `data-mobile-sidebar-trigger` (1 match).
- Authenticated live click-through was not executed (no credentials used or
  available in this run); mobile interaction is proven on the identical build
  content by the Chromium QA audit and matching live asset hashes.

## Rollback
As `pi` in `/home/pi/omp-web` (via `pct exec 101`):
`systemctl stop omp-web-healthcheck.timer omp-web`; `git checkout --detach
d79825439ccddcb6c8cca60447b44d201f5df6f8`; move current `.next` aside; move
`/home/pi/omp-web-next-prev-d798254` back to `.next`; start `omp-web` and
`omp-web-healthcheck.timer`; run `systemctl start omp-web-healthcheck.service`
and confirm `status=0/SUCCESS`.

## Open points
- Coverage ratchet exit 1 is pre-existing debt in untouched files
  (`lib/system-resources.ts`, plus `bin/runtime.js` only under 8× coverage);
  not changed or baselined here.
- No authenticated live mobile click path was run; if the owner wants it,
  a browser session with existing admin login is required.
- No other unresolved blockers.
