# LibreChat (in-house fork)

A self-hosted AI chat and agent platform, forked from LibreChat and customized for in-house use.
This README covers how to run it in development, how to deploy it, and what to know before changing
the code.

## Project Info

| Item | Value |
|---|---|
| **Path** | `/Users/jeahyungchung/Project/claude_code/boranet_LibreChat` |
| **Repository** | `https://github.com/bomsan69/LibreChat` |
| **Upstream** | `https://github.com/LibreChat-AI/LibreChat` |
| **Version** | `v0.8.9` (`package.json`) |
| **Runtime** | Node 24.22.3 (`.nvmrc`), npm 11.13.0, Bun 1.4.4 optional (`.bun-version`) |

A Korean translation of this file is at [`docs/kr/KR_README.md`](docs/kr/KR_README.md).

---

## Overview

LibreChat puts many LLM providers (OpenAI, Anthropic, Google, AWS Bedrock, Azure, and any
OpenAI-compatible endpoint) behind one web chat UI, and runs agents on top of them: LangGraph-based
agent graphs with MCP servers, skills and code execution as tools, resumable streaming, approval
gates, scheduled runs and inbound channels such as Slack.

It is an npm workspaces + Turborepo monorepo:

| Workspace | What it is |
|---|---|
| `api/` | Express server — wiring only (routes, middleware registration, calls into TypeScript) |
| `packages/api/` | `@librechat/api` — all backend logic, in TypeScript |
| `packages/data-schemas/` | `@librechat/data-schemas` — Mongoose schemas, models and database methods |
| `packages/data-provider/` | `librechat-data-provider` — types, endpoint definitions and the `librechat.yaml` schema shared by both sides |
| `client/` | React + Vite single-page app |
| `packages/client/`, `packages/chat/` | Shared UI primitives, and the app-independent chat state/transport layer |
| `packages/channel-gateway/` | Slack and other channel workers (separate process) |

See [`ARCHITECTURE.md`](ARCHITECTURE.md) for module responsibilities, the request path and the
dependency graph. Read it before changing code.

---

## What this deployment already customizes

Both files below are **gitignored**, so they are per-machine and not shared through the repository.
Keep a copy of them somewhere your team can restore from, and keep the API keys out of commits.

**`librechat.yaml`** — runtime configuration:
- A custom OpenAI-compatible endpoint named `Qwen3.6` (`baseURL` + `apiKey`,
  `models.default: ["qwen3.8-27b-awq"]`, no `models.fetch`)
- A `modelSpecs.list` entry (`default: true`) that pins new chats to that one model — see
  "Locking the deployment to a single model" below
- An `erp` MCP server over stdio, launched as `uv --directory /opt/mcp/erp_connector run erp-connector`
  with `ERP_API_TOKEN` passed through and `initTimeout: 30000`

**`docker-compose.override.yml`** — container wiring for the above:
- Mounts `librechat.yaml` read-only into the container
- Bind-mounts the host `erp_connector` repository to `/opt/mcp/erp_connector`
- Passes `ERP_API_TOKEN` and the `uv` cache/venv paths
- Sets `SCHEDULES_SINGLE_PROCESS=true`, which asserts this deployment runs exactly one replica.
  Scheduled and event-driven agent runs need either that assertion or a shared Redis stream store
  (`USE_REDIS_STREAMS=true`); without one of the two they refuse to run.

So the current pattern is: **new capability arrives as configuration plus a mounted MCP server, not
as a code change.** Prefer that path.

### Locking the deployment to a single model

**Applied in this deployment.** Config-only, no code change; reverting is a one-line edit in
each file below. The deployment offers nothing but the self-hosted `qwen3.8-27b-awq` model, and
every new chat starts on it without the user picking anything:

- In `librechat.yaml`, the `Qwen3.6` endpoint has no `models.fetch` — only
  `models.default: ["qwen3.8-27b-awq"]`. The model picker lists exactly that one model; there is
  no free-text entry a user could type another model name into.
- In `.env`, `ENDPOINTS=agents` hides the built-in OpenAI/Anthropic/Google/Assistants endpoints
  (enabled by default via `OPENAI_API_KEY=user_provided` and similar) from the endpoint picker
  entirely. Custom endpoints such as `Qwen3.6` are always shown regardless of this list. `agents`
  stays in the list — this fork's ERP MCP tooling runs through the Agents endpoint, so removing
  it would take the ERP integration down with it.
