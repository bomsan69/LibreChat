# CLAUDE.md

Before working on this project, you must read the following file first:

- `ARCHITECTURE.md` — the whole project structure, module responsibilities and data flow

When you change code, follow the structure and conventions in `ARCHITECTURE.md`, and when a module
or directory is added, update `ARCHITECTURE.md` in the same change.

A Korean translation of this file is at [`docs/kr/KR_CLAUDE.md`](docs/kr/KR_CLAUDE.md).

---

## Documentation rules

Write every Markdown file in English.

Keep Korean translations of `README.md`, `ARCHITECTURE.md` and `CLAUDE.md` under `docs/kr/` with a
`KR_` prefix: `docs/kr/KR_README.md`, `docs/kr/KR_ARCHITECTURE.md`, `docs/kr/KR_CLAUDE.md`. When an
original changes, update its translation **in the same change**. The root file is authoritative and
the translation follows it.

## What this repository is

- A **fork of LibreChat v0.8.9**. `origin` is `git@github.com:bomsan69/LibreChat.git`; upstream is `LibreChat-AI/LibreChat`.
- Its purpose is **in-house customization**. Upstream will keep being merged, so **keeping each change small is the top constraint**.
- There is no fork-specific application code yet (`boranet` does not appear in `api/`, `client/` or `packages/`). No `upstream` remote is registered.
- The full set of coding rules lives in `AGENTS.md`. This file carries only what **every change must obey**.

## Related project: the Admin Panel

A separate project, the **LibreChat Admin Panel** (upstream
`https://github.com/LibreChat-AI/admin-panel`; the officially published Docker image is
`registry.librechat.ai/librechat-ai/librechat-admin-panel`), runs alongside this app and manages
`librechat.yaml`-equivalent config and role/group permissions through its own web UI. **Its
source is not in this repository.** The local clone used for this fork's work on it is at
`/Users/jeahyungchung/Project/claude_code/boranet-admin-panel`, whose own `origin` is the fork
`https://github.com/bomsan69/admin-panel`. Production builds from that fork's source, not the
published image — see README's "This fork's deployment" section.

**Access to that local clone is read-only — never edit its source.** This holds even when a bug
there is actively blocking something, including verifying a change from this repo end-to-end
(e.g. running its dev server to test against this app's API). Reading it to understand how it
consumes this app's API, or to diagnose a bug precisely enough to describe the fix, is fine and
expected; writing to any file under it is not, no matter how small the fix or how urgent the
blocker.

When a requirement here needs a change to the Admin Panel's own source — a new page, a new form,
a bug fix, anything that only exists in that separate codebase — write a dated requirements
handoff doc instead, as a new file under
`/Users/jeahyungchung/Project/claude_code/boranet-admin-panel/docs/frontend_requests/`, named
`YYYY-MM-DD-<short-description>.md`. Cover: the requirement (or the bug, with how to reproduce
it), the fix if one was worked out while diagnosing (exact file, exact change), the API contract
on this app's side it should call, and any dependency this app still needs to ship first (API
routes this app has not built yet, for instance). Whoever works that project picks the file up
from there and applies it there.

## Commands

| Purpose | Command |
| --- | --- |
| Build all packages | `npm run build` (turbo) or `npm run build:packages` |
| Backend dev server | `npm run backend:dev` |
| Frontend dev server | `npm run frontend:dev` (run `npm run build:packages` first) |
| Frontend production build | `npm run frontend` |
| Tests, per workspace | `npm run test:api` / `test:client` / `test:packages:api` / `test:packages:data-provider` / `test:packages:data-schemas` / `test:packages:chat` |
| Typecheck the workspace you changed | `npm run typecheck -w packages/api` (every workspace has a `typecheck` script) |
| Lint | `npm run lint` / `npm run lint:fix` |
| Sort imports | `npm run sort-imports -- <paths you touched>` |
| Static checks | `npm run static-checks` / `npm run static-checks:full` |
| E2E | `npm run e2e:mock` (mocked) / `npm run e2e` (live) |
| Performance gate | `npm run lighthouse` |
| Reinstall dependencies | `npm run update:local` |

Node 24.22.3 (`.nvmrc`), Bun 1.4.4 (`.bun-version`).

## Never do this (several are enforced by ESLint or the static checks)

