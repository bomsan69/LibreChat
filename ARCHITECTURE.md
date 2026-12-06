# ARCHITECTURE

How this codebase is organized. Everything here was verified against the code in this repository.

- Repository path: `/Users/jeahyungchung/Project/claude_code/boranet_LibreChat`
- git remote: `git@github.com:bomsan69/LibreChat.git` (upstream: `https://github.com/LibreChat-AI/LibreChat.git`)
- Version: `package.json` → `v0.8.9`
- There is no fork-specific code. The string `boranet` appears nowhere in code, config or docs — only the directory name differs.
- A Korean translation of this file is at [`docs/kr/KR_ARCHITECTURE.md`](docs/kr/KR_ARCHITECTURE.md).

---

## 1. Overview

LibreChat is a self-hosted AI chat platform that puts many LLM providers (OpenAI, Anthropic, Google,
AWS Bedrock, Azure, and custom OpenAI-compatible endpoints) behind one web chat UI. Its core is more
than chat: it is an **agent execution runtime**. Agent graphs are built with the LangGraph-based
`@librechat/agents` SDK; MCP (Model Context Protocol) servers, built-in tools, skills and code
environments attach as tools; and the runtime owns interruption and resumption of a generation
(resumable SSE), human-in-the-loop approval, steering, queued follow-up turns, subagent threads,
scheduled (cron) runs, and inbound external channels such as Slack. Around that sit file upload and
RAG, MeiliSearch full-text search, a prompt library, ACL-based sharing and permissions,
multi-tenancy, audit logging, OpenTelemetry telemetry, and a UI localized into 48 locales. The
backend is Express + MongoDB (Mongoose), the frontend is React + Vite, and the whole thing is an npm
workspaces + Turborepo monorepo.

---

## 2. Tech stack