- In `librechat.yaml`, a `modelSpecs.list` entry pins `Qwen3.6`/`qwen3.8-27b-awq` as the hard
  default (`default: true`) so a brand-new chat starts on it with no selection step:
  ```yaml
  modelSpecs:
    list:
      - name: "qwen-default"
        label: "Qwen3.6"
        default: true
        preset:
          endpoint: "Qwen3.6"
          model: "qwen3.8-27b-awq"
  ```
  The model-picker button still renders (it shows "Qwen3.6", already selected), but its dropdown
  has nothing else to offer — there is no other model or endpoint for it to switch to.
  **Known limitation, confirmed by reproducing it:** adding `interface.modelSelect: false` to
  fully hide that button, combined with `showInMenu: false` on the spec to keep it out of the
  startup config entirely, breaks new chats outright (`Unable to load this chat's model or
  agent`) — the client's new-chat default-resolution path reads the same filtered,
  spec-list that feeds the picker, so a spec hidden that way is invisible to both at once.
  Fully removing the button while keeping chats working would need a client-side code change,
  not just config.

---

## Prerequisites

- Node 24.22.3 and npm 11.13.0
- MongoDB (required)
- Docker and Docker Compose, for the container paths below
- Optional: MeiliSearch (full-text search), Redis (cache, resumable streams, rate limits), the RAG
  API plus pgvector (file retrieval)

---

## Development setup

```bash
# 1. Install dependencies
npm ci

# 2. Create the environment file and fill it in
cp .env.example .env

# 3. Build the workspace packages (required before the client can run)
npm run build:packages

# 4. Terminal A — backend with nodemon on http://localhost:3080
npm run backend:dev

# 5. Terminal B — Vite dev server on http://localhost:3090
npm run frontend:dev
```

The Vite dev server proxies `/api` and `/oauth` to the backend, so open **http://localhost:3090**
while developing. `HOST` and `PORT` in `.env` set the backend address (default `localhost:3080`);
`BACKEND_PORT` overrides the proxy target only.

For a production-like run from source:

```bash
npm run frontend   # builds every package and the client bundle
npm run backend    # serves the built client and the API from PORT (3080)
```

Useful variants: `npm run backend:dev:redis:single` (local Redis on 6379, with
`npm run redis:single` to start it), `npm run backend:inspect` (Node inspector),
`npm run update:local` (reinstall and rebuild after pulling).

### Health endpoints

`GET /health`, `GET /livez`, and `GET /readyz` (readiness also checks Redis when it is enabled).

### Verifying a change

```bash
npm run sort-imports -- <paths you touched>
npm run typecheck -w <workspace you changed>
npm run test:api        # or test:client / test:packages:*
npm run lint
npm run static-checks
```

**A green build is not a typecheck.** `packages/api`, `client`, `packages/chat` and
`packages/data-schemas` build with `tsdown`, which emits without checking types — run the
workspace typecheck yourself. The pre-commit and pre-push hooks run these same checks.

End-to-end tests: `npm run e2e:mock` (mocked providers) or `npm run e2e` (live). Performance gate
for startup, auth, config, file and message-loading changes: `npm run lighthouse`.

---

## Running with Docker

```bash
cp .env.example .env            # fill in secrets
docker compose up -d
```

`docker-compose.yml` brings up six services, and `docker-compose.override.yml` is merged on top
automatically:

| Service | Image | Notes |
|---|---|---|
| `api` | `librechat-dev:latest` | Publishes `${PORT}`; binds `.env`, `images/`, `uploads/`, `logs/`, `skill/` |
| `admin-panel` | `librechat-admin-panel:latest` | Port `${ADMIN_PANEL_PORT:-3000}`; needs `ADMIN_PANEL_SESSION_SECRET` |
| `mongodb` | `mongo:8.0.20` | Data in `./data-node`, started with `--noauth` |
| `meilisearch` | `getmeili/meilisearch:v1.35.1` | Data in `./meili_data_v1.35.1` |
| `vectordb` | `pgvector:0.8.0-pg15` | Postgres for RAG embeddings |
| `rag_api` | `librechat-rag-api-dev-lite:latest` | Reads `.env` directly |