1. **Do not add logic to `api/` (CJS).** Branches, helpers, validation steps and service calls all belong in `packages/api` (TypeScript); `api/` keeps requires, route registration and the call into the TS module. `api/server/services/MCPRequestContext.js` is the shape.
2. **No `Model.bulkWrite()` and no `Model.collection.*`.** They bypass Mongoose middleware, so tenant isolation cannot intercept them. Use `tenantSafeBulkWrite()`.
3. **Never forward a raw exception to a client** — no stacks, query text, credentials, request bodies, headers or provider payloads. Use `getSafeErrorMetadata` (`packages/api/src/utils/errors.ts`).
4. **Do not catch an exception and return a truthy record, `null`, or `{ message }` in its place.** An outage then ships as HTTP 200. `null` is only for a documented absence, such as a successful lookup with no record.
5. **No hard-coded colors, raw Tailwind palette utilities or arbitrary theme CSS.** Compose `@librechat/client` primitives and semantic theme roles.
6. **Do not use the Radix `DropdownMenu` family for action or sort menus.** Use `DropdownPopup` + `Ariakit.MenuButton` (`HeaderMenu.tsx`, `useExportShare.tsx`).
7. **Edit only the English keys in `client/src/locales/en/translation.json`;** leave the other 47 locales alone. All visible copy goes through `useLocalize()`.
8. **Do not create two paths in one directory that differ only by case or extension** (`Files.tsx` beside `files.ts`, `Row.tsx` beside `row/`). It breaks on macOS while Linux CI passes; the `casing` check rejects it.
9. **`packages/chat` never imports the app (`client/src`), and `packages/chat/src/core` contains no JSX.**
10. **Keep Mongoose types (`FilterQuery`, `Types.ObjectId`, `Document`) out of exported signatures** in `packages/api`, `packages/data-provider` and `client`. Database contracts belong to `packages/data-schemas`.
11. **A green build is not a typecheck.** `packages/api`, `client`, `packages/chat` and `packages/data-schemas` build with `tsdown`, which emits without checking types.
12. **New state is always Jotai**, even in a file that already imports Recoil. Use the helpers in `client/src/store/jotai-utils.ts` for persisted atoms.

## Branching

**Code changes belong on a new branch, never directly on `main`.** Name the branch with a date
prefix, `YYYY-MM-DD-<short-description>`:

```bash
git switch -c "$(date +%F)-<short-description>"   # e.g. 2026-12-06-erp-mcp-timeout
```

**If a code change is requested while `main` is checked out, stop and confirm with the user before
editing anything.** Do not start work on `main` just because it is the current branch; ask whether
to create a dated branch first. Only proceed on `main` when the user explicitly says so.

## Workflow for a code change

1. Check the current branch. On `main`, confirm with the user and create a `YYYY-MM-DD-*` branch.
2. Use `ARCHITECTURE.md` to find which layer the behavior belongs to, and write it in that workspace.
3. `npm run sort-imports -- <paths you touched>`
4. `npm run typecheck -w <workspace you changed>`
5. Focused tests in the owning workspace — not the whole monorepo.
6. `npm run lint` and `npm run static-checks`
7. If a module or directory was added, update `ARCHITECTURE.md`; if a documented file changed, update its `docs/kr/KR_*.md` translation.

For startup, auth, config, file or message-loading paths, also run `npm run lighthouse`: the CI lane
adds 250 ms per Mongo query and checks the visible conversation's LCP.

Commit and push only when asked. The pre-commit and pre-push hooks run these same checks, so commit
first rather than bypassing them.

## In-house customization policy

Upstream keeps being merged, so **how little upstream code a change touches is the measure of its quality.**

1. **If configuration can solve it, do not change code.** A new limit, timeout, toggle or capability earns a field on `configSchema` (`packages/data-provider/src/config.ts`) so it can be set in `librechat.yaml`, with a default that reproduces today's behavior. Hard-coded constants and env-only switches need a reason.
2. **Add in-house behavior as new files.** Aim for a one-line call site in an existing upstream file. Rewriting an existing file means conflicts on every upstream merge.
3. **New backend features go in a new `packages/api/src/<domain>/` directory**, new frontend features in `client/src/components/<feature>/`, and shared types and endpoint definitions in `packages/data-provider`.
4. **Modules take their dependencies rather than reaching for them** — config, database methods and clients come from the caller, the way `createModels(mongoose)` receives the app's connection. The static singletons under `packages/api/src/mcp` are the shape to stop extending, not a pattern to copy.
5. **Do not edit upstream's technical rules in `AGENTS.md`.** Fork-specific rules belong in this file.
6. Register the remote before syncing upstream: `git remote add upstream https://github.com/LibreChat-AI/LibreChat.git`. It is not registered yet.

## The detail lives in AGENTS.md

Read the relevant section of `AGENTS.md` before touching one of these areas.

| Topic | Section in AGENTS.md |
| --- | --- |
| Module boundaries, configurability, dependency injection | Module boundaries and configuration |
| Service failure contracts and error disclosure | Service failures and user-facing errors |
| RUM masking for credential endpoints | RUM privacy |
| Theming and styling | Frontend theming and styling |
| Auth user document cache invalidation | Backend auth cache |
| Recoil → Jotai conversion unit | Client state ownership |
| Naming, the three import sections, performance | Code style and performance |
| React Query, accessibility, menu patterns | Frontend rules |
| Test strategy | Testing |
| Verification steps | Verification |