### Shared
| Item | Detail |
| --- | --- |
| Package management | npm 11.13.0 workspaces (`api`, `client`, `packages/*`), with parallel Bun scripts (`b:*`) |
| Build orchestration | Turborepo (`turbo.json`) |
| Library builds | `tsdown` (packages/*), `vite` (the client app) |
| Lint / format | ESLint 9 flat config (`eslint.config.mjs`), Prettier 3, `@shadcn/lint`, `eslint-plugin-sonarjs` |
| Tests | Jest 30 (per workspace), Playwright (`e2e/`), Stryker (mutation), Lighthouse |
| Git hooks | husky — `pre-commit` (lint-staged + static checks), `pre-push` (`scripts/pre-push.mts`) |

### Backend (`api`, `packages/api`, `packages/data-schemas`)
- Node.js + **Express 5**; CJS in `api`, TypeScript in `packages/*`
- **MongoDB / Mongoose** as the primary store; **PostgreSQL / `pg`** for some features (pgvector RAG, the favorites backend)
- **Redis** (`ioredis`, `@keyv/redis`, `connect-redis`, `rate-limit-redis`) — optional; cache, stream job store, rate limiting
- Agents: `@librechat/agents`, `@langchain/langgraph-checkpoint(-mongodb)`
- LLM SDKs: `openai`, `@anthropic-ai/vertex-sdk`, `@google/genai`, `@aws-sdk/client-bedrock-runtime`
- MCP: `@modelcontextprotocol/sdk`
- Auth: `passport` (local, jwt, google, github, discord, facebook, apple, LDAP, SAML, OpenID), `jsonwebtoken`, `@simplewebauthn/server` (passkeys)
- Storage: local filesystem / `@aws-sdk/client-s3` / `@azure/storage-blob` / `firebase`
- File processing: `sharp`, `pdfjs-dist`, `mammoth`, `xlsx`, `jszip`, `file-type`
- Observability: `winston`, `prom-client`, OpenTelemetry SDK + instrumentation
- Search: MeiliSearch over conversations and messages

### Frontend (`client`, `packages/client`, `packages/chat`)
- **React 18 + TypeScript + Vite**, `react-router-dom`
- Server state: **`@tanstack/react-query`**. Client state: **migrating from Recoil to Jotai**
- UI: Tailwind CSS, Radix UI, **Ariakit**, `framer-motion`, `lucide-react`, `class-variance-authority`
- Streaming: `sse.js`
- Markdown / math / diagrams: `react-markdown`, `remark-*` / `rehype-*`, `katex`, `mermaid`
- Code: `monaco-editor`, `@codesandbox/sandpack-react`
- i18n: `i18next` + `react-i18next`
- RUM: `@hyperdx/otel-web` + an OTLP exporter

### External services (`docker-compose.yml`)
`LibreChat` (api) · `admin-panel` · `mongodb:8.0` · `meilisearch:v1.35.1` · `vectordb` (pgvector 0.8.0-pg15) · `rag_api`

---

## 3. Directory layout

```
/
├── api/                    Backend Express application (CJS, the "wiring" layer)
├── client/                 React SPA
├── packages/               Shared workspace packages (TypeScript)
│   ├── api/                @librechat/api              — backend business logic (TS)
│   ├── data-schemas/       @librechat/data-schemas     — Mongoose schemas, models, DB methods
│   ├── data-provider/      librechat-data-provider     — types, API definitions and config schema shared by both sides
│   ├── client/             @librechat/client           — shared UI primitives and theming
│   ├── chat/               @librechat/chat             — chat state, transport and message components (never imports the app)
│   └── channel-gateway/    @librechat/channel-gateway  — Slack and other channel workers (separate process)
├── config/                 Operational CLI scripts (users, balance, migrations, cache)
├── scripts/                Static-check tooling (casing, imports, i18n, css, diagnostics …)
├── e2e/                    Playwright E2E, benchmarks, Lighthouse, Bombadil specs
├── docs/                   Per-feature design and API documentation (`docs/kr/` holds the Korean translations)
├── helm/                   Kubernetes Helm charts
├── otel/, search/, redis-config/, vendor/, formal/   Infrastructure and supporting assets
├── librechat.yaml          Runtime configuration (endpoints, MCP servers, interface)
├── CLAUDE.md               This fork's working rules (read first)
├── AGENTS.md               Upstream contributor and agent guidance
└── CONTEXT.md              Domain glossary
```

### `api/` — backend wiring
| Path | Responsibility |
| --- | --- |
| `api/server/index.js` | Server entry point: database connection, middleware chain, route registration, listen, graceful shutdown (~700 lines) |
| `api/server/routes/` | Express routers (42 at the top level, plus `admin/`, `agents/`, `files/`). `index.js` collects and exports them |
| `api/server/controllers/` | Request handlers. `controllers/agents/` is the heart of chat generation |
| `api/server/middleware/` | Auth (`requireJwtAuth`), bans, rate limits, moderation, resource access checks, error handling |
| `api/server/services/` | Wiring for endpoint initialization, MCP, files, schedules, channels, permissions, OAuth and tokens |
| `api/models/index.js` | Builds the DB method bundle with `createMethods(mongoose, …)` and exposes `seedDatabase` |
| `api/db/` | `connectDb`, `createModels`, MeiliSearch `indexSync` |
| `api/cache/` | Keyv-backed log stores, distributed locks, ban and violation records |
| `api/strategies/` | Passport strategy implementations (social, LDAP, SAML, OpenID, JWT) |
| `api/app/clients/` | `BaseClient` and other legacy client base classes |

### `client/src/` — React SPA
| Path | Responsibility |
| --- | --- |
| `main.jsx`, `App.jsx` | Entry point and provider stack (React Query → Recoil → Direction → Theme → Toast → DnD → Router) |
| `routes/` | Route components (`ChatRoute`, `Search`, `Skills`, `Automations`, `Dashboard`, `Marketplace` …) |
| `components/` | Feature UI trees (`Chat`, `Agents`, `MCP`, `Skills`, `Channels`, `Artifacts`, `SidePanel`, `Nav` …) |
| `data-provider/` | React Query query and mutation hooks (per-domain subfolders plus `queries.ts` / `mutations.ts`) |
| `hooks/` | Feature hooks; `hooks/SSE/` handles streaming events |
| `store/` | Recoil and Jotai atoms; `jotai-utils.ts` holds the persisted-atom helpers |
| `locales/` | 48 locales × `translation.json` (only English is edited directly) |
| `lib/rum/` | RUM telemetry and credential-path masking (`privacy.ts`) |

### `packages/api/src/` — backend logic (2,500+ files)
Main domain directories: `agents/` (everything about agent execution) · `stream/` (generation jobs,
SSE resumption) · `mcp/` · `skills/` · `files/` · `channels/` · `schedules/` · `acl/` (permissions) ·
`app/` (config loading, AppService) · `endpoints/` (per-provider configuration) · `auth/` · `oauth/` ·
`cache/` · `db/` · `memory/` · `admin/` · `telemetry/` · `rum/` · `tools/` · `code/`

---

## 4. Core modules

### Backend
| File | Responsibility |
| --- | --- |
| `api/server/index.js` | Boot sequence: wait for Redis → `connectDb()` → `indexSync()` in the background → security headers → `seedDatabase` → event-connection owner migration → orphaned-preview sweep → favorites init → `getAppConfig()` → middleware → routes → `app.listen`. Serves `/health`, `/livez`, `/readyz` |
| `api/server/routes/index.js` | Collects every router into one exported object (no behavior) |
| `api/server/routes/agents/index.js` | The `/api/agents` router. After JWT, ban and limit checks it exposes the `/chat` subrouter, `GET /chat/stream/:streamId` (SSE resumption), `/chat/abort`, `/chat/active`, `/chat/status/:conversationId`, `/chat/queued-turns`, and `/v1/*` (OpenAI-compatible) |
| `api/server/routes/agents/chat.js` | The chat-turn middleware pipeline plus `POST /`, `POST /:endpoint` (ephemeral) and `POST /resume` |
| `api/server/controllers/agents/request.js` | `ResumableAgentController` (3,668 lines): turn admission, idempotency claims, preallocated user message ids, generation-job creation, title generation, error-turn persistence, schedule and event settlement |
| `api/server/controllers/agents/client.js` | `AgentClient extends BaseClient` (6,303 lines): message history assembly, attachments and documents, memory, steering wiring, activity and reasoning label generation, and the `createRun()` call with its execution lifecycle |
| `api/server/services/Endpoints/agents/initialize.js` | Per-request agent loading, tool initialization and provider option resolution; returns `new AgentClient({...})` |
| `packages/api/src/stream/GenerationJobManager.ts` | The single authority for a generation job: state, idempotency, steer queue, preemption, settlement, usage aggregation |
| `packages/api/src/stream/createStreamServices.ts` | Chooses the `IJobStoreV2` + `IEventTransport` implementations (Redis vs in-memory, via `USE_REDIS_STREAMS`) |
| `packages/api/src/app/` | `AppService` / `loader` / `resolve` — resolves `librechat.yaml` plus env into `appConfig`, with tenant and role overrides and cache invalidation |
| `packages/api/src/mcp/MCPManager.ts`, `UserConnectionManager.ts`, `ConnectionsRepository.ts` | MCP server connection lifecycle, OAuth, tool discovery, approval policy |
| `packages/api/src/acl/accessControlService.ts` | ACL-entry-based resource permission grants and checks (agents, prompts, shared links) |
| `packages/data-schemas/src/schema/*.ts` | 55 Mongoose schemas (`convo`, `message`, `agent`, `user`, `file`, `skill`, `schedule`, `queuedTurn`, `triggerDelivery`, `aclEntry` …) |
| `packages/data-schemas/src/methods/*.ts` | 112 per-model DB method modules, assembled by injection through `createMethods(mongoose, deps)` |
| `packages/data-schemas/src/tenant/` | The tenant isolation plugin, its policy and conformance checks |

### Frontend
| File | Responsibility |
| --- | --- |
| `client/src/App.jsx` | The provider stack; `RouterProvider` is given an explicit `useTransitions={false}` |
| `packages/chat/src/core/` | The UI-free chat core — `reducer.ts`, `transport/sse.ts`, `resumable/*`, `steer/*`, `turns/*`, `parts/*`, `stream/merge.ts` |
| `packages/chat/src/react/` | React hooks around that core (`useResumableSSE`, `useAdaptiveSSE`, `useStepHandler`, `useUsageHandler` …) |
| `packages/data-provider/src/createPayload.ts` | Turns a submission into the `POST /api/agents/chat/:endpoint` payload and URL |
| `packages/data-provider/src/api-endpoints.ts` | Every REST endpoint URL, with dynamic segments encoded |
| `packages/data-provider/src/keys.ts` | React Query query and mutation keys |
| `packages/data-provider/src/config.ts` | `configSchema` — the Zod schema for `librechat.yaml`; new configuration levers go here |
| `client/src/hooks/SSE/` | Applies stream events to the message cache (`useContentHandler`, `useAttachmentHandler`, `resumable.ts`, `steer.ts`) |

---

## 5. Data flow

### 5.1 A chat turn (the core path)

```
[browser]
 1. client/src/components/Chat  (user input)
 2. @librechat/chat builds the submission
 3. createPayload() → POST /api/agents/chat/:endpoint  (SSE, sse.js)
        │
[server — global middleware: api/server/index.js]
 4. securityHeaders → productTracking → requestContext → agentStartupIngress (/api/agents/chat)
    → metrics → noIndex → body parser (3mb) → mongoSanitize → cors → cookieParser
    → compression → static → telemetry → passport.initialize → capabilityContext
        │
[/api/agents — routes/agents/index.js]
 5. requireJwtAuth → capture trigger identity → (privateTextIngress) → checkBan → uaParser
 5b. the /chat subrouter: strictConfigMiddleware → rate limiting
     (only when LIMIT_MESSAGE_IP / LIMIT_MESSAGE_USER are enabled:
      generationRetryProbeLimiter → detectGenerationRetry → generationRetryLimiter
      → messageIpLimiter → messageUserLimiter; agent triggers are exempt)
        │
[/api/agents/chat — routes/agents/chat.js]
 6. admitAssistantRequest → validateChatMessageIds → restoreResumeContext
    → PII filter → moderateText → checkAgentAccess (USE permission)
    → canAccessAgentFromBody (VIEW) → validateConvoAccess → guardSubagentThreadTurn
    → buildEndpointOption → createOpenIDTokenRefresh
        │
[controller]
 7. controllers/agents/request.js (ResumableAgentController)
      - idempotency claim, retry detection, compaction-rejection decision
      - creates the generation job through GenerationJobManager (issues the streamId)
 8. services/Endpoints/agents/initialize.js → initializeClient()
      - loads the agent, initializes tools and MCP, resolves provider options → new AgentClient()
        │
[execution]
 9. AgentClient.sendMessage() → buildMessages() → createRun()  (@librechat/agents / LangGraph)
      - checkpointer: @langchain/langgraph-checkpoint-mongodb
      - tool calls: built-in tools / MCP / skills / code environments, subject to approval policy
10. graph events → GenerationJobManager → jobStore + eventTransport
      (Redis: RedisJobStore / RedisEventTransport; otherwise the InMemory implementations)
        │
[persistence]
11. packages/data-schemas methods → MongoDB (message / convo / transaction / toolCall …)
12. indexSync → MeiliSearch indexing
        │
[response]
13. SSE frames → packages/chat/src/core/transport/sse.ts → normalizeFrame()
14. client/src/hooks/SSE + @librechat/chat/react handlers → reducer → React Query cache update
```

Secondary paths:
- **Reconnect / resume**: `GET /api/agents/chat/stream/:streamId` replays from whatever the job store still holds (`packages/chat/src/core/resumable/*`)
- **Abort**: `POST /api/agents/chat/abort` → `GenerationJobManager` abort → `abortMiddleware`
- **HITL resume**: `POST /api/agents/chat/resume` (tool approval, Ask User answer)
- **Queued turns**: a message submitted while a generation runs is stored FIFO in the `queuedTurn` collection and run in order
- **Steering**: injected mid-run; see `SteeringLifecycle.ts` and `SteerRecovery.ts`

### 5.2 External trigger flows
- **Schedules (cron)**: `packages/api/src/schedules/engine.ts` → `fire.ts` — rehydrates the owner, validates policy and reserves capacity, then runs the same path as an ordinary chat turn
- **Inbound events**: `POST /api/agents/events/in`, registered **before** the body parsers because the signature covers the raw body (`routes/ingress.js`)
- **Channels such as Slack**: `packages/channel-gateway` runs as its own process, receives over Socket Mode and calls the LibreChat API over HTTP (`packages/api/src/channels/`)

### 5.3 Configuration flow
`librechat.yaml` plus environment variables → `loadCustomConfig()` → validated by `configSchema`
(Zod, in data-provider) → resolved into `appConfig` by `packages/api/src/app/`, including tenant and
role overrides → cached → exposed per request as `req.config`. The client fetches interface
configuration from `GET /api/config`.

### 5.4 Auth flow
`POST /api/auth/login` → `requirePreAuthTenantContext` → `logHeaders` → `requireSameOrigin` →
`loginLimiter` → `checkBan` → `validateEmailLogin` → `requireLocalAuth` (or `requireLdapAuth` when
LDAP is configured) → `setBalanceConfig` → `loginController`, which issues the JWT (cookie + bearer).
Social, OpenID and SAML go through the Passport strategies in `api/strategies/` and the `/oauth`
router. Every later request resolves `req.user` through `requireJwtAuth` (passport-jwt); refresh is
`POST /api/auth/refresh` and logout is `POST /api/auth/logout` (cookies cleared before the JWT
check). Code that mutates user documents **must invalidate the auth user document cache** (AGENTS.md).

---

## 6. Dependencies

### Workspace dependency graph (from package.json; one-directional)

```
librechat-data-provider  (no internal dependencies — the root of the graph)
      ├── @librechat/data-schemas ──┐
      ├── @librechat/client ────────┤
      │        └── @librechat/chat ─┤
      ├── @librechat/channel-gateway│
      │                             │
      └──────────── @librechat/api ─┘   (+ @librechat/agents, @librechat/code)
                          │
                         api/      (Express wiring: @librechat/api, data-schemas, data-provider, agents)

client/  ← @librechat/chat, @librechat/client, librechat-data-provider
```

Rules:
- `packages/chat` **never imports the app (`client/src`)**. The ESLint `chat/boundary` rule enforces it.
- `packages/chat/src/core` **cannot use JSX** (it has no UI dependency), blocked by `no-restricted-syntax`.
- Mongoose types (`FilterQuery`, `Types.ObjectId`, `Document`) stay out of the exported signatures of `packages/api`, `packages/data-provider` and `client`. Database contracts belong to `packages/data-schemas`.
- Modules in `packages/api` **receive** their config, database methods and clients from the caller (the `createModels(mongoose)` shape) instead of importing app singletons.

### Runtime call direction

| Caller | Callee |
| --- | --- |
| `api/server/routes/*` | `api/server/controllers/*`, `api/server/middleware/*` |
| `api/server/controllers/agents/*` | `api/server/services/*`, `@librechat/api`, `api/models` |
| `api/server/services/Endpoints/agents/initialize.js` | `@librechat/api` (agents / mcp / tools), `AgentClient` |
| `AgentClient` | `@librechat/agents` (`createRun`), `GenerationJobManager`, `api/models` |
| `api/models/index.js` | `@librechat/data-schemas` (`createMethods`), `@librechat/api` helpers |
| `@librechat/api` | `@librechat/data-schemas`, `librechat-data-provider`, `@librechat/agents` |
| `client/src/data-provider/*` | `librechat-data-provider` (`api-endpoints`, `keys`, `data-service`) |
| `client/src/components/Chat` | `@librechat/chat` (state and transport), `@librechat/client` (primitives) |

### Build order (`turbo.json`)
`librechat-data-provider` → `@librechat/data-schemas` / `@librechat/client` → `@librechat/api` / `@librechat/chat` → `client`

---

## 7. Conventions to follow

> The working rules live in **`CLAUDE.md`** (this fork's commands, prohibitions, workflow and
> customization policy) and **`AGENTS.md`** (the full upstream technical guidance). Domain terms are
> defined in **`CONTEXT.md`**. What follows is a summary.

### Module boundaries
1. **All new backend behavior is written in `packages/api` (TypeScript).** `api/` is wiring only — requires, route registration and the call into the TS module. When a change would add a branch, helper, validation step or service call to a CJS file there, that logic belongs in `packages/api`. `MCPRequestContext.js` is the shape: thirteen lines of re-export.
2. Database contracts belong to `packages/data-schemas`; API logic shared by frontend and backend belongs to `packages/data-provider`.
3. **New levers ship configurable.** A limit, timeout, toggle or capability earns a field on `configSchema` (`packages/data-provider/src/config.ts`) so it can be set in `librechat.yaml`, with a default that reproduces today's behavior. Hard-coded constants and env-only switches need a reason.
4. **Modules take their dependencies rather than reaching for them.** The static singletons under `packages/api/src/mcp` are the shape to stop extending, not a pattern to copy.

### Service failures (`packages/api`, `packages/data-schemas`)
- Return a plain value on success. `null` is only for a **documented absence** — never to hide a query failure.
- For an expected failure the caller can handle, prefer a discriminated result: `{ ok: true; value } | { ok: false; error: { code } }`.
- **Throw** for unexpected operational failures (database, provider, network) and violated invariants. Do not catch an exception and return a truthy record, `null` or `{ message }` in its place — an outage then ships as HTTP 200.
- At the HTTP, stream or job boundary, **never forward a raw exception, stack, query text, credential, request body, header or provider payload to a client.** Use `getSafeErrorMetadata` (`packages/api/src/utils/errors.ts`).
- Localization is a UI responsibility: the backend exposes a stable code and the UI maps it.
- The `{ message }` return in `packages/data-schemas/src/methods/prompt.ts` is a pattern **not to extend**.

### Tenant isolation (ESLint-enforced)
- No `Model.bulkWrite()` — use `tenantSafeBulkWrite()`; Mongoose middleware does not fire for `bulkWrite`, so the isolation plugin cannot intercept it.
- No `Model.collection.*` — raw driver calls bypass all middleware.
- Queries outside a tenant scope are rejected in strict mode. Wrap system work in `runAsSystem()`.

### Frontend
- **State ownership**: new state is always Jotai. The unit of conversion for an existing atom is one atom plus every file that reads or writes it. State a feature both writes and reads is feature-owned (Jotai, kept inside the feature); app-global preferences and shell state (`maximizeChatSpace`, `showScrollButton`, `enterToSend`, artifact visibility) are **passed in** through props or a host-supplied context rather than reached for through `~/store`. Persisted atoms use the helpers in `client/src/store/jotai-utils.ts`.
- **All visible copy goes through `useLocalize()`**, and only the **English keys** in `client/src/locales/en/translation.json` are edited.
- Action and sort menus use `DropdownPopup` from `@librechat/client` with `Ariakit.MenuButton` (see `HeaderMenu.tsx` and `useExportShare.tsx`). **Never reintroduce the Radix `DropdownMenu` family.**
- Use React Query for API interactions and invalidate related queries after mutations; keys are defined in `packages/data-provider/src/keys.ts`.
- Compose existing `@librechat/client` primitives and variants before adding feature-local styles. No raw palette utilities, hard-coded colors or arbitrary theme CSS — only semantic theme and Tailwind roles. Support light/dark and reduced motion.
- A change is not done until loading, empty, success, failure, cancellation, retry and restored-session states all work.

### Code style
- **Prefer concise, single-word names** for variables, objects, parameters and functions whenever the meaning stays clear; let scope and types supply context (`provider`, not `sessionProvider`). Use short, single-word file names, and group related modules in a single-word directory.
- **Never put two modules in one directory whose names differ only by case or extension** (`Files.tsx` beside `files.ts`, `Row.tsx` beside `row/`). macOS and Windows ignore case, so the local build breaks while Linux CI passes. The `casing` static check rejects it.
- Prefer flat early returns, pure functions and explicit types. Avoid `any`, broad `unknown`/casts, duplicated types and dynamic imports.
- **Imports have three sections**: (1) package values, shortest line first, with `react` first; (2) `import type`, longest line first, package types before local types; (3) local/project values, longest line first. Use standalone `import type { ... }`, never an inline `type` in a value import. Run `npm run sort-imports -- <paths>` on the files you touched — with no arguments it rewrites every source root.
- Write comments only for non-obvious behavior or public API contracts.

### Performance
- On startup, auth, config, file and message-loading paths, **avoid serial database reads** and reuse already-loaded request data. Start independent reads in parallel.
- Avoid extra passes over shared message arrays and unnecessary allocations.
- Never weaken authorization or tenant checks, and never write a response before those checks succeed.
- For hot-path changes, name the added database and network calls, serial waits and allocations in the PR, and measure before and after.
- `npm run lighthouse` — the CI lane adds 250 ms per Mongo query and checks the visible conversation's LCP (`e2e/lighthouse/README.md`).

### Verification
- **A green build is not a typecheck.** `packages/api`, `packages/client`, `packages/chat` and `packages/data-schemas` build with `tsdown`, which emits without checking types. Run the typecheck in the workspace you changed (`npm run typecheck -w <workspace>`). `packages/client` excludes `*.spec.ts(x)` / `*.test.ts(x)` from typechecking entirely.
- `npm run static-checks -- --against origin/dev` reproduces the PR's static checks; `npm run static-checks:full` runs the slower gates.
- The pre-push hook runs the same checks, slow tier and typecheck included, against the commit being pushed. It refuses a dirty worktree or a ref other than `HEAD`, so commit first rather than bypassing it.
- **Run focused tests from the owning workspace** (`npm run test:api`, `test:client`, `test:packages:*`), not the whole monorepo.
- Prefer real logic and spies over mocked internals: `mongodb-memory-server` for database queries, the real MCP SDK for MCP behavior. **Mock only external HTTP APIs or uncontrollable services.**
- Frontend tests live in the component's colocated `__tests__/` and use `test/layout-test-utils` where applicable.

### Security checklist
- When adding or changing an endpoint that accepts or returns credentials, update `CREDENTIAL_ROUTES` / `CREDENTIAL_HEADER` in `client/src/lib/rum/privacy.ts` in the same change and add regression cases to `privacy.spec.ts`. Check every route and alias, including deployment base paths.
- Code that mutates user documents (including bulk role and user mutations) must invalidate the affected users' auth document cache; otherwise burst-cached JWT requests serve a stale `req.user` until the cache expires.

### Branches and pull requests
- This fork has only `main`; upstream's `dev` / `canary` workflow does not apply here. See the Branching section of `AGENTS.md`.
- Keep each PR focused on one independently reviewable change. Track any other bug found along the way and open a separate PR.
- Worktrees share one stash stack — prefer a WIP commit over a bare `git stash pop`.
- Read inline review threads directly rather than a summary comment. Each round: focused tests, the workspace typecheck, push, then request the next review naming the exact remote head.