Never edit `docker-compose.yml`; put changes in `docker-compose.override.yml`
(`docker-compose.override.yml.example` has patterns, including how to build the image locally).

To run the image built from this source instead of the published one, add to the override file:

```yaml
services:
  api:
    image: librechat
    build:
      context: .
      target: node
```

`Dockerfile` builds a single image (Node 24 alpine, `npm run frontend`, then `CMD npm run backend`,
`EXPOSE 3080`). `Dockerfile.multi` splits the build into per-package stages and separate
`client-build` / `api-build` targets, which is what the deployment compose file uses.

---

## Deployment

### Compose behind Nginx

```bash
npm run start:deployed    # docker compose -f ./deploy-compose.yml up -d
npm run stop:deployed
```

`deploy-compose.yml` differs from the development stack: the API is only `expose`d rather than
published, a `LibreChat-NGINX` service terminates traffic, `NODE_ENV=production` and
`TRUST_PROXY=1` are set, and `librechat.yaml` is bind-mounted into the container. Update a deployed
checkout with `npm run update:deployed` (or `npm run rebase:deployed`).

### This fork's deployment: Cloudflare Tunnel, no nginx

This deployment skips the `client` (nginx) service from `deploy-compose.yml` entirely. A
Cloudflare Tunnel (Zero Trust), set up separately outside Docker Compose, terminates public TLS
at Cloudflare's edge and forwards `https://boranet.aifreechatbot.com` to plain HTTP on
`localhost:3000` on the server — nginx's own TLS and domain routing would be redundant. Only the
chat frontend is public; the Admin Panel is bound to `127.0.0.1` and reached only from the server
itself (`ssh -L 3001:localhost:3001 <user>@<server>`, then `http://localhost:3001` locally).

Both images are **built from source** on the server, not the published registry images — this
fork's admin user-creation and password-change endpoints, and the Admin Panel's matching UI, only
exist in each project's own checkout:

