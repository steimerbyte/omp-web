# omp-web - Development Notes

## Quick Start

```bash
bun install
bun run dev   # port 30141
```

Typecheck: `bun run typecheck`
Lint: `bun run lint`
Tests: `bun run test` (suite + gate), see [Testing](#testing)
**Never run `bun run build` during dev** — pollutes `.next/` and breaks `bun run dev`.
Exception: `bun run desktop:build` (via `scripts/stage-desktop.mjs`) is safe — it builds
into `src-tauri/server/.next` through `OMP_WEB_DIST_DIR` and never touches the dev `.next/`.

### Everything runs on Bun

`@oh-my-pi/pi-*` is published as **TypeScript sources** and imports `bun:sqlite`,
so Node cannot load it at all (`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`).
The server half of omp-web therefore only runs on Bun; `bin/omp-web.js` finds a
Bun binary and re-executes `next start` through it.

Two consequences worth remembering:

- `next.config.ts` externalizes **every** `@oh-my-pi/*` request as an ESM
  `import`, not `commonjs`. The SDK's `exports` map declares only an `import`
  condition, so a `require()` of it cannot resolve — that is what
  "Cannot find module '@oh-my-pi/pi-coding-agent'" during *Collecting page data*
  means. `serverExternalPackages` alone is not sufficient: it misses the SDK's
  own transitive entry points.
- `bun test`, not `node --test`. The test files are `node:test`-based and Bun
  runs them; Node cannot import the SDK the tests exercise.

## Testing

`bun run test` is the gate: the suite at `--parallel=8 --timeout=30000`, then
coverage, then `scripts/test-coverage-gate.mjs`. `bun run test:fast` skips
coverage for the inner loop; `bun run verify` (typecheck, then the gate) must
pass before a commit. Details and troubleshooting: `docs/testing.md`.

- **Every new function needs a test.** The gate ratchets per file on `FNF`/`FNH`
  from `coverage/lcov.info`: one more function without a caller raises
  `uncovered` and fails. A new source file that no test imports fails outright.
- **Measure one area** with
  `node scripts/coverage-functions.mjs --missing lib/foo.ts coverage` — one line
  per file, `found hit uncovered file`, from the last gate run.
- **A baseline exception needs a reason** (`reason` + `since` in
  `.test-baseline.json`) and is never for a red test. Both blocks only shrink:
  once a test reaches the file, the gate demands the entry be deleted.
  `bun run test:baseline` rewrites the machine-owned `coverage` block and adds
  unknown `unreachable` entries as `TODO` so they show up in the diff.
- **No `.only`, no silent skip.** `test.skip(`/`test.todo(` fail the gate, and so
  does `{ skip: <probe> }` without a string reason — write
  `{ skip: process.platform === "win32" && "POSIX file permissions" }`.
- **`mock.module` needs `--parallel`**: it is process-wide and cannot be undone,
  so `lib/http-dispatcher.unit.test.mjs` (`mock.module("undici")`) relies on one
  worker per file.

---

## Architecture

```
Browser                Next.js Server (Bun)        AgentSession (in-process)
  │                        │                               │
  ├─ GET /api/sessions ────▶ reads ~/.omp/agent/sessions/  │  ← filtered by owner, see below
  ├─ GET /api/sessions/[id] reads .jsonl file directly     │  ← filtered by owner, see below
  ├─ GET /api/agent/running ───────▶ running id snapshot   │  ← filtered by owner, see below
  │                        │                               │
  ├─ send message ─────────▶ POST /api/agent/[id]          │
  │                        │   startRpcSession() ─────────▶│ createAgentSession()
  │                        │   session.send(cmd) ─────────▶│ session.prompt()
  │                        │                               │
  ├─ SSE connect ──────────▶ GET /api/agent/[id]/events    │
  │                        │   session.onEvent() ◀─────────│ session.subscribe()
  │◀── data: {...} ─────────│                               │
```

**Session browsing** (read-only): reads `.jsonl` files through SDK helpers and
`lib/session-reader.ts` — no AgentSession created.
**Sending a message**: `startRpcSession()` in `lib/rpc-manager.ts` creates an
AgentSession in-process.

---

## File Map

```
app/api/
  sessions/route.ts               GET  list all sessions
  sessions/[id]/route.ts          GET/PATCH/DELETE session
  sessions/[id]/context/route.ts  GET ?leafId= — context for a specific leaf
  sessions/[id]/export/route.ts   GET exported HTML for a session
  sessions/search/route.ts        GET ?q= — sessions by transcript content (bounded)
  agent/new/route.ts              POST { cwd, message, toolNames?, provider?, modelId? }
  agent/[id]/route.ts             GET state (`running` = isRunning()) | POST any command
  agent/[id]/events/route.ts      GET SSE stream
  agent/running/route.ts          GET currently-running session ids
  agent/running/events/route.ts   GET SSE stream of currently-running session ids
  stats/route.ts                  GET stats payload, admin-only, range validation
  auth/all-providers/route.ts     GET API-key provider list
  auth/api-key/[provider]/route.ts GET/POST/DELETE provider API key status/storage
  auth/login/[provider]/route.ts  GET OAuth/device-code SSE | POST manual code
  auth/logout/[provider]/route.ts POST OAuth logout
  auth/providers/route.ts         GET OAuth provider list
  calendar/route.ts               GET/POST the account's calendar events
  calendar/[id]/route.ts          PATCH/DELETE one calendar event
  calendar/events/route.ts        GET SSE stream of calendar changes
  cwd/validate/route.ts           POST validate/select a cwd
  default-cwd/route.ts            POST create ~/omp-cwd-YYYYMMDD
  files/[...path]/route.ts        GET file contents for viewer
  home/route.ts                   GET user home directory
  model-roles/route.ts            GET/PUT omp's modelRoles record
  models/route.ts                 GET { models, modelList, defaultModel, roles }
  models-config/route.ts          GET/PUT — read/write ~/.omp/agent/models.yml
  models-config/catalog/route.ts  GET models.dev pricing presets
  models-config/discover/route.ts POST fetch a configured provider's upstream model list
  models-config/test/route.ts     POST test a configured model/provider
  newsletters/route.ts            GET/POST the account's newsletters
  newsletters/[id]/route.ts       PATCH/DELETE one newsletter
  newsletters/[id]/run/route.ts   POST start a run now
  plugins/route.ts                GET/POST omp plugin management
  projects/route.ts               GET/PUT/POST the projects dashboard registry
  projects/sizes/route.ts         GET the folder sizes (the cheap poll)
  projects/[...root]/route.ts     GET/DELETE one project
  quick-phrases/route.ts          GET/PUT the account's composer phrase list
  skills/route.ts                 GET/PATCH loaded skills and disable-model-invocation
  skills/install/route.ts         POST install skills through npx skills add
  web-access/route.ts             GET/PUT the password lock (settings -> Access)
  web-access/recovery/route.ts    POST recovery code request/redeem (unauthenticated)
  worktrees/route.ts              GET/POST/DELETE git worktrees

lib/
  agent-client.ts      typed fetch helper for /api/agent commands
  auto-name-result.ts  typed outcome of POST /api/sessions/[id]/auto-name (a skip is not an error)
  chat-collapse.ts     the collapse rule for old transcript output (pure)
  draft-store.ts       local draft persistence helpers
  file-access.ts       allowed file roots for /api/files and worktrees
  file-actions-tree.ts bounded async tree inspect/copy for /api/file-actions
  file-paths.ts        client/server path encoding helpers
  markdown.ts          shared markdown helpers
  model-roles.ts       omp's model roles, read/written for the browser
  model-scope.ts       enabledModels resolution shared by UI and startup
  npx.ts               npx runner used by skill install
  omp-runtime.ts       shared Settings + AuthStorage + ModelRegistry
  omp-types.ts         structural view of omp's AgentSession
  project-size.ts      du -sb for one or many folders, bounded in parallel
  project-size-poll.ts the rule of the size poll (interval, limit, end)
  project-trust.ts     gates a project's executable resources
  projects-guards.ts   the shared identity guard of the projects routes
  projects-schema.ts   the shape of the projects registry and its validation
  projects-sizes.ts    the background size measurement and its in-flight lock
  projects-store.ts    the per-account registry file
  rpc-manager.ts       AgentSessionWrapper + registry + startRpcSession
  session-run-budget.ts per-run request and wall-clock budget
  session-reader.ts    session listing + path cache + buildSessionContext adapter
  session-search.ts    transcript full-text search: streamed lines, byte/time/session caps
  session-system-prompt.ts  SYSTEM.md / APPEND_SYSTEM.md resolution per session cwd
  session-title.ts     thin wrapper over omp's own title generator
  stats.ts             stats data service: cache + single-flight sync
  subagent-groups.ts   pure panel grouping: isSubagentActive, groupSubagentRows
  tool-presets.ts      PRESET_NONE/DEFAULT/FULL + getPresetFromTools()
  vibe-mode.ts         VibeModeController — `/vibe` on the SDK's public API
  calendar.ts          the calendar domain: event shape, German date rules, holidays
  calendar-store.ts    the per-account calendar file
  calendar-tool.ts     the calendar_read / calendar_write agent tools
  newsletter.ts        the newsletter domain: row shape, issue shape, validation
  newsletter-store.ts  the per-account newsletter file
  newsletter-tool.ts   the newsletter_write agent tool
  schedule-editor.ts   the shared cron editor fields (minute/hour/weekday)
  types.ts             shared TypeScript types
  normalize.ts         normalizeToolCalls() — field name mismatch between file format and our types
  worktree.ts          project/worktree resolution and git worktree operations

components/
  AccessConfig.tsx    password lock panel inside the settings modal
  AppShell.tsx        layout + URL state + tab management
  SessionSidebar.tsx  session tree + FileExplorer
  ChatWindow.tsx      chat composition + completion sound wrapper
  CollapsibleMessage.tsx one-line fold for an old chat output
  ChatInput.tsx       input bar + model/role/thinking/tools/compact controls
  MessageView.tsx     renders one message; vibe_* results get a screen wall
  SubagentPanel.tsx   live subagent workers + the composer-row entry point
  StatsView.tsx       stats page: KPIs, inline SVG, tables, 403/empty/error
  BranchNavigator.tsx in-session branch switcher
  ChatMinimap.tsx     scroll minimap alongside the message list
  MarkdownBody.tsx    markdown renderer
  CodeHighlighterLazy.tsx the only door to react-syntax-highlighter (a direct import costs 102 ms of Prism grammar registration per boot, measured 2026-11-07)
  ModelsConfig.tsx    modal for providers/auth (opened from sidebar bottom)
  ModelRolesPanel.tsx per-role model assignment inside that modal
  NewsletterView.tsx  the newsletter dashboard: latest issue, history, dialog
  PluginsConfig.tsx   modal for installed omp plugins
  SkillsConfig.tsx    modal for loaded/search/installable skills
  FileExplorer.tsx    file tree inside sidebar
  FileIcons.tsx       file icon helpers
  FileViewer.tsx      file content in a tab
  TabBar.tsx          tab bar (Chat + open file tabs)
  CalendarView.tsx    the calendar (month/week/day)
  calendar/
    calendar-model.ts     where an event sits on screen; presentation only
    CalendarEventDialog.tsx  create/edit dialog for one event
    DayEventsSheet.tsx    the day overview: every event of a day + the create CTA

hooks/
  useAgentSession.ts  messages + streaming + SSE + fork/navigate/reconciliation logic
  useAudio.ts         completion sound + browser AudioContext unlock
  useDragDrop.ts      shared drag/drop state
  useIsMobile.ts      responsive breakpoint hook
  useNewsletters.ts   newsletters: load, write, 10 s visible-tab poll
  useSessionContentSearch.ts  transcript search: 300 ms debounce, abort + generation guard
  useProjectSizes.ts  React binding for the size poll
  useStats.ts         stats fetch + bounded syncing poll + range state
  useTheme.ts         theme state
```

---

## Key Design Decisions & Traps

### AgentSession lifecycle (`lib/rpc-manager.ts`)
- One `AgentSessionWrapper` per session id, keyed in `globalThis.__ompSessions`
- `globalThis` survives Next.js hot-reload; plain module-level Map does not
- Idle timeout: 10 minutes. Concurrent `startRpcSession()` calls share a single start Promise (`globalThis.__ompStartLocks`)
- `send(command, callerIdentity)` takes the **caller's** identity per dispatch;
  `/api/agent/[id]` passes it from the proxy headers (never the body). A live
  wrapper can be addressed by any account `requireSessionAccess` admits, so the
  identity must not be a field: two interleaved calls would let the second
  call's identity decide the first one's gate. `execute_slash_command` gates on
  that caller. `/mcp add|remove|rm` and `/ssh add|remove|rm` are refused only
  when the effective scope is `user` — the default and `--scope project` are
  allowed for a tenant, and an unparseable scope is treated as `user`
  (fail-closed). `/mcp enable|disable|reauth`, the writing `/marketplace` verbs
  and `/plugin(s) enable|disable` are always refused for a tenant. Read-only
  verbs stay. The builtins still resolve `getAgentDir()` from process state,
  which is why the gate exists.
- Each prompt run has a budget (`lib/session-run-budget.ts`): 400 model requests,
  counted from `turn_start`, and 45 minutes wall clock. On exhaustion the wrapper
  emits one `prompt_error` and aborts through the browser's `abort` path. A steer
  shares the active run; a `/goal` continuation starts a fresh run budget but
  shares a second **goal-lifetime** budget (same limits) that continuations do
  not reset. `/goal resume` starts a fresh goal budget. The notices differ:
  `Run stopped after …` vs. `Goal paused after … for this goal. Send /goal resume
  to continue with a fresh budget.` An in-turn provider re-sample does not emit
  a second `turn_start`, so retries are undercounted; the wall clock still
  bounds them. Do not count requests anywhere else, or the numbers drift.
- `POST /api/agent/[id]` and `POST /api/agent/new` read their body through
  `readJsonBodyWithinLimit()` (30 MiB of bytes **actually read**, chunked
  included) and answer the existing `prompt_rejected` 413. The proxy's
  `proxyClientMaxBodySize` is not that limit: Next ends the cloned body silently,
  so a route that relies on it truncates instead of refusing. Known limit: the
  reader keeps the chunks plus the parsed Blob, about twice the body in memory
  (30 MiB in, ~60 MiB held per concurrent request).
- Extensions are bound with omp's own `initializeExtensions()` from
  `@oh-my-pi/pi-coding-agent/modes/runtime-init` — the same wiring `omp --mode rpc`
  uses — with a browser-backed `ExtensionUIContext` layered on top. Do not
  reimplement the action set; a mismatch shows up as extensions silently doing
  nothing.

### Every root has its own agent id
`createAgentSession` registers every root in one **process-global**
`AgentRegistry` under `options.agentId ?? options.parentTaskPrefix ??
MAIN_AGENT_ID` (`node_modules/@oh-my-pi/pi-coding-agent/src/sdk.ts:2363`), and
`register()` is last-wins. omp-web runs many roots in one process, so it passes
`agentId: rootAgentId(sessionId)` (`lib/rpc-manager.ts`, helper next to
`normalizeRpcCwd`) and a second root can no longer overwrite the first. Parent
and child links still use the real `parentAgentId`; the vibe owner scope now
keys by the parent's own session id and its unique agent id
(`src/vibe/runtime.ts`), so two roots' vibe workers no longer share "Main".
Residuals: the SDK's own `agent://Main` prose now fails
loudly ("Unknown agent") instead of silently routing to another project's root,
and disk-restored subagent refs whose `parentId` is literally `"Main"` no longer
link.

### One runtime, many requests (`lib/omp-runtime.ts`)
omp's CLI builds `Settings` + `AuthStorage` + `ModelRegistry` once per process.
omp-web does the same and caches them on `globalThis`; a second `AuthStorage`
would open a second SQLite handle on `~/.omp/agent/agent.db` and split
`credential_disabled` events. Per-project settings come from
`settings.cloneForCwd(cwd)`, never from a second `Settings.init()`.

Anything that mutates credentials or `models.yml` must call
`invalidateOmpRuntime()` as well as `invalidateModelsCache()`.

### Model roles are the model selector
omp assigns a model per scope of work (`default`, `smol`, `slow`, `vision`,
`plan`, `designer`, `commit`, `tiny`, `task`, `advisor`), stored in the
`modelRoles` record in `config.yml`. `lib/model-roles.ts` reads and writes that
record; `GET /api/models` ships the resolved table so `ChatInput` can list roles
above the flat model list, and `set_role_model` switches the session **and
records the role** so the transcript matches what `/model` writes in the TUI.

An explicit model pick in the browser is persisted as `modelRoles.default`
(`lib/startup-preferences.ts`), which is the same slot the TUI writes.

**The displayed model is the live one, not the file's.** The composer prefers
the session's live value (`state.model` from `get_state`) over the file-based
`context.model`. The reader builds `context.model` from `models.default` in the
session file, and the SDK stores a role-scoped `model_change` under its role
without also moving it to `models.default` — so after a role switch and a
reload the file-based value still names the model you left. The live value is
adopted in `loadSession`'s `includeState` branch, and only while no model
switch is in flight (`modelSwitchQueueRef.current.inFlight === null`): a switch
the user just triggered is the optimistic value, and the poll must not overwrite
it with the server's older answer.

`currentModelOverride` is therefore the **only** carrier of the displayed
model, and `loadSession` must never reset it — not on the file half, not on the
state half. `get_state` is the one writer, guarded by that in-flight check; the
other writer is the confirmed switch itself. Resetting from `context.model`
looks harmless because both name a model, and it is exactly how `/vibe off`
flashed the old default model after a role switch. The same reason is why
`/vibe` loads with `includeState`: the context meter is served by the live
session too, and a file-only load leaves it describing the old one.

### Fork must destroy the wrapper immediately
`AgentSession.fork()` **mutates the wrapper's inner state in-place** — after fork, `inner.sessionId` is the *new* session's id. If the wrapper stays alive in the registry under the old id, the next request gets the already-forked state and subsequent forks produce a corrupt `parentSession` chain.

**Fix**: `send("fork")` captures `newSessionId`, then calls `this.destroy()` before returning. The next request for the original session reloads a clean AgentSession from the original file.

### Two kinds of branching — don't confuse them
- **Fork** (Fork button on user message): creates a new independent `.jsonl` file. Shown as a child in the sidebar tree via `parentSession` header field.
- **In-session branch** (Continue button / BranchNavigator): calls `navigate_tree` within the same file. Multiple entries share the same `parentId`. Switching between them calls `/api/sessions/[id]/context?leafId=`.

### Session files can be fully rewritten
`parentSession` in the header is **display metadata only** — has zero effect on chat content. Safe to `writeFileSync` the entire file (omp does this itself during migrations). Used when cascade-reparenting children on delete.

### `SessionManager.open()` is async
Every omp `SessionManager.open()` / `forkFrom()` / `continueRecent()` returns a
Promise, and `setSessionName()` / `newSession()` / `flush()` do too. Forgetting
an `await` yields `Property 'getEntries' does not exist on type 'Promise<…>'`.

### Transcript ordering follows omp, not the LLM context
`buildSessionContext()` in `lib/session-reader.ts` mirrors omp's live-chat
transcript (`{ transcript: true, collapseCompactedHistory: true }`): history
replaced by the latest compaction is elided, and the summary renders **at the
chronological compaction point** — after the kept messages, before the
post-compaction turns. It is not the LLM context, where the summary comes first.
`entryIds` is a parallel array to `messages` and is walked locally because omp's
`buildSessionContext` does not return entry ids.

### Chat titles are automatic once on the first prompt, the button is the fallback
`lib/rpc-manager.ts` (`maybeAutoTitle`, called fire-and-forget from the `prompt`
case of `AgentSessionWrapper.send`) titles a fresh session from its opening
prompt. The prompt text goes in as `generateSessionTitle`'s `fallbackSource`,
because omp persists the user message only on `message_end` — right after
`prompt()` the context is still empty; the context's own first message always
wins when it exists, so a reopened session is titled from its real first turn.
The attempt is latched in memory **before the first await**: one per wrapper,
never retried after a decline. It returns early when the session already has a
name, writes with source `"auto"`, and swallows a `false` from `setSessionName`
(renamed meanwhile). A steer/follow-up is not an opener and is never titled.
No SSE frame: the sidebar reloads on `agent_end`, and the title normally lands
before the first turn ends.

`lib/session-title.ts` takes the first operator turn whose text passes omp's
`isLowSignalTitleInput`, else the compaction summary, else the raw first user
turn. omp's own retry waits for the next user message, which the automatic
attempt does not get, so when the opener yields nothing the module retries once
with the SDK's own `buildReplanTitleContext(messages)` — only when the context
has messages, i.e. on the button and on a reopened session; a brand-new
session's first prompt has none and is declined outright. Measured on the prod
host, that retry recovered 18 of 19 sessions the tiny model and the session's
own model had both declined (2026-11-12). Every source is capped at 2000
characters: a full 15 749 B summary produced `null`/`"<chat>"`, its head a title
in ~200 ms (measured 2026-11-12).
Every generated title carries exactly one leading emoji: `withSingleEmoji`
keeps the model's own first emoji (a ZWJ family or a flag counts as one), else
picks one from the ordered `TITLE_EMOJI_RULES` keyword table, else `💬`. The
80-character cap includes the emoji and its space; a title that is only emoji
is still a decline. The rename route (`PATCH /api/sessions/[id]`) does not use
the helper, so user-typed names stay verbatim.
The auto-name button (`POST /api/sessions/[id]/auto-name`) remains the manual
fallback for declined and old sessions; it writes `"user"` — `setSessionName`
refuses `"auto"` once the user renamed the session, and the route reports that
refusal as 409. A title answer that is markup (`<chat>`, `<title/>`) or a
sentinel is a decline, because omp's parser counts markup as a successful title
and would otherwise never reach its fallback model (5 of 109 real sessions on
the prod host answered `<chat>`, measured 2026-11-12).

### Old chat output collapses to one line

Every collapsible output — final answer, standalone assistant message, visible
`custom` message, `bashExecution` — goes through
`components/CollapsibleMessage.tsx`. Its `children` are mounted **only while the
row is open**, which is the whole point: a closed row costs no markdown, no
diff and no tool card in the DOM. The rule lives in `lib/chat-collapse.ts`
(`COLLAPSE_AFTER_OUTPUTS = 3`, `COLLAPSE_AFTER_MS = 5 * 60_000`): the three
newest outputs of the whole rendered list stay open — live tail included, so a
long run shows the current step and the two before it — while the streaming
bubble and user messages never collapse. The newest **foldable row of the
transcript** is never closed, whichever kind it is: the last output card stays
open by `outputsAfter === 0`, the last `ProcessDetailsGroup` by
`shouldCollapseProcessGroup`, independently of count and age, so no session can
end as a wall of closed rows. A click wins in both directions for the session
(`outputOverrides` in `ChatWindow.tsx`). `outputsAfter` is counted over
collapsible cards only, so a turn full of tool calls inside a
`ProcessDetailsGroup` takes no slot; `foldableAfter` counts both kinds and only
names the newest row. `ProcessDetailsGroup` starts collapsed as soon as a newer
foldable row exists, a turn that ended without a final answer included: its
children are the expensive part (in a measured 7.5 MB session, 8 expanded groups
were 88 % of the first view's DOM nodes), and a historical turn is one click
away. That also means the group of a turn without a final answer must open once
nothing newer follows — collapsed, it was the only trace of the turn, and a
session whose last run aborted showed nothing at all. The running turn is
unaffected because the live tail renders ungrouped.
`isCollapsibleOutput` excludes `toolResult` because `MessageView` renders those
inline and returns `null` standalone. The age rule reads a 60 s clock that
stands still while auto-follow is paused, so no card collapses above the
viewport while the user reads; new output below still collapses by count, and
the browser's scroll anchoring covers the height change — do not add a second
scroll model next to `captureScrollDistance`/`restoreScrollTop`. Do not reach
for `content-visibility` on the rows either: measured, it cut relayout from
246.6 ms to 1 ms but shrank `scrollHeight` from 155,567 px to 47,500 px with
bare intrinsic sizing, which breaks the minimap, the scrollbar and jump targets.
Every per-row formatter on this path runs once per output on every render —
measured 199x per render in the 7.5 MB session, where `toLocaleTimeString` cost
6.3 of a 13.8 ms re-render (Chromium 149, 2026-11-07) — so formatters are
module-level instances (`TIME_FORMAT` in `CollapsibleMessage.tsx`) and
`toLocaleTimeString` is banned there.

### ToolCall field normalization
omp stores toolCall blocks as `{type:"toolCall", id, name, arguments}` but `ToolCallContent` uses `{toolCallId, toolName, input}`. `normalizeToolCalls()` in `lib/normalize.ts` handles this — called in both `session-reader.ts` (file load) and `ChatWindow.handleAgentEvent()` (streaming).

### MCP tools are named `mcp__<server>_<tool>`, and often arrive as an `xd://` write
MCP tools register as `mcp__<server>_<tool>` (`createMCPToolName` in the SDK), but with `tools.xdev` on (the default) a discoverable MCP tool is mounted under `xd://` instead of the top-level schema, so the model reaches it as `write xd://mcp__<server>_<tool>` and the transcript holds a `write` toolCall whose `input.path` is the device URL. `lib/tool-names.ts` (`isMCPToolName`, `xdDeviceName`, `toolDisplayName`) resolves both shapes; `getToolIconKind` in `MessageView.tsx` draws them with the violet wrench (`var(--violet)`), while any other `xd://` device keeps its transport icon and is merely labelled with the device name. `lib/turn-written-files.ts` skips `xd://` paths: such a write runs a tool and touches no file.

### New session tool preset
Tool names are passed at session creation (`POST /api/agent/new` → `toolNames[]`). For existing sessions, the active preset is inferred on mount via `get_tools` → `getPresetFromTools()`. When tools are fully disabled (`toolNames = []`), `rpc-manager.ts` passes `toolNames: []` with `restrictToolNames: true` and forces `agent.state.systemPrompt = []` after startup and reloads.

### `/vibe` is TUI-only, so omp-web reproduces it (`lib/vibe-mode.ts`)

`/vibe` has only `handleTui` in omp (`builtin-modes.ts`). The ACP dispatcher
(`executeAcpBuiltinSlashCommand`) runs nothing but commands with a text-mode
`handle` and answers `false` for the rest, so a `/vibe` sent as chat text would
reach the model as plain prose. The browser therefore sends it as a command —
`{ "type": "vibe", "args": "<rest>" }` on the existing `POST /api/agent/[id]`,
`case "vibe"` in `lib/rpc-manager.ts` — and `VibeModeController` in
`lib/vibe-mode.ts` reproduces the transition on the SDK's **public** session
API. The worker registry is the SDK's own (`VibeSessionRegistry` from
`@oh-my-pi/pi-coding-agent/vibe/runtime`), so the browser drives the same state
the TUI does — and a restart re-attaches to workers through `rehydrate`, which
reads the `vibe-session-lifecycle` custom entries the registry writes into the
session file. The SDK is not patched and not forked.

The palette entry needs two halves: `BUILTIN_SLASH_COMMANDS` in
`components/ChatInput.tsx` offers `/vibe` even before the server advertises
anything, and `BROWSER_NATIVE_SLASH_COMMANDS` in `lib/rpc-manager.ts` names the
commands the browser answers itself (`fork`, `goal`, `vibe`), which
`getAvailableSlashCommands` adds to the discovered list and the existing
`get_commands` ships. A command offered by only one half is either invisible or
forwarded to the model.

**Both submit paths ask the handler, and `BUILTIN_SLASH_COMMANDS` is only a
label.** `handleSend` and the streaming path (`sendQueued`, Enter during a
turn) both call `runBuiltinCommand`; the streaming one is where a slash command
used to slip past the handler and be sent as a steer prompt, so the command ran
nowhere and the transcript gained a user message that read like a command. The
gate is the `switch` in `handleBuiltinSlashCommand` (`hooks/useAgentSession.ts`),
not the list — the list decides what the palette shows. Only the command's own
returned `prompt` may be sent with the turn's streaming behavior; everything
else is consumed. An unknown slash command must fail loudly
(`Unknown command: /…`), because forwarding it as prose makes it look executed
and leaves the user waiting for a mode that never turned on; the text stays in
the input field so it can be fixed.

`parseVibeCommand` splits `/vibe [on|off|status] [task]`: no argument toggles,
and `on`/`start`/`enter`, `off`/`exit`/`stop` and `status` act. Anything else
is the task that starts the mode — the lookup is a `hasOwnProperty` check, so a
task beginning with `constructor` is still a task and not a command.

The plan/goal conflict gate applies to **entry only**. `handleCommand` resolves
`off` and a toggle that is currently on before it ever asks `conflicts()`, the
same order as the TUI, where `handleVibeModeCommand` exits on
`vibeModeEnabled` before it checks plan or goal: a mode that cannot be left is
worse than one that cannot be entered. Entering is also refused when the live
toolset is empty and no `mode_change` entry supplied a snapshot — there would be
nothing to restore on exit.

Entry is serialized behind one in-flight promise (`#entry`), the way the TUI
stores `#vibeModeEntry`: a second `/vibe` (another tab, a double click, a
`/vibe` with a prompt while the first is still awaiting `activateVibeTools`)
awaits that promise instead of snapshotting a toolset that is already the
reduced one. A second snapshot would make `previousTools` record `read` + the
vibe tools, and the exit would restore a mode instead of leaving it. The entry
also refuses before shrinking anything when the session cannot hold the flag
(no `setVibeModeState`) — a session stuck read-only that shows no mode is worse
than a refused command.

Entering, in this order, mirroring the TUI's `#enterVibeMode`:

1. `previousTools` — the restore snapshot: the `mode_change` entry's recorded
   list when restoring, otherwise `session.getEnabledToolNames()`
2. `registry.ownerScope(session)` + `activateScope(scope)`
3. `base = ["read"]`, plus `"todo"` when the session has that builtin
4. `await session.activateVibeTools(base)`
5. `session.setVibeModeState({ enabled: true })`
6. `sessionManager.appendModeChange("vibe", { previousTools })` — skipped on a
   restore (`persist: false`)
7. `sendVibeModeContext({ deliverAs: "steer" })` when the session is
   streaming, so the running turn learns that its toolset just shrank

Leaving runs the teardown through `runModeExitTeardown`: abort when streaming →
`killAll` on the registry → `deactivateVibeTools(previousTools)` →
`setVibeModeState(undefined)`. `runModeExitTeardown` raises the session's
drain-suppression depth for the duration and schedules the idle drain only
afterwards, so no queued turn runs while the toolset is being swapped. The
abort is inside the teardown for the same reason one level down: without it a
queued steer would restart on the still-live vibe toolset that the next step
removes (`lib/vibe-mode.ts` says so next to the call; the TUI does the same).

`killAll` persists the exit itself — `#persistModeExit` appends the worker
tombstones **and** `mode_change("none")` in one `appendEntriesAtomically`
block — so a leaving session says so whether a TUI or the browser drove it. Its
zero-records early return reads the branch and skips the write when the last
entry there already says `none`, so the exit is not recorded twice either. The
browser therefore must not append its own `none`: it would duplicate the entry
in every session file this mode ever touches.

Restore resolves the mode from the **active branch**, not from the last
`mode_change` line in the file: `SessionManager.buildSessionContext()` walks the
path to the current leaf and reports `mode`/`modeData` from the last entry on it
(`session-context.ts`), which is why `#modeContext()` prefers that and keeps the
flat ledger only as a fallback for a manager without the method. A flat scan
from the end of the ledger is wrong precisely because the browser ships
`navigate_tree`: a session can sit on a branch where vibe mode is off while a
later sibling branch turned it on, and the flat scan would resurrect the mode
there. `restore()` then calls `rehydrate`, re-enters with `persist: false` (no
second mode entry, the file already says what the session was in), memoizes its
promise, and `handleCommand` awaits it first, so a `/vibe` typed during startup
acts on the settled mode instead of a half-restored one.

**Exclusivity with goal mode is symmetric, and a paused goal still counts.**
`/goal` entry is refused while vibe is on (`case "goal"`), and `/vibe on` is
refused while a goal is active **or paused**: `planOrGoalConflict` reports
`goalState.enabled || goalState.goal.status === "paused"`, because a paused goal
reports `enabled: false` but still owns the session — the TUI uses the same
`goalModeEnabled || goalModePaused` pair (`interactive-mode.ts:3661-3684`). A
finished or dropped goal does not block. Plan mode blocks too, but the browser
has no entry command for it: `/plan` is not in `BROWSER_NATIVE_SLASH_COMMANDS`,
entry happens through the session-mode path inside the SDK (`acp-agent.ts`
installs the plan-proposal handler), and `lib/rpc-manager.ts` only *restores*
a persisted `plan` mode and clears it on approval. The reduced vibe toolset
cannot reach that path, so the conflict is one-directional for now.

**The activation window is a second gate, not a detail.** The tool set is
rebuilt asynchronously and the SDK serializes every tool mutation FIFO
(`runToolRegistryMutation` in `session-tools.ts:836-848`). A `set_tools` that
arrives *during* the entry would therefore pass an `enabled` check that is
still false and then land after the activation, overwriting the reduced set
with the full one — a mode that is on with a toolset its exit cannot restore.
`VibeModeController.isPending()` is true from before the `activateVibeTools`
await until it settles, and the gate refuses on `enabled || isPending()`. The
same promise serializes commands: `handleCommand` awaits `#entry` before it
parses anything, so a `/vibe off` typed during a slow entry is answered against
the settled state instead of the one it was meant to undo.

**A `vibe_status` frame goes out on the session event stream**, like
`goal_status`: `onStatus` in the controller's constructor emits it, so an idle
browser tab learns about a mode change made in another tab instead of keeping
a bar that contradicts the session. Without the frame the bar would only be
correct in the tab that pressed the button.

**A brand-new session must be promoted, or the bar has no host.** When `/vibe`
runs in a session that does not exist yet, the server creates it
(`ensureNewSession()`) and the mode really is on — while `ChatWindow` renders
neither `VibeBar` nor `GoalBar` inside its `isEmptyNew` branch, so there is no
bar to show it. The client therefore brings the session into the view after a
successful command, exactly like `/compact`: `await loadSession(sid)` then
`promoteNewSession()`. Two details make this easy to get wrong. `loadSession(sid)`
without `includeState` resolves to `null` **on success** (its `if (!includeState)
return null` is the normal exit), so a truthiness guard around the call is dead
code that reads as a failure check. And the promotion needs no guard of its own:
the command's own `result?.error` check already returned, and `promoteNewSession`
refuses unless `isNew` still holds.

### The VIBE bar locks the tool preset

While the mode is on, `VibeBar` in `components/ChatWindow.tsx` shows the live
worker count, and the tool-preset control is locked (`vibeEnabled` in
`components/ChatInput.tsx`). The count is not polled separately: `get_state`
carries `vibe: { enabled, workers } | null` next to `goal`, so a page refresh
finds the mode the way it finds every other piece of session state.

`VibeBar` is a readout, not a switch: it states the mode, the worker count and
that the toolset is read-only with the presets locked. Entering, leaving and
the task text all go through `/vibe`, so there is no second control that could
disagree with the `mode_change` entry in the transcript.

Applying a preset would `set_tools` the full set back over `read` + the vibe
tools, and the mode would be on with its toolset gone — a state the exit
cannot unwind, because `previousTools` no longer describes what runs. The lock
is therefore on both sides: the control is disabled in the composer, and
`case "set_tools"` in `lib/rpc-manager.ts` refuses with *Exit vibe mode before
changing the tool preset* — a client that does not draw the disabled state
must not be able to break the mode either. For the same reason the client's
`case "vibe"` calls `loadTools()` after the command: the preset indicator
follows the toolset the mode just swapped.

`/vibe <prompt>` enters first and submits the prompt afterwards, so the prompt
runs under the reduced set like the next turn would.

### A background delegation is a running session

`task` and the vibe workers return immediately and deliver their result as a
follow-up turn minutes later. While that delivery is pending the session is
**not** idle, yet the browser closes its SSE stream as soon as the server
reports idle — the follow-up would then land in a stream nobody reads, and the
result would never render. This is the trap: `running` used to mean "a wrapper
exists", which is true for the whole idle timeout.

`AgentSessionWrapper.isRunning()` in `lib/rpc-manager.ts` answers *"this session
still owes work"* — prompt, handoff, streaming, compaction and bash, the live
subagent registry, and the session's own `AsyncJobManager`:
`getRunningJobs()` plus `hasPendingDeliveries()`. `onJobSettled` fires
`notifyRunningChange()`, so the `/api/agent/running` snapshot drops the id only
when the queue is really empty.

`GET /api/agent/[id]` returns that value as `running`, and that is the whole
fix: `checkServerIdle` in `hooks/useAgentSession.ts` closes the SSE stream only
when `running` is false, so the follow-up turn of a finished delegation still
arrives on the stream that was open when it started. The mount path in the same
hook connects the stream for **any** running state (`if (agentState?.running)`
in its mount effect), so a page refresh in the middle of a delegation
reattaches; a narrower condition on the mount path loses exactly the case this
is about, a pending delivery with no subagent and no streaming turn.

The manager is per session — `sdk.ts:2326` creates one per
`createAgentSession` — which is what makes the count exact: it cannot include
a sibling session's jobs, so no owner filter is needed here.

**Nested subagents need the root event bus.** A subagent can spawn subagents,
and the SDK emits those nested lifecycle and progress frames on the
**root-scoped** `subagentEventBus` — `createAgentSession` creates it
(`sdk.ts:1786-1787`) and the executor publishes each frame to the session bus
*and* that one (`emitSubagentFrame` in `utils/event-bus.ts`). omp's own
RPC mode binds its observer there (`rpc-mode.ts:1507`), and omp-web bound its
`RpcSubagentRegistry` to the session-local `eventBus` instead, so a grandchild
never reached the browser: it ran, its parent waited for it, and the panel
showed nothing.

`startRpcSession` therefore constructs the wrapper with
`subagentEventBus ?? eventBus`. Grandchildren appear in the roster and answer
`get_subagents` / `get_subagent_messages` by their own id, because the registry
is subscribed where they are published. The fallback is not a second code path:
a session built without the root bus behaves exactly as before.

The snapshot carries `parentToolCallId` but **no depth**
(`RpcSubagentSnapshot` in `rpc-types.d.ts`), and the protocol cannot express
nesting. The panel therefore groups the rows that share a parent tool call and
never invents a tree: a batch reads as a batch, and a row's depth is not
knowable from the frame. That rule is pure and lives in
`lib/subagent-groups.ts` (`isSubagentActive`, `groupSubagentRows`) — the panel
imports it, its test imports it directly, and it may only reorder, never drop a
row. Any future tree view needs a depth field on the snapshot first.

### Subagent state belongs to one session, and has one surface

- `mergeSubagentSnapshots` merges by id, so the snapshots survive a session
  switch by default. Today `components/AppShell.tsx` bumps `sessionKey` in its
  switch paths (select, fork, new session, cwd change, delete, restore), so
  `ChatWindow` remounts and its state is fresh anyway — which makes the
  clearing branch in `hooks/useAgentSession.ts` a **guard, not a repair**: the
  invariant lives at the hook so a future wiring that stops remounting cannot
  show session A's workers inside session B. The failure it prevents is not
  silent: the panel would ask `get_subagent_messages`,
  `RpcSubagentRegistry.resolveSessionFile` would throw *Unknown subagent or
  session file unavailable: <id>* (`rpc-subagents.ts`), and
  `POST /api/agent/[id]` maps **any** command error to HTTP 500 — the route's
  only 404 is "Session not found". The guard's live part is the promotion skip:
  a `null` id replaced by the session's first real id is the same scope and
  must not wipe a `/vibe` that was just entered.
- **One surface, on every width.** `SubagentAgentButton` (in
  `components/SubagentPanel.tsx`) sits above the composer on the same row as
  the `VibeBar`, right-aligned by the flexible placeholder, and appears only
  while work is running — an active subagent or a vibe worker. Finished rows
  alone show nothing; a dialog that is already open survives the last worker
  ending, and closing it hides the button. It
  opens one centered dialog (`layer={120}`, `min(780px, 92vw)` by
  `min(72dvh, 640px)`) holding the panel with `collapsible={false}` — the list
  with running/history groups and a row's live transcript, unchanged. There is
  no desktop column and no phone pill any more: both are gone from
  `AppShell.tsx` and `app/globals.css`, and `ChatWindow` no longer forwards
  `subagents` upward because it owns the button. The button turns accent and
  pulses while work runs; the pulse is a separate opacity-animated ring, and it
  stands still with animations off (`useAnimationMode`, like `Spin`).
- **Vibe workers are counted, not listed.** `/vibe` workers are whole sessions
  driven through the `vibe_*` tools, not `SubagentSnapshot`s: the SDK's
  `RpcSubagentRegistry` subscribes to the session's subagent event bus, and
  `VibeSessionRegistry.spawn` never emits on it — it registers a worker and
  starts an async turn job. The dialog therefore states their count above the
  list (`subagents.vibeWorkers`) and never invents a row, because
  `get_subagent_messages` would refuse an id the registry does not know.

### `enabledModels` scoping
The `enabledModels` setting uses omp's `--models` syntax: globs against
`provider/modelId` or a bare `modelId`, fuzzy matching for non-glob patterns, and
an optional `:thinkingLevel` suffix. Never compare those patterns as literal
strings — `lib/model-scope.ts` delegates to the SDK's `resolveModelScope()` so
omp-web and the TUI agree on the visible model list, and falls back to all
available models when patterns resolve to nothing. Diagnostics are produced by
re-resolving each pattern alone, because omp's resolver drops unmatched patterns
silently.

### Project trust is omp-web's own
omp has no trust store — it runs a repository's extensions because you ran it
there. A browser tab is not that decision, so `lib/project-trust.ts` keeps a
store in `~/.omp/agent/omp-web-trusted-projects.json`. A project requires trust
when it ships executable resources (extension, hook and tool directories, an
MCP manifest), a project skill, or a settings file whose *keys* name code:
`.omp/config.yml`, `.omp/settings.json`, `.claude/settings.json`. The settings
files are on that list because `.omp/config.yml` carries `extensions` and omp
honours it from the merged project layer — measured,
`extensions: [/tmp/outside-evil2/ext.ts]` ran while the detector reported
nothing to decide.

For an untrusted project nothing loads from inside it: rules, `AGENTS.md` and
the other context files, prompt templates, slash commands, a project's
`SYSTEM.md` / `APPEND_SYSTEM.md`, extensions, custom tools and skills.

Trust is decided at `resolveProjectRoot(cwd)`, never at the session cwd: the
nearest directory at or above it carrying `.git` or `.omp` (a home's
`.omp/agent` is not a project marker), stopping below the process home and the
temp roots. A session opened in `repo/src` therefore inherits `repo`'s state —
`getProjectTrustStatus()`, `trustProject()` and `filterLoads()` all call it.

Code is filtered by a **positive allowlist**, not by "not under the project":
only paths whose **real** path resolves under `userCodeRoots(agentDir)` survive
— the agent directory itself (where `extensions/`, `tools/` and `hooks/` live),
`~/.claude`, `~/.codex` and the plugin tree. `os.homedir()` is deliberately not
a root: it contains the projects themselves, so `../evil.ts` from `~/work/repo`
stayed inside "the home". An extension the operator configured at `/opt/foo.ts`
therefore does not load in a project they have not trusted, and comes back when
they trust it.
The container is `filterLoads` in `lib/load-policy.ts`; the code half is
`untrustedProjectSessionOptions()`.

Every project-scoped load that carries a path is tested with
`isInsideProject(path, root)`, which realpaths both sides; a project file whose
symlink points outside the project is dropped for **every** identity, trusted
or not, and the diagnostic says the path resolves through a symlink. Loads
without a path (prompt templates, slash commands) keep deciding by `level`.
Comparing the link text is not a boundary.

Skills follow trust because they are prompt text a merely-opened repository must
not write. `trustedProjectSkills` keeps anything `level: "user"` **and** whose
real path is outside the project root — the level alone misses a project pointing
`skills.customDirectories` at itself. `loadSessionSkills()` is the one loader
`GET /api/skills` and the session both call, so the panel never lists a skill
the agent lacks. See `docs/project-trust.md`.

### The load policy decides what an identity loads
`lib/load-policy.ts` is the one place that decides it. `startRpcSession()` calls
`resolveSessionLoads(identity, sessionCwd, settings)` once and spreads
`loads.options` into `createAgentSession`; `GET /api/skills` merges the same
`diagnostics`. Two rules, no more: project trust (above) and the identity.

- **A tenant does not inherit the operator's authoring store.** omp's loaders
  take `getAgentDir()` and `os.homedir()` from process state, so every session
  reads the operator's files unless the caller decides otherwise. `AGENTS.md`,
  `RULES.md`, `SYSTEM.md`, `APPEND_SYSTEM.md`, custom prompt templates and
  slash commands from the operator's agent directory and home do not reach a
  tenant, the `~/.agents` and `~/.claude` variants included. Their own
  `$HOME/.omp/agent` rules and prompt templates load: `resolveSessionLoads()`
  resolves those against `resolveTenantAgentDir()`. Context files are the
  exception — `discoverContextFiles()` ignores its agent-directory argument,
  so a tenant's `AGENTS.md` is the project's and the operator's is what gets
  dropped.
- **What a tenant keeps** is what a session needs to work: the provider catalog
  and credentials (`getOmpRuntime()`), the skills the operator installed (the
  v0.20.0 decision — rule 1 does not apply to skills), installed extensions and
  custom tools, and a project's own content while it requires no trust.
  Installed tooling is deliberately not filtered by identity: it is the
  operator's store, not authored material for their agent.
- **`lib/session-system-prompt.ts` takes the identity.** User-level prompt
  files live in the process roots, so they are resolved for an admin or a
  `null` identity only, and that lookup passes `project: false` — `user: true`
  alone still scans the project roots and would hand an untrusted project's
  file back. A tenant gets none rather than a guess at their own root, because
  `findConfigFile` takes no agent directory.
- **MCP is off for a tenant**, not only for an untrusted project. `enableMCP`
  is the only lever omp has (`sdk.ts:783`), and an operator MCP server is a
  process with this host's rights; a per-account MCP manager does not exist.
  Known gap: `/api/mcp` still lists the project scope a tenant is allowed to
  edit, while his sessions start with `enableMCP: false` — the panel therefore
  offers entries the session will not launch until a per-account manager can
  decide per server.
- **Memory and autolearn are pinned off.** `sessionSettings()` hands a tenant an
  in-memory `Settings.overlay` with `memory.backend: "off"` and
  `autolearn.enabled: false`. A session reads `getMemoryRoot(agentDir, cwd)`
  with the process agent directory (`memoryAgentDir: agentDir`, `sdk.ts:4941`),
  and `autolearn` gates `manage_skill`, whose `getManagedSkillsDir()` defaults
  to the process agent directory — without the pins a tenant would read the
  operator's memory and mint skills into the operator's store. Known gap:
  memory for tenants needs an SDK seam (`memoryAgentDir` is not a session
  option), so it is off rather than redirected.
- **One asymmetry is a gap.** A tenant has no slash commands of their own:
  `discoverSlashCommands({ cwd })` takes no agent directory, so the operator's
  are dropped and nothing replaces them. Bundled commands remain, and a
  project's own while it requires no trust.
- **Withheld loads are never silent.** Each shortened list yields one `info`
  diagnostic with a count ("3 rules not loaded: this project is not
  trusted."), `GET /api/skills` merges the same lines, and the session start
  logs each one with a `[load-policy]` prefix.
- **A reload cannot widen the list.** Rules, context files, prompt templates and
  skills are pinned at creation (pre-built lists; a `skills` list sets
  `skillsReloadable: false`). Slash commands are not:
  `refreshSkillsAndCommands()` re-discovers them from the process roots, so the
  session subscribes to `subscribeCommandMetadataChanged()` and re-applies the
  filter with `setSlashCommands()`.
- **Settings that decide what every session loads are admin-only.**
  `isAdminOnlySetting()` (`lib/settings-api.ts`) covers `skills.*`,
  `commands.*`, `autolearn.*`, `memory.*`, `extensions`, `disabledExtensions`,
  `enabledProviders`, `disabledProviders`; `PATCH /api/settings` answers 403
  through `requireAdmin()`, and `GET` marks the same fields `writable: false`
  so the panel disables the control. Theme and UI settings stay per-account.

### `SYSTEM.md` / `APPEND_SYSTEM.md` are resolved per session cwd
`omp` resolves both files before it creates a session and passes them as
`customSystemPrompt` / `appendSystemPrompt`. `startRpcSession()` builds its own
options, so `lib/session-system-prompt.ts` does the same for the browser: omp's
`findConfigFile` (never a hand-rolled lookup) project-first then user-level,
`resolvePromptInput` to read it, and omp's `applyResolvedSystemPromptInputs` to
set the fields — so the text goes through the same templates the CLI renders it
with. Every lookup is bound to the session's cwd, because the CLI's default
(`getProjectDir()`) is the server's own directory here, not the project's.
`lib/session-system-prompt.ts` takes the identity because of two gates: a
project's prompt files are dropped for an untrusted project (they are data, but
they are instructions too — `docs/project-trust.md`), and user-level ones come
from the process roots, so `resolveSessionSystemPrompts(cwd, identity)` asks for
them only for an admin or a `null` identity — with `project: false`, because
`findConfigFile({ user: true })` scans the project roots too. A tenant gets
none rather than a guess at their own root, because `findConfigFile` takes no
agent directory.
Skills do **not** load for an untrusted project either — a `SKILL.md` is prompt
text a merely-opened repository must not write on its own.

### SSE reconnect on page refresh mid-stream
On `ChatWindow` mount, `GET /api/agent/[id]` is called. If `state.isStreaming === true`, SSE is reconnected automatically. `thinkingLevel` and `isCompacting` are also synced from this response.

### Compaction SSE events
Newer omp emits `compaction_start` / `compaction_end`; older versions emitted `auto_compaction_start` / `auto_compaction_end`. `handleAgentEvent` accepts both sets to keep `isCompacting` in sync. Manual compact is a blocking POST — the button stays disabled until the response returns.

### Running state polling + reconciliation
- The sidebar polls `/api/agent/running` every 2.5 seconds while the tab is visible and pauses polling in background tabs. The session-list response remains the initial fallback.
- `GET /api/agent/[id]` answers `running` with `session.isRunning()`, i.e. "this session still owes work" (see *A background delegation is a running session*). A pending background delivery counts as running, and the browser keeps its SSE stream open exactly as long as the field is true.
- `useAgentSession` treats per-session SSE as primary for chat events and opens it before each prompt. `prompt_done` completes the current UI stage and notification immediately, but the idle SSE stays open for a 30-second grace window and is reused by the next prompt. `agent_start` cancels that close timer; `agent_settled` finishes extension-injected runs that have no wrapper-level `prompt_done` and starts a fresh grace window. Do not close on the first `agent_end`: retries, compaction, and extension-queued messages can continue the same logical prompt.
- While a run is active, `useAgentSession` periodically calls `GET /api/agent/[id]` and also reconciles on `visibilitychange`/`online`. This fixes missed terminal events from background tabs or half-open connections.
- Prompt runs use a monotonic run id; late SSE or slow reconciliation responses from an old run must be ignored so they cannot resurrect stale streaming bubbles.
- `running` is not the same as "a prompt is streaming": a pending background delivery counts too. On mount the stream is connected for any `running` session, not only for a streaming or subagent-carrying one.

### Worktrees and project grouping
- `lib/worktree.ts` resolves linked worktree top-levels back to the main repo `projectRoot`; `listAllSessions()` attaches that to each `SessionInfo` so all worktrees for one repo are grouped together in the sidebar.
- Worktree operations are served by `/api/worktrees` and guarded by the same allowed-root rules as `/api/files`.
- New worktrees are created under `<repoRoot>-worktrees/<sanitized-branch>`. Existing branches are reused; otherwise `git worktree add -b` creates the branch.
- Removing a dirty worktree returns `409` with `{ dirty: true }` so the UI can ask before retrying with `force`.
- Sessions whose cwd points at a removed worktree are inferred back into the main project instead of becoming a phantom project row.

### File access allow-list
- `/api/files` is intentionally not a general filesystem browser. Allowed roots come from session cwds, their resolved project roots, `~/omp-cwd-*`, and roots explicitly added with `allowFileRoot()`. An `omp-cwd-*` entry becomes a root only when `lstat` says it is a real directory and its realpath stays inside the caller's home; a symlink with that name is skipped, because the root set is what every later check is measured against.
- The allow-list is **per account**, not per process. `getAllowedFileRoots(identity)` takes the caller's `WebIdentity`; a missing identity yields the empty set, and it does not even reach `listAllSessions` there, because an unfiltered scan would rebuild the set the identity is there to narrow. Roots live in a `Map` keyed by identity. `"/"` and `OMP_WEB_ALLOWED_ROOTS` are added in the **admin branch only** — a non-admin never sees them.
- `POST /api/terminal` deliberately does **not** consult that set. A tenant's cwd is gated by `isPathInUserHome()` — the home is the sandbox boundary and is already in the set, so the allow-list narrowed nothing — and an admin's set contains `/`, which made the check a no-op. The call was not free: it ran `listAllSessions()` plus a project resolve per cwd inside the spawn (measured: 6.5 s of application code before, 5–24 ms after). The route now asks only whether the path exists (admin) or lies in the caller's home (tenant).
- Admins are `pi`, `omp`, `steimerbyte` by default, overridable through `OMP_WEB_ADMINS`. The exemption is deliberate and covers writes: a compromised admin password is host compromise, not just a stolen tenant. The write boundary is narrower than the read one — `isWritePathAllowed` filters the filesystem root out of the writable set even for an admin, so `/etc` is readable and not writable.
- Writes are guarded by `isWritePathAllowed` / `authorizeTransfer`, which take an identity with no default. A route that writes and does not call one is a hole; `grep -c isWritePathAllowed 'app/api/files/[...path]/route.ts'` returning 0 used to mean exactly that.
- A file read is bound to the object it authorized: `openAuthorizedFile()` opens the already-`realpath`ed name with `O_RDONLY | O_NONBLOCK | O_NOFOLLOW`, re-checks the fresh realpath against the roots, and requires the `stat` of that path to match `fstat` of the descriptor. `O_NONBLOCK` is a no-op for regular files; without it, `open` on a FIFO in the caller's home blocked the whole process before `fstat` could refuse it (measured). Every branch that reads bytes uses that **fd** (streams hand it to `createReadStream`; `watch` observes the resolved path), and `PUT` replaces the resolved target with its temp file beside it. A path string that was checked once is not an authorization.
- `/api/files` serves active content — SVG, HTML, XHTML, XML — as `attachment` with `Content-Security-Policy: sandbox; default-src 'none'` and `X-Content-Type-Options: nosniff`; raster images and PDFs stay inline. A new MIME type a browser parses as a document belongs in `isActiveContent()`, not in a comment.
- `/api/file-actions` copy and DELETE are asynchronous and bounded, but not identically (`lib/file-actions-tree.ts`): a copy allows 50 000 entries, 64 levels, 512 MiB and 10 s; a delete allows 64 levels and 10 s, with no entry and no byte cap — async `rm` does not block the loop, and the entry cap is a copy-work budget. The inspection runs before the first write or removal; a refusal is 413 for the copy byte limit and 422 for entries (copy only), depth and time. Do not put `readdirSync`/`rmSync` back into that route — the measured event-loop block is in the module header.
- The identity arrives in the `x-omp-user` / `x-omp-admin` request headers, and `proxy.ts` is the only thing that may set them. It deletes both before it sets them, on **every** path that lets a request through, including the anonymous one. A delete that a branch never reaches is not a protection: on an unlocked server `identity` is null, and a client-supplied `x-omp-admin: 1` used to survive into the route and grant full admin access.
- Accounts live in a separate `omp-web-accounts.json` beside the credential file, with its own schema version, lifetime and ownership. `validateAccountName` rejects anything that is not `/^[a-z_][a-z0-9_-]{0,31}$/`, checked before any `mkdir`, so `../etc` never becomes a directory. With `OMP_WEB_PASSWORD` set there is exactly one account; several accounts need the account file.
- `models.yml` and `config.yml` are per account under that account's agent directory. The **admin's own skills** are the process agent dir (`~/.omp/agent/skills`), as they always were. A **tenant's own skills** live in their account's agent dir. `startRpcSession` keeps the **process** agent directory on purpose — omp's skill loader reads `getAgentDir()` from process state and ignores the `agentDir` passed to `createAgentSession` (`discoverSkills(cwd, _agentDir)`); moving it would split credentials, memory and `agent.db` from the skills without moving the skills. What it does resolve per identity is the **Settings instance** (`getSettingsForIdentity`), and `skills.customDirectories` in the account's `config.yml` is where omp's `loadSkills()` finds the tenant folder. `GET /api/skills/user` registers that absolute entry idempotently, preserving every other key, and `ensureTenantAgentDir` runs before the flush. Without the Settings change a tenant's session read the operator's store while the manager showed him his own. Nothing is migrated: a new account starts empty on purpose, because copying the operator's `models.yml` would hand his API key to the first tenant.
- `/api/cwd/validate`, `/api/default-cwd`, and `/api/worktrees` call `allowFileRoot()` when they make a new location browsable — but only for an admin. For any other account the candidate is checked against the account's own home with `isPathInUserHome()` and nothing is granted, because the allowlist lives in one process serving every operator: a grant made by one user would widen the filesystem for all of them, permanently.
- `allowFileRoot()` buckets grants per identity. A call without an identity lands in the unattributed bucket, which only admins can see.
- `/api/sessions` and `/api/terminal` filter by owner, and so do the `agent/running` snapshot and its event stream — the ids those two publish are what the rest of the API addresses things by, so leaving them unfiltered leaks through an open SSE channel. A foreign session or shell answers **404, not 403**: a 403 would confirm that the id exists, and the point of the filter is that another account's work is not merely unreadable but undiscoverable. Session ownership comes from the `cwd` in the session file, which means the sessions live in one shared tree owned by the account the service runs as — see the containment note below.
- `lib/sandbox.ts` is the one boundary here that the kernel enforces rather than this code: a tenant shell runs in a `bubblewrap` user namespace, and **exactly one `--bind`**, the tenant's own home, is the whole invariant. Everything else is either a read-only system directory or absent. Measured on the build host: a foreign home answers `No such file or directory` (not `Permission denied` — it is not mounted at all), `/etc/shadow` is `Permission denied`, `sudo -n true` reports that no new privileges flag is set, `su nobody` fails on the token, and `uid=0` in the namespace is not host root. Without root, sudo or `setpriv` the OS-user-per-account route is unavailable, which is why this exists.
- The sandbox refuses rather than guesses, and a tenant terminal **fails closed**: a username that would escape its path segment is `bad-username`, a home that does not exist is `home-missing`, a home of `/` is `admin-home` (never `--bind /`, which is the whole disk read-write), a working directory outside the home is `cwd-outside-home`, and a missing `bwrap` or disabled user namespaces is `bwrap-missing`/`userns-disabled`. Every one of them comes back with a `detail` and a `remediation`, and `POST /api/terminal` answers **503**: no shell starts. Passing such a cwd through verbatim would only surface later as `[Process exited with code 1]` in the SSE stream, and the earlier fail-open branch was worse than either — it opened an unconfined shell with the full service environment (`SHELL-ISOLATION-SCAN.md` §2, measured three ways).
- The terminal's environment is a **positive allowlist behind `--clearenv`** (`TERMINAL_ENV_ALLOWLIST` in `lib/sandbox.ts`), on the sandboxed *and* the admin branch. A `delete env.X` is the wrong shape twice over: it is a blocklist against an environment that grows from outside, and on Bun it does not even remove the value from `/proc/self/environ` let alone from a child. Adding a variable there is a decision that needs a reason. **The allowlist is what the spawn hands over, not the final environment:** the interactive shell is started through `script(1)` and reads `/etc/profile`, so `/etc/profile.d/*` adds to it — measured in a tenant shell: `VSSCRIPT_PATH`, `VIRTUAL_ENV_DISABLE_PROMPT` and `XDG_DATA_DIRS` were present without being in the allowlist. That is root-owned, read-only inside the sandbox, and none of it is a service secret; a secret cannot arrive this way because it is not in the service environment at all.
- An **admin** terminal is never sandboxed, and that is a decision: `getUserHome` gives an admin `/`, and a sandbox around `/` is the disk. `sandboxed: false` in `GET /api/terminal` carries it, the environment is still the allowlist, and the route passes the real `isAdmin` flag into `spawn()` instead of the old hardcoded `isAdmin: false`.
- **Service secrets are not in the process environment, and not readable inside the tenant's shell.** `/etc` is bound read-only (a shell needs it), so the service's own secret files under it — secrets, credential, accounts, session key — are masked with an empty file each (`--ro-bind <empty> <path>`; `/dev/null` fails on `MS_NODEV`, measured).
- **Service secrets are not in the process environment.** The keys omp-web itself reads (`OMP_WEB_PASSWORD`, `GITHUB_TOKEN`) come from `OMP_WEB_SECRETS_FILE` (default `/etc/omp-web.env`) through `lib/runtime-secrets.ts` and `bin/web-auth-store.js`, which keep them in a module value; the unit must not use `Environment=`/`EnvironmentFile=` for them, because every child inherits the process environment — the agent's `bash` (its shell is in-process and reads the native environ, measured), MCP stdio servers (they build `{...Bun.env}`), the scheduler, `git`, `npx`. Keys the SDK resolves itself (model providers, MCP server env) are not read from this file: they belong in the SDK's own store, or they stay in the environment and stay inheritable. `childEnv()` is the map the app hands to the children it starts itself; it drops anything whose name looks like a secret or is a key of the secrets file. Startup logs the names of secrets it still finds inherited.
- **`git` runs with hooks and repo-defined drivers disabled, and without the service env** (`lib/git-safe.ts`: `core.hooksPath=/dev/null`, `core.fsmonitor=false`, `diff.external=`, `--no-optional-locks`). The driver names come from `git config --list --name-only --includes` on **every** call, run with `GIT_CONFIG_NOSYSTEM=1` and `GIT_CONFIG_GLOBAL=/dev/null`: only what the repository can write — repo config, legacy and dotted sections, files it includes via `include.path`/`includeIf`, and `config.worktree` — and each `filter.*.clean/smudge/process` and `diff.*.command/textconv` found there is disabled; a name that cannot be a `-c` key goes into a quoted include file (`0600`, per-process `mkdtemp`). Global and system drivers stay **active on purpose**: disabling a globally installed git-lfs filter made every LFS file look modified (measured). If the enumeration fails, the git call is **refused** — a caller may fall back to a non-git answer, but no git process runs without the overrides. Known limit: this spawns one `git config` per git call and can block up to its 5 s timeout. A tenant-writable repository is otherwise a shell: a `core.fsmonitor` hook received `BRAVE_API_KEY`, `OMP_WEB_PASSWORD` and `OPENROUTER_API_KEY` on the first `git status` (`SHELL-ISOLATION-SCAN.md` §4b, measured).
- **The agent's `bash` tool has no sandbox and cannot get one from this SDK** (18.14.0 has no `sandbox`/`allowedPaths`/`noNewPrivs`, and the shell is embedded, so there is no `bash` binary to wrap). What it does get is a per-session `tool_call` guard (`lib/session-shell-guard.ts`, registered through `CreateAgentSessionOptions.extensions`): `bash` is refused when the session cwd is outside the account's home and the roots explicitly granted to it. **That is the whole gate, measured:** the bash tool's LLM-facing schema in 18.14.0 is `{command, timeout}` — `BashToolOptions` has a `spawnHook`, but the tool input carries no working directory, so the hook resolves one value per call (the session cwd; a `cwd` key only appears if the model invents one) and a `cd /` inside the command text is invisible to it. The shell also runs as the service user with whatever the uid can read, and the guard therefore narrows nothing beyond "this session was opened in a directory the account may use". Only per-account OS users (unavailable, see `lib/sandbox.ts`) or an SDK spawn hook would change that; `docs/inventory-tools.md` states the residual plainly.
- None of the others are containment. Every one is an assignment decided from data the service process can write, so they stop an account from seeing another's work by accident and through the routes that exist, not against someone who edits the underlying files. `docs/authentication.md` says so in the place a reader of this file is pointed at.

### Terminal geometry and replay
- The shell's size is set **inside the PTY**: `TerminalManager.spawn` prefixes the inner `script` command with `stty cols <cols> rows <rows> 2>/dev/null`. Without it the PTY reports `0 0` (measured) and only `COLUMNS`/`LINES` carry the size — bash honours those, `vim`/`htop` read the ioctl and do not. The unit test reads `stty size` in a spawned shell and expects `24 80`.
- The banner names `path.basename($SHELL)` (sanitised to `[A-Za-z0-9._-]` so it cannot break the `sh -c`) and carries **no size**: `$0` is empty under `script -qfc … /dev/null` (measured `0=`), and a spawn-time size is wrong the moment the client fits the panel.
- `TerminalManager.attach` replays a bounded history to the new client — `MAX_REPLAY_BYTES = 256 KiB`, bytes not lines, oldest dropped first — as ordinary `output` frames before live output. There is **no new wire type** and no duplicate or gap: `pipeOutput` appends to the history and writes to the attached streams in one synchronous step, and `attach` replays and adds the writer in one. The client resets its screen on `connected`, so a reconnect cannot paint the replay twice.
- `components/TerminalViewer.tsx` fits to the container on mount and on `connected`, then sends `/resize` only when the fitted `cols x rows` actually changed, debounced by 150 ms; the old unconditional POST per ResizeObserver tick was a storm (measured: ten per mount).
- **Named limit:** `script(1)` owns the PTY master, so this process has no handle to issue `TIOCSWINSZ` and a client resize cannot deliver SIGWINCH. A running shell keeps its spawn geometry; `TerminalManager.resize` stores the requested size for the UI only. A fresh terminal is sized for the panel (`TerminalDropdown` sends 62×30, the measured 522 px at 8.4 px/column); resizing the panel does not re-lay-out the shell.

### The sidebar search covers titles locally and content through the route
- The filter above the session list matches project names and session titles
  from the already-loaded `GET /api/sessions` payload — no request, so typing
  stays instant. Transcript **content** is not in that payload; shipping every
  file to the browser to grep it would be a multiple of what the list costs.
  `GET /api/sessions/search?q=` (`lib/session-search.ts`) answers that one
  question instead: it scans only sessions the caller may see, reads each file
  as a stream of lines, and stops at 25 matches, 40 sessions, 64 MiB or 2 s —
  `truncated` in the answer says a cap stopped it. Only message text counts
  (user/assistant text parts and compaction summaries), never tool calls or
  results.
- The client half is `hooks/useSessionContentSearch.ts`: nothing below 2
  characters, 300 ms of quiet before asking, `AbortController` for the
  previous request, and a generation counter for the answer that overtook the
  abort. The matches render in their own block between the field and the
  virtualized list (own ~40% max-height and scroll), so `sidebarRows` and the
  Virtuoso measurements never change while a search is running. A match whose
  session is not in the loaded list is dropped — clicking it would have no row
  to land on. The snippet is text, never markup.

### Plugins and skills
- `POST /api/plugins` is **admin-only**, first statement in the handler so every new action inherits it. Every action writes the process-global plugin tree, registries and lockfile, and install imports the package's declared extensions in the server process; a caller's `cwd` only selects project overrides. `GET` stays open behind the allowed-root check.
- `/api/plugins` drives omp's `PluginManager` (`~/.omp/plugins`): install, uninstall, enable/disable, plus `doctor()` output as diagnostics. omp has no in-place update, so "update" reinstalls the spec with `force`.
- `/api/skills` uses omp's own `loadSkills()`, so `.omp/skills`, `~/.omp/agent/skills`, `.claude/skills`, plugin skills and `.agents/skills` are listed exactly as a session sees them. The list is resolved with the caller's identity (its Settings instance), but it is still the *union*: an admin sees the managed/global entries, a tenant additionally sees their own `custom:user` folder. Under an untrusted project it drops the project-scoped entries through the same filter the session uses (`trustedProjectSkills`); the panel must never advertise what the session did not load.
- The **skills manager** (`?view=skills`, `components/SkillsManagerView.tsx`) reads and writes only the caller's own store: `<agent dir>/skills/<name>/SKILL.md`. Its routes are `/api/skills/user` and `/api/skills/user/[name]`. They address a **name**, never a path, validate it with the managed-skill rule `^[a-z0-9][a-z0-9-]{0,63}$`, derive the folder themselves, refuse symlinks, and write atomically. A foreign tenant's name answers **404**, because the folder is derived from the caller's home and does not exist there.
- These routes deliberately bypass `protectedRootReason` (the `omp-runtime` 403 that refuses every `.omp` write through `/api/file-actions`). Do **not** loosen that shared guard: its refusal is what stopped the 2026-10-20 recursive delete, and it has no identity argument to reason with. The manager bypasses it by never accepting a path and by owning one narrow subtree; that is the difference.
- A skill without a frontmatter `description` is skipped by omp **silently** (`requireDescription: true`). The editor refuses such a save and shows a diagnostics badge on any existing skill that has one, because a stored skill that never loads is the most common failure.
- Toggling is still `PATCH /api/skills`, still **admin-only**, and edits only the `disable-model-invocation` frontmatter key on the target `SKILL.md`; keep that surgical so user formatting survives. It edits whatever `filePath` the union discovery produced (including the operator's) and is not the manager's write path; making it identity-aware would be a second, weaker write boundary next to the manager. The manager never calls it.
- `/api/skills/install` shells through `npx skills add ... --agent claude-code`. The `skills` CLI has no `omp` agent, and its `pi` agent writes `~/.pi/agent/skills`, which omp does **not** read; the Claude layout is discovered by default.

### The calendar is per account, and the agent is bound to one
- The calendar lives in `omp-web-calendar.json` in the tenant's agent dir — the same shape as `omp-web-quick-phrases.json` and `omp-web-projects.json`. One file per account, `omp-web-` prefix, atomic write with `0o600` (`lib/calendar-store.ts`).
- **Time is local and zone-less.** `2026-03-14` for an all-day event, `2026-03-14T15:00` for a timed one. No `Z`, no offset. A calendar shows events in the reader's timezone, and a stored offset has to be converted at read time — that is exactly where a calendar starts showing the wrong time. No zone means nothing to convert.
- **`calendar_read` and `calendar_write` are native `customTools`**, registered next to `present_files` in `lib/rpc-manager.ts`. Native because the calendar belongs to the *account*, not the project: a `.omp/extensions` file would depend on project trust (`lib/project-trust.ts`), and the calendar depends on the identity that opened the session.
- **The identity travels with the session.** The tools run in the server process and find no request to read the account from, so `RpcSessionStartOptions.identity` carries it in and the factory closes over it. Without that binding every account would share one file, and a tenant's agent would read and write the operator's calendar.
- **The domain has no `fs` and no `fetch`** (`lib/calendar.ts`), so the browser and the server answer "what is a valid event" identically. The screen layout — where an event sits, how a move preserves the duration — is presentation and lives in `components/calendar/calendar-model.ts`.
- **The month grid is always six weeks.** The number of weeks a month covers varies with the weekday it starts on; a table that changes its height jumps while you page through it, and a calendar that jumps is unusable because you hit the wrong event.
- **One click into a day opens that day's overview — everywhere, and nothing else.** The click handler sits on the month cell and on the week/day header cell, so a click on the day number, on empty cell space *and on an event* (a chip, or a timed block in the hour grid) all open `components/calendar/DayEventsSheet.tsx`: date, count, every event of the day, and a 48 px "Termin hinzufügen" button that opens the existing `CalendarEventDialog` with the day prefilled. An event is chosen inside that list, never by hitting it in the grid — with many events on a day the neighbour's chip is one pixel away, and the old direct-to-dialog click landed on the wrong event. The cell's real `<button>` (`inset: 0`) stays for focus and keyboard; its click bubbles into the cell handler. The dialog stays the only create/edit form; the sheet's CTA is the only create path out of a month cell (the toolbar button and a click in a week/day hour still create). The split rule it replaced — a cell click creating directly on desktop but opening a list on a phone or when the cell clipped events — depended on window width *and* cell height, so nobody could predict it.
- **The ISO week uses the Thursday, not the 1 January.** ISO 8601's first week is the one containing 4 January, and 1 January can belong to the last week of the previous year. `firstThursdayOfYear()` is the Thursday of the week containing 4 January — for 2026 that is 1 January, because 4 January is a Sunday.
- **The import is two steps, and without the second one nothing is written.** `POST /api/calendar/import` parses the file and reports what it would import; only `apply: true` writes. An import cannot be undone, and the preview makes the mistake visible *before* the write instead of after it.
- **The parser does not guess.** A rule it cannot evaluate is reported, not expanded into something that merely looks right. A rule without an end is not expanded at all: the caps are `MAX_ICS_OCCURRENCES_PER_EVENT` (1000) and `MAX_ICS_OCCURRENCES_PER_IMPORT` (2000), both asserted by number in `lib/calendar-ics.test.mjs` — "an endless rule never expands without a limit" holds the first, "an import with too many events stops at the limit of the import" the second — because a file that would yield more events than a calendar can hold must not hang the import.
- **The zones follow the storage rule.** A `Z` is converted to the local time of the machine that runs the import; a `TZID` is not, because the wall time is what the calendar shows. The calendar knows no zones — the same decision as when storing an event.
- `docs/calendar.md` has the rest.

### Scheduled tasks start a normal session, and the timer is one timer
- A scheduled task is a cron schedule, a model and a prompt. When it is due the
  scheduler starts an **ordinary omp session** with that prompt, so the run
  shows up in the tenant's normal history. There is no second kind of run and
  no separate transcript: `lib/scheduler.ts` calls `startRpcSession` and
  writes nothing else.
- **Every run is a fresh session, deliberately.** Writing the prompt into an
  existing session would interrupt a conversation the user is having — and
  `send({type:"prompt"})` throws outright while a shell command is running
  there. A fresh session is also why the idle reaper is not a problem: the run
  is reaped after its own idle timeout like any other session.
- **The session needs `owner`, or it is invisible to its own tenant.** Without
  `owner`, `startRpcSession` stores the empty string as the owner and
  `isRpcSessionVisibleTo` matches no account — the run would not appear in the
  history that asked for it.
- **The schedule math is `lib/schedule.ts` and has no `fs`.** Five fields,
  `*` / number / `a-b` / `a-b/n` / `*/n` / comma lists, nothing else: `L`, `W`,
  `#`, `@reboot` and six fields are refused with a typed error naming the field
  and the token, not interpreted. Day-of-month and day-of-week combine with OR
  when both are restricted (POSIX). Times are **server local time** — the agent
  runs on the same machine, and hand-rolled zone math is where a schedule
  starts firing at the wrong hour.
- **`nextRunAfter` scans minute by minute**, bounded by `MAX_SCAN_MINUTES` =
  2921 days. The number is measured, not guessed: it is the largest gap
  between two 29 Februaries in the Gregorian calendar (2096 → 2104, over the
  missing leap day 2100). Four years was the first attempt and it refused a
  valid `0 8 29 2 *` scheduled from 2097. `lib/schedule.test.mjs` asserts the
  number in the error message.
- **The firing rule is pure.** `selectDueTasks(tasks, {lastTickMs, nowMs})`
  takes no timer and no HTTP, so "what is due" is testable without waiting. It
  fires when a task is enabled and a slot lies in `(lastTickMs, nowMs]`, once
  per task per window, with the **first** slot of the window. A six-hour outage
  therefore produces one run, not twenty-four: there is no catch-up storm and
  no queue. The cursor is monotone, so a **backward** clock jump stops firing
  until the clock catches up — the quiet direction, chosen on purpose: a missed
  run is better than a doubled one.
- **The timer is a singleton, and there is exactly one.** It lives on
  `globalThis.__ompScheduler` (a module variable is empty again after the dev
  server's hot reload, which would mean a second timer next to the first) and
  it is armed for the *earliest* due slot across all accounts. A timer per task
  would be one wakeup per task, nearly all of them finding nothing. It is
  re-armed after every tick and by every API mutation (`rescheduleScheduler`),
  so a changed schedule takes effect immediately instead of at the next
  wakeup. The delay is capped at one hour (`MAX_TIMER_DELAY_MS`) so a task
  scheduled weeks out cannot stop the process from noticing a changed file.
- **The scheduler never keeps the UI from booting.** It is started from
  `instrumentation.ts` — the only lifecycle hook Next offers — inside a
  `try`/`catch` that logs and continues. A broken scheduler is a missing
  feature; an instrumentation that throws is a server that does not start.
- **`claimRun` is what stops a double fire.** The claim lives in the file, not
  in memory, so it survives a restart and covers a second server process on the
  same host. It compares `slotMs <= claimedSlotMs`, so a slot that is already
  behind is past. The order is claim first, start second: two processes both
  starting and then finding out is the failure the claim exists to prevent.
  The check-and-write runs under a lock file (`<store>.lock`, `wx`, taken over
  after 30 s by rename-and-verify, not rm-and-create); within one process the
  guard is unnecessary because the section is synchronous, but two instances
  on one filesystem are normal here.
- **A second long-lived process is normal** (`scripts/deploy-local.sh` serves a
  live and a verify instance from the same accounts), which is the reason the
  claim is a file and not a `globalThis` lock. `lib/projects-sizes.ts` uses the
  in-process lock because its unit of work is one registry *path* and a run it
  loses only costs a measurement; a run this scheduler loses would cost a
  duplicated agent session.
- **Tasks live in `omp-web-scheduled-tasks.json`, one file per account**, in
  `resolveTenantAgentDir(identity)` — the same shape, prefix, `0o600` atomic
  write and path guard as the calendar and quick phrases
  (`lib/scheduled-tasks-store.ts`).
- **A malformed row is dropped, not repaired.** The app must never fail to boot
  because of one bad row, and a normaliser must not invent fields: a missing
  `createdAt` drops the row instead of stamping "now", because the user would
  then believe they created it today. Only *optional* fields (`thinkingLevel`,
  `lastRun*`, `claimedSlotMs`, `cwd`) degrade to absent when unreadable.
- **`schemaVersion` is compared on read, and a mismatch refuses to write.** A
  newer build may have added fields this one drops; overwriting would destroy
  them, so every mutating helper throws with `field: "version"` (HTTP 409)
  instead.
- **No model list is hardcoded.** The store takes a `KnownModelLookup`, the
  routes pass `modelRegistry.find(provider, modelId) !== undefined`, so there is
  no second, stale copy of `config.yml`.
- The UI is `components/ScheduledTasksView.tsx` + `hooks/useScheduledTasks.ts`,
  reached as `?view=scheduled`; its delete confirmation is a state inside the
  dialog, like the calendar's, because `window.confirm()` always returns false
  in the desktop shell. The view is listed in `skipInitialProjectSelection`, so
  `?view=scheduled` survives the sidebar's automatic first cwd adoption: that
  adoption counts as "go to the work" and would otherwise switch the view away
  from the page the URL asked for.
- **This re-opens the "background work is request-triggered" stance.** The
  projects dashboard measures only while somebody looks at it; a scheduled task
  by definition has nobody looking at it, so this feature is the one timer in
  the process. It is bounded by design — one timer, one wakeup per due slot, no
  queue and no catch-up — so the load it creates without a request is a session
  the user asked for in advance, not work on a TTL.

### A newsletter is topics plus a scheduled task
- **The newsletter is not a second scheduler.** A row is a name, its topics,
  a model and the id of a scheduled task (`lib/newsletter.ts`,
  `lib/newsletter-store.ts`); the schedule itself is the task's, and `GET
  /api/newsletters` joins it at read time into `schedule` (its `cron`, the next
  run, the last run status). That join is the **only** way the cron expression
  reaches the browser — it is never copied into the newsletter record nor into
  `localStorage`, because a second copy would drift from the one the timer
  reads. `schedule: null` therefore means the task is gone, not "no schedule
  set"; the view says so, and the dialog's save always carries a `cron`, so
  that save is what creates the task again.
- **The workspace is chosen per newsletter.** The dialog's folder picker
  (`components/CwdPicker.tsx`, the same control as the scheduled-tasks dialog)
  sends `cwd`, the routes run it through `assertUsableCwd` and store it on the
  task; `schedule.cwd` joins it back for the header and the dialog, and `null`
  there means "no own folder" — the account default applies. The header shows
  the effective folder with the home prefix shortened to `~`.
- **The issue is written by the agent, through a tool.** The task's prompt
  tells the run to call `newsletter_write` (`lib/newsletter-tool.ts`), which
  appends one issue to the newsletter. That keeps the writing under the same
  budget and logging as any other agent turn, and the scheduler stays free of
  report formatting.
- **The page polls instead of streaming.** `hooks/useNewsletters.ts` reloads
  every 10 s while the tab is visible. The calendar's SSE stream exists for an
  *interactive* agent writing events the user is waiting for; here the writer
  is the scheduler and the issue lands minutes after the run starts, because a
  run is a full agent session. A stream would be a permanent connection for a
  display whose honest currency is ten seconds. The poll is serialized behind
  one in-flight request and a generation counter, so a slow answer can never
  overwrite a newer one.
- The UI is `components/NewsletterView.tsx` at `?view=newsletters`; it is in
  `skipInitialProjectSelection` like the other dashboards. Its dialog reuses
  the schedule editor of the scheduled tasks (`lib/schedule-editor.ts`: the
  three cron fields and the weekday table) instead of growing a second one.
  Text from an issue is rendered as text, never as markdown or HTML, and a
  source link is only drawn for `http(s)`.

### The stats dashboard is embedded, not proxied
- **No second server, no second browser.** The CLI's `/stats` starts its own
  HTTP server and opens a browser. omp-web does neither: `@oh-my-pi/omp-stats`
  is a library (data in `~/.omp/stats.db`, aggregation and rollups), and
  `lib/stats.ts` serves a cached payload from it. `startServer()` is never
  called and `closeDb()` is never called — the handle is shared and
  long-lived, and an import of the library stays lazy so merely importing a
  route does not open a SQLite handle and its sync workers.
- **`GET /api/stats` is admin-only, and that is a boundary, not a preference.**
  `requireAdmin()` guards it because that database is process-global and
  aggregates every account's sessions on this host — served to a tenant it
  would be the operator's work, read back through someone else's page. The
  ranges are `STATS_RANGES` (`1h`, `24h`, `7d`, `30d`, `90d`, `all`, default
  `24h`); an unknown range, `?range=` included, answers **400** with the
  allowed list instead of silently serving a different window.
- **The sync is request-triggered and backgrounded**, the same rule as the
  projects dashboard: single-flight per range on `globalThis` (a module-level
  map is empty again after the dev server's hot reload, which would start a
  second sync next to the first), a TTL (`STATS_TTL_MS`), and a `get()` that
  never awaits IO. A first call may answer `stats: null, syncing: true`; a
  failed sync **keeps the last good payload and records `error`** — an error is
  an answer, not an empty dashboard. `?refresh=1` starts the sync before the
  read, so the payload it returns already reports `syncing`. A forced refresh
  starts a sync **unless the cache is younger than `STATS_MIN_REFRESH_MS`**
  (5 s); the TTL decides only whether an *unforced* read needs one. The floor is
  a rate limit, not a TTL guard — which is why a forced payload can report
  `syncing: true` while the cache is still fresh, and why a held-down refresh
  button syncs once every 5 s rather than walking the database.
- **The page** is `components/StatsView.tsx` + `hooks/useStats.ts` at
  `?view=stats`, persisted through `lib/initial-navigation.ts`. Its button lives
  in the sidebar's bottom action stack **directly above Settings** — the stack
  is rendered by the `sidebarContent` block inside `components/AppShell.tsx`,
  not by `SessionSidebar.tsx` — and it is hidden for a non-admin, using the
  `isAdmin` the shell already reads from `/api/whoami`: a button offered and
  then refused is worse than no button. Charts are inline SVG with the theme's
  CSS variables; there is no chart dependency and no iframe (nor an iframe
  fallback), so the page follows an imported theme like the rest of the app.
- **`@oh-my-pi/omp-stats` is not a direct dependency**, and that is a risk
  taken knowingly: it resolves through `@oh-my-pi/pi-coding-agent`, the same
  house habit as `@oh-my-pi/pi-catalog`. An upstream bump that drops it would
  turn `lib/stats.ts` into an import failure at runtime, and the honest fix is a
  direct entry in `package.json` — nothing was added there by this change set.
- **The poll rule is one rule**, in `hooks/useStats.ts` and modelled on
  `lib/project-size-poll.ts`: 2 s interval (`STATS_POLL_INTERVAL_MS`), a 120 s
  window (`STATS_POLL_WINDOW_MS`), and it stops as soon as the server reports
  `syncing: false`. A second, separately written poll would drift from the
  first the moment one of them is tuned.
- **What this first integration does not cover**: only overview, time series,
  models, projects/folders and tools are rendered. The CLI dashboard's
  trace, frustration and gain views need separate endpoints that are not
  exposed here, so the page does not pretend to be the whole CLI dashboard.

### The update check compares against this repository's releases
- This fork is published as a GitHub release in `steimerbyte/omp-web` (`docs/release.md`). The npm package `omp-web` belongs to the **upstream** line and is a different build; the publish workflow is disabled here.
- `lib/omp-updates.ts` therefore reads exactly one source: `https://api.github.com/repos/steimerbyte/omp-web/releases/latest`. The npm registry is not consulted at all, and every release link that leaves the server points at `steimerbyte/omp-web` — a payload that names another repository has its `html_url` replaced, not forwarded.
- There is no automatic install: `install.canInstall` is permanently `false` and `install.reason` says why (`manual`, `disabled`, `current-version-unknown`). The releases carry no server artifact a route could install, and the one command the upstream code knew — `npm install --global omp-web@latest` — would have replaced the running server with the foreign build.
- `POST /api/updates` stays admin-only and answers 409 with the status; `GET` stays open. The indicator renders nothing while `updateAvailable` is false, as before.
- `lib/omp-updates.test.mjs` pins all of this: which URL is asked, that a foreign package with a higher version changes nothing, and that the module names neither the upstream repository nor the npm registry.

### Auth and model config
- Credentials live in omp's SQLite `agent.db` via `AuthStorage`, not in `auth.json`. Writes go through `authStorage.set()` / `remove()` / `logout()` so the CLI and omp-web share one store and one lock.
- Provider listing is capability-driven: `lib/provider-listing-runtime.ts` folds the catalog (`@oh-my-pi/pi-catalog`), the OAuth registry (`@oh-my-pi/pi-ai/oauth`) and stored credential types into the flat shape `lib/provider-listing.ts` expects, so a dual-auth provider appears exactly once. An OAuth login whose `storeCredentialsAs` differs from its id is keyed by the id the catalog uses.
- OAuth flows are streamed by `GET /api/auth/login/[provider]` through `authStorage.login()`; `onAuth`/`onPrompt`/`onManualCodeInput` become browser input requests with short-lived tokens stored in `globalThis.__ompLoginCallbacks`.
- API-key status endpoints must never return the raw key.
- `models.yml` is YAML: `/api/models-config` parses whichever of `models.yml` / `models.yaml` / `models.json` exists and always writes back `models.yml`.
- A header value in `models.yml` that names an environment variable is written as the **bare name** (`X-Token: MY_VAR`), not `$MY_VAR`.
- `POST /api/models-config/discover` and `POST /api/models-config/test` are **admin-only**: the provider/model object arrives in the request body, but the credential they resolve is the process `AuthStorage`, keyed only by provider name, and both probes send it to the caller-chosen `baseUrl`. The guard is the route's first check after the origin check.
- Both probe routes refuse a `!`-prefixed string **anywhere** in the submitted provider/model object (`commandConfigValuePath`, 400). The SDK routes such a value through `/bin/sh -c` (`resolve-config-value.ts`); that feature is for operator-written `models.yml`, never for an HTTP body. `resolveModelDiscoveryAuth()` checks the provider object again, so a new caller cannot skip the route's check.

### Password access is verified in the proxy, stored hashed, and shared with `bin/`
`bin/web-auth-store.js` is the single source of truth for the password lock, and
it is CommonJS in `bin/` on purpose: the launcher needs it before Bun is even
resolved, and `bin/` is the only directory (besides `.next`) in the published
npm `files` list, so `lib/` cannot hold it. `bin/web-auth-store.d.ts` is what the
TypeScript half type-checks against — keep the two in sync.

- The password is stored **only** as a scrypt digest in
  `<agentDir>/omp-web-auth.json` (`0600`, atomic replace). Nothing can read it
  back, which is why `/recover` and `--reset-password` exist.
- `proxy.ts` runs on Next.js 16's Node.js runtime (proxy always does), so
  `node:fs` and `node:crypto` are available there. Do **not** import the omp SDK
  into it — `next.config.ts` only externalizes `@oh-my-pi/*` for the server
  build, and the SDK cannot be bundled. That is why the store re-derives the
  agent directory instead of calling `getAgentDir()`.
- `resolveWebAuthPolicy()` distinguishes a missing credential file (unlocked)
  from an unreadable one (`unavailable` -> 503). Never collapse those: the
  second one failing open would silently unlock the server.
- Successful verifications are cached for five minutes keyed by the digest that
  accepted them, because scrypt runs on every request otherwise. The key
  includes the digest, so a password change invalidates the cache across
  bundles.
- Every rejected credential check pays exactly one scrypt
  (`payCredentialCost()` in `lib/web-auth.ts`, against a fixed dummy digest)
  when its branch would otherwise return before the real hash: unknown or
  disabled names, environment-mode passwords, and a missing store. Measured
  without it: an unknown name answered in 0.10 ms and a known name with a wrong
  password in 36.06 ms — an unauthenticated caller could tell whether the name
  exists. Do not "optimise" a rejection by skipping it. Known limit: every
  rejection now spends ~36 ms of CPU, including the unauthenticated Basic-auth
  path `proxy.ts` checks on each request, and omp-web has no auth rate limit —
  the fix removes the oracle, not the CPU cost.
- `OMP_WEB_ADMINS` is authoritative whenever it is **set**, including empty. An
  empty value means *no admins at all*: the admin panel and every
  `requireAdmin` route stay closed. Only an absent variable falls back to
  `pi, omp, steimerbyte`. Treating `""` as unset is the bug this rule exists to
  prevent.
- `POST /api/web-access/login` and `POST /api/web-access/recovery` read at most
  4 KiB (`lib/web-access-body.ts`) and answer 413 before the credential store or
  a recovery code is touched. The configured `proxyClientMaxBodySize` is not
  this limit: it truncates the proxy's clone silently, so an oversized body
  would reach `req.json()` as a broken one instead of being refused.
- `/recover` and `POST /api/web-access/recovery` are the only unauthenticated
  paths. They still go through the host allow-list and cross-site checks, and
  the recovery code is printed on the server's stdout, never returned in the
  response.
- The session cookie is **one attribute set**, written only by
  `sessionCookieOptions()`: `HttpOnly`, `SameSite=lax`, `Path=/`, `Secure` only
  when the request arrived over HTTPS, and `Max-Age` from `SESSION_TTL_MS`
  (30 days, sliding — re-issued past half its life). Login, `proxy.ts`'s
  renewal and logout all call it, because two `Set-Cookie` headers that differ
  in an attribute are two cookies. `lax` and not `strict` is deliberate: a link
  from another app is a cross-site top-level navigation, `strict` withholds the
  cookie on exactly that request and lands a signed-in user on `/login`. It is
  not the lock on the API — `isApiRequestAllowed()` refuses
  `sec-fetch-site: cross-site` before the cookie is read.
- **Passing `proxy.ts` is not being an admin.** The proxy answers three
  questions — host allow-list, cross-site, valid credentials — and releases
  *every* valid account. A tenant passes it exactly like the operator. Every
  route that changes something host-wide (`/api/web-access`,
  `/api/web-access/users`, global skill writes, and the host-wide keys of
  `PATCH /api/settings` — see "The load policy decides what an identity
  loads") calls `requireAdmin()` from `lib/request-identity.ts`, next to
  `isAdminIdentity`; that function is not copied into routes. A route
  that writes and does not call one is a hole, the same way `isWritePathAllowed`
  is — and on 12.10.2026 a comment claiming the proxy had already covered it
  is exactly what let `bob` turn the password lock off and walk in.

### Completion sound
- `hooks/useAudio.ts` stores the toggle in `localStorage` as `omp-sound-enabled` and reuses one `AudioContext`.
- Browser autoplay policy means sound must be unlocked from a user gesture; `ChatInput` calls the unlock hook from interactive controls, and `ChatWindow` plays the tone from `onAgentEnd`.

### Quick phrases
- `lib/quick-phrases.ts` holds the shape, the validation, the defaults and the
  caption — no `fs`, no `fetch`, so the browser bundle and the route share it.
  It must **not** go through `/api/settings`: that endpoint projects a schema
  owned by a pinned package, and these phrases are not part of it. The agent
  never reads them either; they are composer input.
- **The list lives on the server, one file per account.**
  `app/api/quick-phrases/route.ts` (GET/PUT) follows the `models-config` route:
  `requireIdentity`, 403 in both handlers, 415 without a JSON content type. The
  file is `omp-web-quick-phrases.json` inside `resolveTenantAgentDir(identity)`,
  written with `writePrivateFileAtomicSync` (0o600, temp file + rename).
- The `omp-web-` prefix matches `omp-web-trusted-projects.json` in
  `lib/project-trust.ts`: the file lives in the agent directory but is not omp
  configuration and must never be read or overwritten by omp.
- **The path is checked before the directory is created.**
  `requireIdentity` calls `isQuickPhrasesPathAllowed`, which runs
  `isPathWithinRoots` against `getUserHome(identity)` — the same ordering as
  `app/api/default-cwd/route.ts`. Creating first and checking afterwards leaves
  a file in a foreign home for every refused request.
- `exists` in the GET response is the seed flag. A file that exists with an
  empty list is a decision by the user and is never topped up; a missing file
  is the only case that may seed, once.
- **Migration from the browser-only version** (`omp-quick-phrases` plus
  `omp-quick-phrases-seeded`) runs at the first server fetch: local phrases move
  to the file, and the defaults are seeded only when *both* legacy keys are
  absent. The legacy keys are cleared **after** the PUT succeeds, so a server
  crash between read and write leaves the phrases in the browser to be offered
  again. `lib/quick-phrases.test.mjs` guards those three cases.
- `hooks/useQuickPhrases.ts` is the module store (`useSyncExternalStore`,
  pattern of `useDisplaySettings`): the settings dialog and the composer are
  separate subtrees, so a store replaces a prop chain without a reload.
  `loadQuickPhrases()` is single-flight, so composer and dialog mounted at the
  same time produce one GET, not two. A failed request sets `error` and leaves
  the last seen list standing — nothing is cleared and nothing sticks in the
  loading state.
- **Typing is debounced in `components/QuickPhrasesConfig.tsx` (400 ms), not in
  the store.** `setQuickPhrases(next, false)` updates every subscriber at once
  and skips the PUT; the timer writes once. It also fires on `onBlur` and on
  unmount. Delete and Add persist immediately — a delete that waits for a
  debounce window looks to the user like the row came back.
- **A phrase without a non-empty `text` is dropped** on read and on write —
  a button that inserts nothing is a silent malfunction. An empty `label` is
  legal and falls back to the text, shortened by `quickPhraseCaption`.
- The composer row sits above the input (`ChatInput`, before the `Main input`
  anchor) and reuses `insertTextAtCursor`. Wrapping is deliberately off — the
  row scrolls horizontally (`overflowX: "auto"`), so twenty phrases stay one
  click deep instead of costing three rows of transcript height.
- The button label is user content and is therefore never translated; only the
  settings section's own strings go through i18n.

### The projects dashboard measures in the background
- `GET /api/projects` does **not** measure folder sizes. It shipped the last
  known value and left the measurement to a background run
  (`lib/projects-sizes.ts`), because the measurement used to run inside the
  request: one measurement of the 18 roots of a real registry takes **20,5 s**
  (measured 2026-10-22 on the dev host, the details in
  `lib/project-size.ts`), and the board showed nothing at all for those
  seconds.
- **The run re-reads the registry immediately before it writes.** It read the
  file once to learn *what* to measure and once more to learn what the file
  *now* says; `applySizeMeasurements` then touches `sizeBytes` and
  `sizeMeasuredAt` and nothing else. Without the second read the run wrote
  back a snapshot that was twenty seconds old and silently overwrote whatever
  the user had changed in the meantime — a changed priority, a todo counter,
  a status. That was data loss, and `app/api/projects/size-race.test.mjs` was
  written to reproduce it (it was red against the old code).
- **One run per registry, not per request.** The lock lives on
  `globalThis.__ompProjectSizeRuns` and is keyed by the *registry path* — the
  path is the unit of contention, because two admin accounts share one global
  registry file. A module-level `Map` would be empty again after the dev
  server's hot reload, and a second run would start while the first was still
  measuring. The lock is released in a `finally`.
- **The expensive thing is the number of tree entries, not the number of
  bytes.** Measured over 15 folders on 2026-10-22: the byte count explains
  the duration of a `du -sb` with r2 = 0,334, the inode count with r2 = 0,919
  (`tmp`: 20,82 GB and 0,52 s at 27.518 entries; `omp-web`: 2,41 GB and
  4,47 s at 131.766). `du` stats the entries, it does not read the contents.
  On top of that 11 of the 18 roots of a real registry lie inside other
  roots, so the workspace tree is walked nine times — nine passes over
  487.348 entries. The comment in `lib/project-size.ts` holds the
  measurement; do not believe an older version of it ("a 2.4 GB folder takes
  visibly longer to measure than a 40 MB one" — measured and wrong).
- **A folder with an unreadable subdirectory keeps the number `du` computed,
  as a lower bound.** `du` exits 1 and still prints the total of what it
  could read; `execFile` throws that stdout away with the error. The number
  is kept now, and it is a *lower bound* — the registry says so
  (`sizeIsLowerBound`) and the card shows a "≥". A number that looks exact
  and is not is worse than no number.
- **The sizes overlap.** A parent's size contains its children's bytes, so
  the sum of the sizes on the cards is counted twice. That is the existing
  semantics and it stays; `docs/spec.md` says so for the reader.
- **The TTL has to be longer than the measurement.** `SIZE_TTL_MS` was 30 s
  against a measurement that takes 6,9 s to 20,5 s, so every request found
  the previous result expired and started a new `du` swarm. It is five
  minutes now; the number, the measurement and the duty-cycle calculation
  are in the comment above the constant, and `lib/projects-schema.test.mjs`
  asserts the same value. The run is **request-triggered**, not on a timer:
  a closed dashboard costs nothing, and a TTL cannot create load on its own.
- **The poll window is derived from the measurement, it is not a second
  number.** The worst case of a measurement is `ceil(projects / MAX_PARALLEL)
  * SIZE_TIMEOUT_MS`, because the pool rounds are serial, and the poll has to
  outlast it: `sizePollLimitFor(projectCount)` in
  `lib/project-size-poll.ts`. Two fixed numbers next to each other is how
  this broke — a 120 s window against a 150 s worst case at 40 projects.
  `lib/project-size-poll.test.mjs` derives the worst case from the constants
  and checks the relation.
- **After the poll ends, the size stands, and the card shows its age.** A
  slower poll would trigger measurement runs again — the same `du` load in
  another cadence (one run per TTL = 6,8 % of the filesystem, for as long as
  the tab is open). So the card says how old the number is once it is older
  than the TTL.
- **A failed measurement is an answer, not a promise.** `isSizeMeasurementStale`
  decides on the timestamp, not on the value: a folder that could not be
  measured has a fresh timestamp and `sizeBytes: null`. The card draws that
  apart from "not measured yet" (no timestamp at all) — one is "no size", the
  other is a placeholder. With the 30 s budget, 16 of the 18 folders of the
  measured registry have a number and 2 have none (two roots that do not
  exist on the disk); the "seven without a size" was the state of the *old*
  10 s budget, not of this one.
- **Three states of a size, and the card names all three.** *Measured*
  (`sizeBytes` is a number, `sizeMeasuredAt` set); *measured but incomplete*
  (`sizeIsLowerBound: true` — `du` could not read part of the tree, so the
  number is a lower bound and the card shows a "≥"); *not measurable*
  (`sizeBytes: null` with a timestamp — the attempt happened and produced
  nothing). A fourth state is the placeholder for a measurement that has not
  run yet (no timestamp at all).
- **The guard is shared.** `requireProjectsIdentity` in
  `lib/projects-guards.ts` is the only place that checks the account *and*
  the derived registry path; `app/api/projects/route.ts` and
  `app/api/projects/sizes/route.ts` both call it. A copy in a route is a
  second thing to get out of date.
- **The poll is its own endpoint.** `GET /api/projects/sizes` reads one small
  JSON file; `GET /api/projects` starts a git process per project. 30 polls
  over 18 projects would be 540 git invocations. The rule of the poll itself
  (2 s interval, 60 polls at most, ends when the server says `pending:
  false`) is in `lib/project-size-poll.ts`, not in the component, so it can be
  tested without a DOM.

### Animations
- **`motion` is the only animation source.** The old `.omp-*` classes and their
  `@keyframes` are gone from `app/globals.css`. Do not add a new keyframe for a
  one-off: build it from `components/motion/`.
- The primitives are `Shimmer` (loading wash), `Skeleton` (loading placeholder,
  reserves its box when animations are off), `Reveal` (panel entrance),
  `Pressable` (tap feedback, `tint` for the accent flash), and `Enter` /
  `ModalBackdrop` / `ModalPanel` / `Spin`. Shared timings live in
  `components/motion/animations.ts` — import from there instead of writing your
  own duration.
- **All of them forward their ref and the rest of the motion props.** That is
  deliberate: several popovers measure their own box to decide which way to
  open, and a primitive that cannot hand back a ref gets reimplemented inline,
  which is how the duplicated `session-info-pop` keyframes appeared in the
  first place. If a primitive does not fit a callsite, widen the primitive.
- **The motion language is roles, not numbers.** `animations.ts` owns three
  curves — `EASE_STANDARD` `(0.2, 0, 0, 1)` for hover, state changes and small
  surfaces; `EASE_EMPHASIZED` `(0.16, 1, 0.3, 1)` for panels, dialogs and
  drawers, which must move from the first frame and land softly; `EASE_EXIT`
  `(0.4, 0, 1, 1)` for everything leaving — four durations (`DURATION_HOVER`
  120 ms, `DURATION_ENTER` 180 ms, `DURATION_ENTER_PANEL` 220 ms,
  `DURATION_EXIT` 140 ms), `DURATION_ALERT` 360 ms for the login rejection, and
  `SPRING_PRESS` (`visualDuration` 160 ms, `bounce` 0.22) for `whileTap`.
  A press springs and a colour tweens: a spring on a colour value visibly
  double-flashes. Enter and exit are separate — an exit as slow as the entrance
  reads as lag.
- **The stylesheets read the same vocabulary through CSS variables.**
  `app/globals.css` mirrors the tokens as `--duration-enter`,
  `--duration-enter-panel`, `--duration-exit`, `--duration-alert`,
  `--ease-standard`, `--ease-emphasized` and `--ease-exit`, declared once in
  `:root` because motion does not vary with the theme (`--duration-hover` keeps
  its two theme-block copies). `components/motion/motion.test.mjs` parses both
  files and fails when a value drifts; it also rejects a bare duration or a
  `cubic-bezier()` inside a `transition:`, in the shared CSS and in every
  `.tsx`/`.ts` under `components/` and `app/`. Radix surfaces
  (dialog, menu) get the same tokens through `--tw-animation-duration` /
  `--tw-ease` in `globals.css`, never through a second Tailwind number.
- **Only `transform`, `opacity` and `filter` animate — no layout property
  does.** A `width`/`height`/`top`/`left`/`flex-grow` transition reflows every
  frame; the mermaid zoom and the two progress bars moved to
  `transform: scaleX()`, the toggle knob to `translateX`, and the drawer and
  switch shadows stopped animating. The desktop split's `flex-grow` is the one
  documented exception — `globals.css` says why and names
  `grid-template-rows: 0fr -> 1fr` for a genuine height collapse.
- **The login card carries exactly one animation.** The scanline on `::after`
  (3.2 s, three passes, `linear`) is the page's only motion; the `Reveal`
  entrance is gone, so the card has no inline `transform` for a keyframe to
  fight with and the collision recorded under "Comments that state a number"
  is structurally impossible. `app/login/login-motion.test.mjs` asserts both
  halves: no `Reveal` in the page, no `animation:` on the card.
- **The mode lives in `localStorage` as `omp-animations`**, not in
  `/api/settings`. That route projects a schema out of the pinned
  `@oh-my-pi/pi-coding-agent`, so a new path there means patching a foreign
  package for a value the server never reads. It is a surface preference, the
  same line as `omp-sound-enabled` and `omp-theme`.
  `components/motion/animation-mode.ts` holds the rules (no React, so they are
  testable) and `AnimationProvider.tsx` the React binding, mounted in
  `app/page.tsx`, `app/login/page.tsx` and `app/recover/page.tsx`.
- `MotionConfig reducedMotion="always"` stops what motion owns; the
  `html[data-omp-animations="off"]` block at the end of `globals.css` stops the
  rest — the login CSS module, the panel-width transitions, every inline
  `transition:` string. A millisecond, not zero, so a `transitionend` listener
  still fires.
- `hooks/useTheme.ts` checks the same attribute before running the view
  transition. Without it a theme change would sweep while everything else
  stands still.
- **Never set `will-change` by hand and never write a colour literal.** Motion
  manages `will-change`; pinning it on a permanently animated element holds a
  compositing layer for the life of the page. Colour literals break imported
  themes, because `applyOmpPalette` rewrites the variables at runtime. The one
  hand-set case left in the tree was the image preview's pan frame
  (`FileImagePreview.module.css`); it is gone, because the forced layer on a
  full-size photo cost more than the promotion Chrome does on its own.

### The working indicator

- **There is exactly one "an agent is working" animation: `ThinkingDots`.**
  A 7×7 dither grid whose cells twinkle out of step. It is used in three
  places — the composer bar, the chat's phase line and the session and project
  rows — so a second indication of the same state is a defect, not a variant.
- **Only `opacity` animates.** The glow is a static `box-shadow` on each cell,
  so it fades with the cell instead of being a second animated property; the
  grid layer itself animates nothing. Colours come only from `var(--accent)`
  and `color-mix`, because `applyOmpPalette` rewrites the palette at runtime.
  `lib/theme-dither.test.mjs` keeps the texture selectors static and the
  indicator animated, so the two point grids cannot be merged by accident.
- **The fan is deterministic, never `Math.random()`.** A random field differs
  between the server render and the browser's first render and React throws the
  tree away; `dotTiming()` uses an integer hash of the index instead, and its
  test pins the same numbers.
- **The box is always mounted and always the same size.** 20×20 in the
  composer, smaller fixed sizes in the rows, `flexShrink: 0`,
  `aria-hidden="true"`, no `role="status"`. Hiding the dots is an opacity
  change on the grid, never a conditional render, so the composer does not jump
  when work starts.
- **`off` is read in the component and covered in the stylesheet.** A CSS loop
  is outside `MotionConfig`'s reach (`repeat: Infinity` is not a layout
  animation), so the component asks `useAnimationMode()` and drops the
  `is-live` class; `app/globals.css` shortens the class in both
  `html[data-omp-animations="off"]` and
  `@media (prefers-reduced-motion: reduce)`.
- **The animated state is separate from `isStreaming`.** `isStreaming` is the
  busy state of the whole surface and is true while a shell command runs; the
  indicator is about an agent working, so `ChatInput` gets its own
  `isAgentRunning` flag, which `ChatWindow` fills from `useAgentSession`'s
  `agentRunning`.

### A pasted image is a file in the session's `local://` root

- **The browser sends base64; `persistPromptImages` turns it into a file
  before the prompt leaves the server.** `lib/chat-attachments.ts` writes
  `<Session-Artefakte>/local/pasted-image-<Bun.hash>.<ext>`: the stem is
  `Bun.hash` over the bytes, so the same screenshot twice is the same file and
  the second write is an `EEXIST` no-op (`flag: "wx"`, `mode: 0o600`); the
  extension comes from the SDK's whitelist (`blobExtensionForImageMimeType`,
  fallback `png`), never from the client's `mimeType`, and
  `resolveLocalUrlToPath` checks the root as well. The block is tagged with
  `tagImageAttachmentSource(image, url, "image")`, and the SDK then emits the
  same hidden `image-attachment` notice with the `local://` path that the TUI
  produces — the model can reopen the file and keeps the reference across a
  compaction. A failed write degrades to the untagged image, never to a
  rejected prompt.
- **Named gap: the tag is a symbol, and a JSON frame drops it.** `RpcClient`
  serialises every command with `JSON.stringify`, so a worker-hosted tenant
  session writes the file and still sends images without the source symbol —
  the worker never emits the notice. An in-process session keeps the symbol and
  does. Closing this needs the path in the wire format, not another tag.
- **Every real image is a `blob:sha256:` ref on disk.** The SDK's
  `BLOB_EXTERNALIZE_THRESHOLD = 1024` base64 characters
  (`session-persistence.ts`) means every image payload of 1024 characters or
  more is externalised, and the ref is re-inlined from the blob store of
  whichever process opens the file. A worker-written tenant session therefore
  needs `resolveSessionBlobRefs(entries, identity)`
  (`lib/session-reader.ts`) against the account's own agent dir; it runs in
  `GET /api/sessions/[id]` and `GET /api/sessions/[id]/context`. Without it the
  browser builds `data:image/png;base64,blob:sha256:…`; `MessageView`'s
  `renderableImageSource`/`UnavailableImage` render a labelled placeholder for
  exactly that, for empty data and for inline base64 beyond
  `MAX_ATTACHED_IMAGE_BYTES`, never a broken `<img>`.
- **Tool-result images are not shown.** The client always asks with
  `deferMedia` (`hooks/useAgentSession.ts`), the route drops base64 images from
  tool results (`omitToolResultBase64Images`), and `ToolCallBlock` renders text
  only. Agent-produced images in the transcript need a media route — the next
  lever, not a renderer fix.

### The composer toolbar has fixed widths and a fixed order

- **The model trigger always shows the name, never an icon alone.** The slot
  is `height: 40`, `maxWidth: 240` desktop / `100%` mobile, padding
  `8px 14px` / `8px 10px`, `fontSize: 13`, label colour `var(--text)`; the
  label is the current model name or the catalogue's `chat.selectModel` /
  `chat.noModels`, while `title` stays `<name> — <action>`. Its skeleton is
  160×40 (full width on mobile), so the bar keeps its height when the list
  arrives.
- **Image and file attach are 40×40 buttons with an 18 px glyph and an
  `aria-label`.** The left cluster is `1 1 auto` on mobile and `0 1 auto` on
  desktop; the 44 px touch rule lives in `app/globals.css`.
- **The mobile "More controls" button is an icon because its text label was
  the width problem.** It keeps `title`, `aria-label` and `aria-expanded` but
  renders an 18 px sliders glyph in a 40×40 hit area — the German label
  squeezed the model name to "DeepSeek…" at 390 px.
- **The context meter is the last child of the desktop toolbar row**, after
  the right-hand group that pushes itself right with `marginLeft: "auto"`; its
  former centred row is gone. Mobile keeps its own right-aligned meter row.
- **Known limit: below roughly 760 px the fixed controls meet.** They add up
  to a measured ≈652–682 px (model slot up to 240, two 40/44 px attach
  buttons, the remaining controls and gaps), so under that width the meter
  touches the right cluster instead of standing clear. There is no second
  breakpoint yet; a narrow layout needs a different row, not smaller padding.

### Paste and drop are one file partition

- **`image/*` goes the image path, everything else the upload path — in two
  entry points that share the rule.** `handlePaste` takes every clipboard item
  with `kind === "file"` (a copied PDF used to be dropped silently),
  `ChatWindow`'s drop hands its files to `ChatInput`'s imperative `addFiles`,
  and both split the same way: images through downscale + the prompt path, the
  rest through `uploadFileToCwd` and `appendUploadReferences` as `@path`. The
  upload input carries no `accept` filter: the limit is the size, not the
  extension. `addFiles` is the handle name (`ChatInputHandle`), not
  `addImages`.

### Dialogs and row menus
- **A popover anchored to the top bar must be `position: fixed` and measured
  from its trigger.** The bar clips its children (`overflowY: hidden`) and
  scrolls horizontally, so an absolutely positioned menu inside the 36 px strip
  is unreachable — hit-testing at its centre returned the chat column. Both
  current cases (CPU/RAM history, terminal menu) go through
  `hooks/useFixedPopover.ts`: the trigger's `getBoundingClientRect()` gives
  `top`/`left`, the box is clamped into the viewport on both axes, its height
  is capped by the space left below, and it is re-measured on `scroll` in the
  capture phase because the bar slides under it. At ≤640 px the system badge
  gets `order: -1` in the flex row, before the tools: measured, the bar was
  656 px wide at 390 px and the badge sat at x 342.66; compact (dot + name +
  percentage, ≈140 px) and first, CPU and RAM are both in the first paint.
  Ordering the badge is the one mobile-only exception; desktop keeps the DOM
  order and every other top-bar control stays put.
- **One dialog size, one layer, one row menu.** `.window` in
  `components/SettingsConfig.module.css` is the single full-screen size: 95 %
  of each axis, so 2.5 % margin per side — a window at 100 % puts its controls
  on the edge, where on a phone the status bar, the gesture area and the thumb
  are. `width: min(1180px, 95%)` keeps the desktop cap in the same line as the
  phone branch; `%` not `vw` (a scrollbar counts into `vw`), `dvh` not `vh`
  (the address bar shrinks the visible height). The class has exactly two
  users and both want that size, so there is no helper class on top;
  `viewportInset` is gone and a test fails if it comes back. Only the settings
  window carries `.withRail` for the 238 px / 82 px navigation columns — the
  accounts confirmation inherited them and wrapped its text to one word per
  line.
- **`DialogContent` owns the layer of the pair.** `components/ui/dialog.tsx`
  writes the same `z-index` (`layer`, default 260: above the mobile topbar
  210 and file panel 250, below row menus 300) onto the overlay *and* the
  window; the window follows in the DOM and wins the tie. Callers pass numbers
  only: confirm/new-project 260, settings and users 1000, skills delete 1200,
  explorer window 1300, image preview 1302, properties 1400. A `bare` panel
  centres itself and there is no `page` context — a `z-index` on the overlay
  alone also stacks the window underneath it, and under `backdrop-filter`,
  which is how v0.29.0 shipped dialogs that were a full-screen blur.
- **`components/ui/dropdown-menu.tsx` is the row-menu primitive.** Its trigger
  is always visible — hover-only buttons were the mobile defect, a touch device
  never hovers — and its portalled content stops propagation: React portals
  bubble through the *React* tree, so without the stop a click on a menu item
  also fires the row handler whose button opened the menu. Hit targets are
  26 px (session row) and 24 px (tree row) on desktop, 44 px on touch.
- **A row menu sits on layer 300, above the dialog's default 260.** The
  default dialog layer already clears the phone's drawer (200, its backdrop
  199), topbar (210) and file panel (250); the menu stays above it, so a row
  menu is never covered by a dialog surface. The explorer window
  keeps 1310 so its menu clears its own panel (1300). And because
  `body { pointer-events: none }` while such a menu is open, a touch row action
  needs `pointer-events: auto` on itself (`.tree-row-action`,
  `.sidebar-row-action`) — otherwise the compatibility click after the tap
  lands on the drawer backdrop and takes the menu with it.
- **A menu anchored to a row is portalled to `body` with `position: fixed`,
  clamped into the viewport — never `absolute` inside the virtualized list.**
  Measured: the project menu hung absolutely at 110 in a scrolling list, was
  clipped by it, sat at x = -10 outside the viewport, and its button was
  `opacity: 0` / `pointer-events: none` until hover, so on a desktop without
  hover the trigger could not be hit at all (`elementFromPoint` returned the
  row).

### Comments that state a number need a test that checks that number
- **A comment naming a figure, a duration or a measurement requires a test that
  asserts the same figure.** Otherwise the next reader is worse off than the
  author: the comment reads as evidence, and it is only a recollection. Three in
  this repo asserted the opposite of what was measured, and each one caused a
  later change to be built on it.
  - `app/login/login.module.css` explained that the idle loop moved a different
    axis than `Reveal`, so the two would not collide. Measured in Chromium: the
    inline `transform: translateY(-7.8px)` was overwritten by keyframes on
    `transform`, and the translate component was `0` in every sample of the
    entrance. The fix is one animation rather than a shared axis: `Reveal` was
    removed from `/login`, and the test asserts the page mounts no `Reveal` and
    that the card itself carries no keyframe.
  - `app/api/web-access/route.ts` claimed an authorization that was not
    performed. A comment asserting a *vulnerable* state is read as a safety
    guarantee by the next person.
  - `normalizeAccountEntry` claimed trustworthiness that did not exist.
- **Prefer writing the measurement into the test rather than only into the
  comment.** A comment cannot fail; a test can, and it is the only one of the
  two that notices when the behaviour moves away from the claim.
- Record where the number came from and when it was taken. "Measured in
  Chromium, all 40 ms across the 240 ms entrance" tells the next reader whether
  the claim is worth keeping; a bare number does not.

### Test fixtures come from the writer, not from memory
- **A fixture that reproduces a file must be produced by the function that writes
  it**, or the test asserts a shape no writer ever emits and passes forever.
  `lib/session-reader.test.mjs` wrote `type: "session"` into line 1 while every
  real writer puts a `title` record there, so `readSessionHeader()` — which
  reads exactly one line and accepts only `type === "session"` — returned
  `null` for every session that actually exists, with a green suite throughout.
  Measured 2026-10-12 across 400 real session files: first record is `title` in
  400 of 400.
- The same applies to any on-disk format: hand-writing the bytes tests your
  memory of the format, not the parser.
- If calling the real writer is impractical, fix the fixture and **comment the
  deviation in the test**, saying which writer it stands in for and why.

### Exported session HTML
- `/api/sessions/[id]/export` delegates to omp's export helper, then patches recursive tree helpers in the generated HTML to iterative versions so very deep linear sessions do not overflow the browser call stack.

### HTTP proxying
Bun's `fetch` reads `HTTP_PROXY` / `HTTPS_PROXY` **once at process start** and
never proxies loopback — which is what local providers need. It ignores
`NO_PROXY`. `lib/http-dispatcher.ts` is therefore a no-op under Bun; its undici
`EnvHttpProxyAgent` path only exists for a dev server run on Node, because Bun
resolves `undici` to its own shim where `setGlobalDispatcher` does not affect
`fetch` and `install` does not exist.

## omp Session File Format

Location: `~/.omp/agent/sessions/<encoded-cwd>/<timestamp>_<uuid>.jsonl`

```jsonl
{"type":"title","v":1,"title":"...","source":"auto","updatedAt":"..."}
{"type":"session","version":3,"id":"<uuid>","timestamp":"...","cwd":"/path","parentSession":"/abs/path/to/parent.jsonl"}
{"type":"model_change","id":"<8hex>","parentId":null,"model":"anthropic/claude-sonnet-5","role":"default","timestamp":"..."}
{"type":"message","id":"<8hex>","parentId":"<8hex>","message":{"role":"user","content":"..."}}
{"type":"message","id":"<8hex>","parentId":"<8hex>","message":{"role":"assistant","content":[...],...}}
{"type":"message","id":"<8hex>","parentId":"<8hex>","message":{"role":"toolResult","toolCallId":"...","content":[...]}}
{"type":"compaction","id":"<8hex>","parentId":"<8hex>","summary":"...","firstKeptEntryId":"<8hex>","tokensBefore":N}
{"type":"mode_change","id":"<8hex>","parentId":"<8hex>","mode":"vibe","data":{"previousTools":["read","bash","edit"]}}
{"type":"session_info","id":"...","parentId":"...","name":"user-defined name"}
```

**The first line is a `title` record, not the `session` record.** Measured
2026-10-12 across 400 real files under `~/.omp/agent/sessions/`: `title` in 400
of 400. A reader that parses only line 1 and checks for `type === "session"`
therefore finds nothing in any file that exists. Use
`readSessionRecord()` in `lib/session-reader.ts`, which scans the leading lines
for the `session` record; `readSessionHeader()` is the one-line variant and
returns `null` for every real session.

`model_change` carries a `provider/modelId` string plus the **role** it came
from; `SessionContext.models` is a role → selector record, and `models.default`
is what the UI shows as the session's model.

`mode_change` is how a session records the mode it is in — `vibe` with
`data.previousTools` on entry, `none` on exit (`plan` and `goal` use the same
record). Nothing else in the file says "this session is in vibe mode", so a
reader that skips the entry restores the wrong toolset. The entry is also the
only place the pre-vibe tool names survive a restart.

Read it **through the branch**, not by scanning the file from the end:
`SessionManager.buildSessionContext()` reports `mode`/`modeData` from the last
`mode_change` on the path to the active leaf, which is the only answer that
survives `navigate_tree` — a sibling branch can hold a later entry than the
branch the session is actually on. The browser does not need to write the exit
either: the registry's own exit (`#persistModeExit`, inside `killAll`) appends
the worker tombstones and the `none` atomically, and its zero-record path skips
the write when the branch already ends in `none`.

Vibe workers add their own records beside it: `{"type":"custom",
"customType":"vibe-session-lifecycle"}`, written by the SDK's registry, one per
spawn / turn / tombstone. `VibeSessionRegistry.rehydrate` reads them to decide
which worker sessions can be resumed and which died with the mode, so a
browser-started session and a TUI session resume the same way. Do not strip
`custom` entries as noise when rewriting a file.

---

## CSS Variables (`app/globals.css`)

The palette is the Noctalia Shell theme (`m3-tonal-spot`, warm gold and sage
from the active wallpaper palette; design dossier
`docs/design/2026-12-noctalia-shell.md`): dark surface `#16130B`, panel
`#221F17`, gold `--accent: #DCC66E`; light surface `#FFF9EE`, panel `#F4EDDF`,
gold `--accent: #6E5D0E`. `--accent` is the interactive colour (links, focus,
primary buttons). Status roles follow the same palette: `--success`
(`#AAD0B2`/`#44664E`), `--warning` (`#D2C6A1`/`#675E40`), `--danger`
(`#FFB4AB`/`#BA1A1A`) and `--on-error` (`#690005`/`#FFFFFF`, ink on `--danger`
fills). Chip families (`--chip-{accent,sage,amber,indigo,red}-{bg,ink,bar}`),
Markdown (`--omp-md-*`), Git (`--git-*`) and focus (`--focus`/`--focus-soft`)
tokens follow the same roles; `--plate`, `--plate-ink`, `--plate-hover` alias
the accent trio and `--mark-cross`/`--mark-tick` alias `--mark-ink`.
`--text-muted` and `--text-dim` are contrast-floored (`≥6`/`≥5` on `--bg` and
`--bg-panel`), and `lib/theme-contrast.test.mjs` holds every pair at AA.

An imported omp palette still wins at runtime (`applyOmpPalette`), so a
component must never write a raw colour literal. Default names stay `titanium`
(dark) and `light` (light); `noctalia` and `noctalia-light` are selectable
aliases pointing at the same two palette objects in `lib/omp-theme.ts` and
offered in Settings → Themes. Each map holds 55 colour/alias tokens (50 colour
values + 5 aliases); `lib/omp-theme.unit.test.mjs` compares them key by key
with `app/globals.css`, because the login page paints before `/api/theme` is
asked. `THEME_CONFIG_VERSION = 3` in `hooks/useTheme.ts` and the SSR bootstrap
in `app/layout.tsx` rejects versionless and stale v2 caches, falling back to
`#16130B`/`#FFF9EE`. The fallback mapper and `DEFAULT_THEME_PALETTE_FIXES`
stay unchanged; `app/manifest.ts` and `themeColor` use `#16130B`.

```
--bg --bg-panel --bg-hover --bg-selected --border --border-strong
--text --text-muted --text-dim
--accent --accent-fg --accent-hover --accent-text --accent-soft --accent-softer
--focus --focus-soft --plate --plate-ink --plate-hover --on-error
--user-bg --assistant-bg --tool-bg --bg-subtle
--success --danger --danger-text --warning --violet
--chip-accent-* --chip-sage-* --chip-amber-* --chip-indigo-* --chip-red-*
--omp-md-heading --omp-md-link --omp-md-code --git-*
--font-body --font-mono --font-display
--radius-control --radius-panel
--duration-hover --duration-enter --duration-enter-panel --duration-exit
--duration-alert --duration-sidebar-hover --duration-sidebar-enter
--duration-sidebar-exit --duration-sidebar-instant
--ease-standard --ease-emphasized --ease-exit --ease-instrument
```

Radii are `--radius-control: 12px` and `--radius-panel: 16px`, with
pills/capsules at a literal `999px` (bottom sheets `20px 20px 0 0`). Surfaces
use the tonal M3 container ramp instead of decorative 1-px borders; cards take
`--shadow-1`, popovers/dialogs `--shadow-2`.

Typography has two families: Inter for both body and display (`--font-body`
and `--font-display` = `"Inter", "Adwaita Sans", "Noto Sans", system-ui,
sans-serif`; display weight 600 with `letter-spacing: -0.01em`) and Geist Mono
(`--font-mono`) for labels, code and numbers. Both are self-hosted under
`public/fonts/` (SIL OFL, licence files beside the WOFF2) — a local-first tool
must not fetch a font from a CDN at build or at runtime. The type scale
(`11/13/14/16/20px`), the 36-px login/recover title (mobile 28 px) and the
14-px root stay; there is no `--font-serif`, P052 or Stack Sans Notch.

Motion tokens live in `components/motion/animations.ts` and `app/globals.css`
in sync: 120 ms hover, 180 ms enter, 220 ms enter-panel, 140 ms exit, 220 ms
alert, sidebar 120/220/140 ms plus 0 s instant. Easing tokens:
`--ease-standard` = cubic-bezier(0.2, 0, 0, 1),
`--ease-emphasized`/`--ease-instrument` = cubic-bezier(0.16, 1, 0.3, 1),
`--ease-exit` = cubic-bezier(0.4, 0, 1, 1). Reduced motion switches motion off;
the login scanline and the centered `.cal-wafer` contract stay.

Atelier/OpenScale residue is gone: no grain overlay, crosshairs, corner ticks,
staircase clip-paths, rainbow wafer, π/icon chat watermark, `//` eyebrow
glyphs, 3-px left accent brackets or square `border-radius: 0` edges.
Utilities are `.omp-*` (not `.atelier-*`); the former module
`AtelierSidebarExplorer.module.css` is `SidebarExplorer.module.css`. Historical
design docs under `docs/design/` describing discarded directions remain
unchanged as history.

### Texturen: Token bleibt, Fläche leer

`--dither-dot` und `--dither-tile` in `app/globals.css` bleiben die **einzige**
Definition des Punktmusters (`--dither-tile: 4px 4px`, 4-px-Raster; historisch
6 % Textfarbe) — mit der Noctalia-Shell steht `--dither-dot: none`, es gibt also
weder Nothing-Dither noch Papierkorn auf einer Fläche. `.dot-field` (Login,
Recover, leerer Chat, Dialog-Hintergrund) und `.omp-project-card::after` lesen
weiterhin nur dieses Token; eine zweite Kopie der Zahlen verhindert
`lib/theme-dither.test.mjs`, das auch die statischen Regeln (kein
`animation`/`transition` im Muster, `pointer-events: none`) und den einen
Punktstrich der Markdown-Trennlinie festhält. Wer die Textur zurückwill,
stellt den Verlauf an genau dieser einen Stelle her, nicht an Einzelflächen.
Labels bleiben Geist Mono; die Anzeige-Typografie ist Inter 600 (Login- und
Recover-Titel 36 px), nicht mehr Doto, Space Grotesk oder Space Mono.

<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **omp-web** (2786 symbols, 7305 relationships, 233 execution flows). Use the GitNexus MCP tools to understand code, assess impact, and navigate safely.

> Index stale? Run `node .gitnexus/run.cjs analyze` from the project root — it auto-selects an available runner. No `.gitnexus/run.cjs` yet? `npx gitnexus analyze` (npm 11 crash → `npm i -g gitnexus`; #1939).

## Always Do

- **MUST run impact analysis before editing any symbol.** Before modifying a function, class, or method, run `impact({target: "symbolName", direction: "upstream"})` and report the blast radius (direct callers, affected processes, risk level) to the user.
- **MUST run `detect_changes()` before committing** to verify your changes only affect expected symbols and execution flows. For regression review, compare against the default branch: `detect_changes({scope: "compare", base_ref: "main"})`.
- **MUST warn the user** if impact analysis returns HIGH or CRITICAL risk before proceeding with edits.
- When exploring unfamiliar code, use `query({query: "concept"})` to find execution flows instead of grepping. It returns process-grouped results ranked by relevance.
- When you need full context on a specific symbol — callers, callees, which execution flows it participates in — use `context({name: "symbolName"})`.

## Never Do

- NEVER edit a function, class, or method without first running `impact` on it.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis.
- NEVER rename symbols with find-and-replace — use `rename` which understands the call graph.
- NEVER commit changes without running `detect_changes()` to check affected scope.

## Resources

| Resource | Use for |
|----------|---------|
| `gitnexus://repo/omp-web/context` | Codebase overview, check index freshness |
| `gitnexus://repo/omp-web/clusters` | All functional areas |
| `gitnexus://repo/omp-web/processes` | All execution flows |
| `gitnexus://repo/omp-web/process/{name}` | Step-by-step execution trace |

## CLI

| Task | Read this skill file |
|------|---------------------|
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus/gitnexus-cli/SKILL.md` |

<!-- gitnexus:end -->