1. On the server, check out this repo and the separate
   [`boranet-admin-panel`](https://github.com/bomsan69/admin-panel) repo (a fork of
   [`LibreChat-AI/admin-panel`](https://github.com/LibreChat-AI/admin-panel)) side by side.
2. In this repo, create `.env` (from `.env.example`, with production secrets — do not copy a dev
   `.env`) and `librechat.yaml` (same content as the development copy: the `Qwen3.6` endpoint, the
   `modelSpecs` default, the `erp` MCP server). Before exposing this to the internet, set
   `ALLOW_REGISTRATION=false` in `.env` — self-service sign-up should stay off for an internet-facing
   instance with admin-only account creation.
3. Copy [`deploy-compose.override.yml.example`](deploy-compose.override.yml.example) to
   `deploy-compose.override.yml` (gitignored) and fill in the two marked paths (where
   `erp_connector` and `boranet-admin-panel` are checked out on this server).
4. Start only the services this deployment needs, by name — leaving `client` out is what skips
   nginx:
   ```bash
   docker compose -f deploy-compose.yml -f deploy-compose.override.yml \
     up -d --build api admin-panel mongodb meilisearch vectordb rag_api
   ```

### Kubernetes

A Helm chart is in [`helm/librechat`](helm/librechat) (chart 3.2.3) with `values.yaml`, examples and
[`DNS_CONFIGURATION.md`](helm/librechat/DNS_CONFIGURATION.md). There is a second chart for the RAG
API in [`helm/librechat-rag-api`](helm/librechat-rag-api).

### Before going to production

- Set `CREDS_KEY` (64 hex chars) and `CREDS_IV` (32 hex chars) explicitly. If they are unset they
  are generated into a temporary credential file, and a restart that loses it makes stored
  credentials unreadable. Startup refuses a wrong-length value rather than failing later.
- Set `JWT_SECRET` and `JWT_REFRESH_SECRET`.
- Set `DOMAIN_CLIENT` and `DOMAIN_SERVER` to the public URL.
- Set `TRUST_PROXY=1` when running behind a reverse proxy.
- Decide on `ALLOW_REGISTRATION`; create the first accounts with the CLI scripts below.
- Enable search with `SEARCH=true` plus a unique `MEILI_MASTER_KEY`.
- For more than one replica, enable `USE_REDIS=true` / `USE_REDIS_STREAMS=true` and remove
  `SCHEDULES_SINGLE_PROCESS`.

---

## Configuration

Two layers, both gitignored:

| File | Purpose |
|---|---|
| `.env` | Secrets and infrastructure: ports, `MONGO_URI`, provider API keys, `JWT_*`, `CREDS_*`, Redis, MeiliSearch, OAuth, telemetry. `.env.example` documents every key. |
| `librechat.yaml` | Product behavior: endpoints, models, MCP servers, interface toggles, rate limits. Validated by `configSchema` in `packages/data-provider/src/config.ts`; `librechat.example.yaml` is the reference. |

The rule for new behavior: **a new limit, timeout, toggle or capability gets a field on
`configSchema` so it can be set in `librechat.yaml`**, with a default that reproduces today's
behavior. Hard-coded constants and env-only switches need a reason.

### Operational CLI scripts

```bash
npm run create-user          # also: invite-user, list-users, reset-password, ban-user, delete-user
npm run add-balance          # also: set-balance, list-balances, user-stats
npm run update-banner        # also: delete-banner
npm run flush-cache
npm run reset-meili-sync
```

Data migrations live in `config/` and all support `--dry-run`, for example
`npm run migrate:agent-permissions:dry-run`.

---

## Customizing this fork

Upstream keeps being merged, so **how little upstream code a change touches is the measure of its
quality.** The full policy is in [`CLAUDE.md`](CLAUDE.md); the short version:

1. **Configuration first.** If `librechat.yaml` plus an MCP server can do it, do not change code.
2. **Add new files; avoid editing existing ones.** Aim for a one-line call site in an upstream file.
   Rewriting an existing file means conflicts on every upstream merge.
3. **Put backend behavior in `packages/api/src/<domain>/` (TypeScript), never in `api/`.** `api/` is
   wiring only — requires, route registration and the call into the TypeScript module.
   `api/server/services/MCPRequestContext.js` is the shape.
4. Database contracts belong to `packages/data-schemas`; types shared by frontend and backend belong
   to `packages/data-provider`; new frontend features go in `client/src/components/<feature>/`.
5. **Do not edit the technical rules in `AGENTS.md`** — those are upstream's. Fork rules go in
   `CLAUDE.md`.
6. When a module or directory is added, update `ARCHITECTURE.md` in the same change.

Hard constraints that are enforced by ESLint or the static checks, and will fail CI:
`Model.bulkWrite()` and `Model.collection.*` are banned (they bypass tenant isolation); raw
exceptions must never reach a client; no hard-coded colors or raw palette utilities; no Radix
`DropdownMenu` for action menus; only the English keys in
`client/src/locales/en/translation.json` are edited; no two paths in one directory differing only by
case; `packages/chat` never imports the app. `CLAUDE.md` lists all of them with the reasoning.

### Syncing from upstream

No `upstream` remote is registered yet, and `main` is the only branch here:

```bash
git remote add upstream https://github.com/LibreChat-AI/LibreChat.git
git fetch upstream
git merge upstream/main        # review conflicts in files this fork has touched
npm run update:local           # reinstall and rebuild
```

Upstream's `dev` / `canary` branch workflow described in `AGENTS.md` does not apply to this fork.

---

## Documentation map

| File | Contents |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | This fork's working rules: commands, hard prohibitions, per-change workflow, customization policy |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Structure, core modules, request and data flow, dependency graph |
| [`AGENTS.md`](AGENTS.md) | Upstream technical guidance: failure contracts, tenant isolation, style, testing, verification |
| [`CONTEXT.md`](CONTEXT.md) | Domain glossary for the agent runtime |
| [`docs/`](docs/) | Per-feature design and API docs (`docs/kr/` holds the Korean translations) |
| [`UPGRADING.md`](UPGRADING.md) | Upgrade notes |
| [`librechat.example.yaml`](librechat.example.yaml) | Every `librechat.yaml` option |
| [`.env.example`](.env.example) | Every environment variable |

Upstream documentation: [librechat.ai/docs](https://www.librechat.ai/docs) ·
[changelog](https://www.librechat.ai/changelog)

## License

ISC, as in upstream LibreChat. See [`LICENSE`](LICENSE).
