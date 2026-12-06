# ARCHITECTURE (한국어 번역)

> 루트 `ARCHITECTURE.md`의 한국어 번역본이다. **정본은 루트 `/ARCHITECTURE.md`** 이며,
> 원본이 변경되면 이 번역본도 같은 변경에서 갱신한다.

LibreChat 코드베이스 구조 문서. 모든 내용은 이 저장소의 실제 코드에서 확인한 사실이다.

- 저장소 경로: `/Users/jeahyungchung/Project/claude_code/boranet_LibreChat`
- git remote: `git@github.com:bomsan69/LibreChat.git` (upstream: `https://github.com/LibreChat-AI/LibreChat.git`)
- 버전: `package.json` → `v0.8.9`
- 포크 고유 코드는 없다. `boranet` 문자열은 코드/설정/문서 어디에도 존재하지 않으며, 폴더 이름만 다르다.

---

## 1. 프로젝트 개요

LibreChat은 여러 LLM 공급자(OpenAI, Anthropic, Google, AWS Bedrock, Azure, 커스텀 OpenAI 호환 엔드포인트)를
하나의 웹 채팅 UI로 묶는 셀프 호스팅 AI 채팅 플랫폼이다. 단순 채팅을 넘어 **에이전트 실행 런타임**이 핵심이다:
LangGraph 기반 `@librechat/agents` SDK로 에이전트 그래프를 구성하고, MCP(Model Context Protocol) 서버·내장 툴·
스킬·코드 실행 환경을 툴로 붙이며, 생성 중단/재개(resumable SSE), 사람 개입 승인(HITL), 스티어링, 큐 적재된 후속 턴,
서브에이전트 스레드, 스케줄 실행(cron), Slack 등 외부 채널 수신까지 다룬다. 부가 기능으로 파일 업로드와 RAG,
MeiliSearch 전문 검색, 프롬프트 라이브러리, ACL 기반 공유/권한, 멀티테넌시, 감사 로그, OpenTelemetry 텔레메트리,
다국어 UI(48개 로케일)를 제공한다. 백엔드는 Express + MongoDB(Mongoose), 프론트엔드는 React + Vite이며,
npm workspaces + Turborepo 모노레포로 구성된다.

---

## 2. 기술 스택

### 공통
| 항목 | 내용 |
| --- | --- |
| 패키지 관리 | npm 11.13.0 workspaces (`api`, `client`, `packages/*`), Bun 스크립트 병행(`b:*`) |
| 빌드 오케스트레이션 | Turborepo (`turbo.json`) |
| 라이브러리 빌드 | `tsdown` (packages/*), `vite` (client 앱) |
| 린트/포맷 | ESLint 9 flat config (`eslint.config.mjs`), Prettier 3, `@shadcn/lint`, `eslint-plugin-sonarjs` |
| 테스트 | Jest 30 (워크스페이스별), Playwright (`e2e/`), Stryker(뮤테이션), Lighthouse |
| Git 훅 | husky — `pre-commit`(lint-staged + static-checks), `pre-push`(`scripts/pre-push.mts`) |

### 백엔드 (`api`, `packages/api`, `packages/data-schemas`)
- Node.js + **Express 5**, CJS(`api`) + TypeScript(`packages/*`)
- **MongoDB / Mongoose** (주 저장소), **PostgreSQL / `pg`** (일부 기능: pgvector RAG, favorite 백엔드)
- **Redis** (`ioredis`, `@keyv/redis`, `connect-redis`, `rate-limit-redis`) — 선택적. 캐시·스트림 job store·레이트 리밋
- **MeiliSearch** — 대화/메시지 전문 검색
- 에이전트: `@librechat/agents`, `@langchain/langgraph-checkpoint(-mongodb)`
- LLM SDK: `openai`, `@anthropic-ai/vertex-sdk`, `@google/genai`, `@aws-sdk/client-bedrock-runtime`
- MCP: `@modelcontextprotocol/sdk`
- 인증: `passport` (local, jwt, google, github, discord, facebook, apple, LDAP, SAML, OpenID), `jsonwebtoken`, `@simplewebauthn/server`(패스키)
- 스토리지: 로컬 FS / `@aws-sdk/client-s3` / `@azure/storage-blob` / `firebase`
- 파일 처리: `sharp`, `pdfjs-dist`, `mammoth`, `xlsx`, `jszip`, `file-type`
- 관측: `winston`, `prom-client`, OpenTelemetry SDK + instrumentation

### 프론트엔드 (`client`, `packages/client`, `packages/chat`)
- **React 18 + TypeScript + Vite**, `react-router-dom`
- 서버 상태: **`@tanstack/react-query`**, 클라이언트 상태: **Recoil → Jotai 마이그레이션 중**
- UI: Tailwind CSS, Radix UI, **Ariakit**, `framer-motion`, `lucide-react`, `class-variance-authority`
- 스트리밍: `sse.js`
- 마크다운/수식/다이어그램: `react-markdown`, `remark-*`/`rehype-*`, `katex`, `mermaid`
- 코드: `monaco-editor`, `@codesandbox/sandpack-react`
- i18n: `i18next` + `react-i18next`
- RUM: `@hyperdx/otel-web` + OTLP exporter

### 외부 서비스 (`docker-compose.yml`)
`LibreChat`(api) · `admin-panel` · `mongodb:8.0` · `meilisearch:v1.35.1` · `vectordb`(pgvector 0.8.0-pg15) · `rag_api`

---

## 3. 디렉토리 구조

```
/
├── api/                    백엔드 Express 애플리케이션 (CJS, "wiring" 레이어)
├── client/                 React SPA
├── packages/               공유 워크스페이스 패키지 (TypeScript)
│   ├── api/                @librechat/api        — 백엔드 비즈니스 로직 (TS)
│   ├── data-schemas/       @librechat/data-schemas — Mongoose 스키마·모델·DB 메서드
│   ├── data-provider/      librechat-data-provider — 프론트/백엔드 공유 타입·API 정의·설정 스키마
│   ├── client/             @librechat/client     — 공유 UI 프리미티브·테마
│   ├── chat/               @librechat/chat       — 채팅 상태/전송/메시지 컴포넌트 (앱 비의존)
│   └── channel-gateway/    @librechat/channel-gateway — Slack 등 외부 채널 워커 (별도 프로세스)
├── config/                 운영 CLI 스크립트 (사용자/밸런스/마이그레이션/캐시)
├── scripts/                정적 검사 도구 (casing, imports, i18n, css, diagnostics …)
├── e2e/                    Playwright E2E·벤치마크·Lighthouse·Bombadil 스펙
├── docs/                   기능별 설계·API 문서 (`docs/kr/`에 한국어 번역본)
├── helm/                   Kubernetes Helm 차트
├── otel/, search/, redis-config/, vendor/, formal/   인프라·보조 자산
├── librechat.yaml          런타임 설정 (엔드포인트·MCP 서버·인터페이스)
├── CLAUDE.md               이 포크의 작업 규칙 (가장 먼저 읽는다)
├── AGENTS.md               upstream 컨트리뷰터/에이전트 규칙
└── CONTEXT.md              도메인 용어 사전
```

### `api/` (백엔드 wiring)
| 경로 | 역할 |
| --- | --- |
| `api/server/index.js` | 서버 엔트리포인트. DB 연결, 미들웨어 체인, 라우트 등록, 리스닝, 그레이스풀 셧다운 (~700줄) |
| `api/server/routes/` | Express 라우터 (최상위 42개 + `admin/`, `agents/`, `files/` 서브디렉토리). `index.js`가 전부 모아 export |
| `api/server/controllers/` | 요청 핸들러. `controllers/agents/`가 채팅 생성의 중심 |
| `api/server/middleware/` | 인증(`requireJwtAuth`), 밴, 레이트 리밋, 모더레이션, 리소스 접근 검사, 에러 핸들러 |
| `api/server/services/` | 엔드포인트 초기화, MCP, 파일, 스케줄, 채널, 권한, OAuth/토큰 등 서비스 wiring |
| `api/models/index.js` | `createMethods(mongoose, …)`로 DB 메서드 번들 생성 + `seedDatabase` |
| `api/db/` | `connectDb`, `createModels`, MeiliSearch `indexSync` |
| `api/cache/` | Keyv 기반 로그 스토어, 분산 락, 밴/위반 기록 |
| `api/strategies/` | Passport 전략 구현 (소셜·LDAP·SAML·OpenID·JWT) |
| `api/app/clients/` | `BaseClient` 등 레거시 클라이언트 기반 클래스 |

### `client/src/` (React SPA)
| 경로 | 역할 |
| --- | --- |
| `main.jsx`, `App.jsx` | 엔트리 + Provider 스택 (React Query → Recoil → Direction → Theme → Toast → DnD → Router) |
| `routes/` | 라우트 컴포넌트 (`ChatRoute`, `Search`, `Skills`, `Automations`, `Dashboard`, `Marketplace` …) |
| `components/` | 기능별 UI 트리 (`Chat`, `Agents`, `MCP`, `Skills`, `Channels`, `Artifacts`, `SidePanel`, `Nav` …) |
| `data-provider/` | React Query 쿼리·뮤테이션 훅 (도메인별 서브폴더 + `queries.ts`/`mutations.ts`) |
| `hooks/` | 기능 훅. `hooks/SSE/`가 스트리밍 이벤트 처리 |
| `store/` | Recoil/Jotai atom. `jotai-utils.ts`가 영속 atom 헬퍼 |
| `locales/` | 48개 로케일 × `translation.json` (영어만 직접 수정) |
| `lib/rum/` | RUM 텔레메트리 + 자격증명 경로 마스킹(`privacy.ts`) |

### `packages/api/src/` (백엔드 로직, 2,500+ 파일)
주요 도메인 디렉토리: `agents/`(에이전트 실행 전반) · `stream/`(생성 job·SSE 재개) · `mcp/` · `skills/` ·
`files/` · `channels/` · `schedules/` · `acl/`(권한) · `app/`(설정 로딩·AppService) · `endpoints/`(공급자별 설정) ·
`auth/` · `oauth/` · `cache/` · `db/` · `memory/` · `admin/` · `telemetry/` · `rum/` · `tools/` · `code/`

---

## 4. 핵심 모듈 / 컴포넌트

### 백엔드
| 파일 | 책임 |
| --- | --- |
| `api/server/index.js` | 부팅 시퀀스: Redis 대기 → `connectDb()` → `indexSync()`(백그라운드) → 보안 헤더 → `seedDatabase` → 이벤트 연결 소유자 마이그레이션 → 고아 프리뷰 스윕 → favorites 초기화 → `getAppConfig()` → 미들웨어 → 라우트 → `app.listen`. `/health`, `/livez`, `/readyz` 제공 |
| `api/server/routes/index.js` | 모든 라우터를 모아 단일 객체로 export (behavior 없음) |
| `api/server/routes/agents/index.js` | `/api/agents` 라우터. JWT·밴·리밋 적용 후 `/chat` 서브라우터, `GET /chat/stream/:streamId`(SSE 재개), `/chat/abort`, `/chat/active`, `/chat/status/:conversationId`, `/chat/queued-turns`, `/v1/*`(OpenAI 호환) 노출 |
| `api/server/routes/agents/chat.js` | 채팅 턴 미들웨어 파이프라인 + `POST /`, `POST /:endpoint`(ephemeral), `POST /resume` |
| `api/server/controllers/agents/request.js` | `ResumableAgentController` (3,600줄). 턴 수용(admission), 멱등성 클레임, 사용자 메시지 선할당, 생성 job 생성, 제목 생성 트리거, 에러 턴 저장, 스케줄/이벤트 결과 정산 |
| `api/server/controllers/agents/client.js` | `AgentClient extends BaseClient` (6,300줄). 메시지 히스토리 구성, 첨부·문서 처리, 메모리, 스티어링 배선, 액티비티/추론 라벨 생성, `createRun()` 호출과 실행 수명주기 |
| `api/server/services/Endpoints/agents/initialize.js` | 요청당 에이전트 로딩·툴 초기화·공급자 옵션 해석 후 `new AgentClient({...})` 반환 |
| `packages/api/src/stream/GenerationJobManager.ts` | 생성 job의 단일 권위. 상태·멱등성·스티어 큐·프리엠션·정산(settlement)·사용량 집계 |
| `packages/api/src/stream/createStreamServices.ts` | `IJobStoreV2` + `IEventTransport` 구현 선택 (Redis vs in-memory, `USE_REDIS_STREAMS`) |
| `packages/api/src/app/` | `AppService`/`loader`/`resolve` — `librechat.yaml` + env를 `appConfig`로 해석, 테넌트·역할별 오버라이드·캐시 무효화 |
| `packages/api/src/mcp/MCPManager.ts`, `UserConnectionManager.ts`, `ConnectionsRepository.ts` | MCP 서버 연결 수명주기, OAuth, 툴 디스커버리, 승인 정책 |
| `packages/api/src/acl/accessControlService.ts` | ACL 엔트리 기반 리소스 권한 부여/검사 (에이전트·프롬프트·공유 링크) |
| `packages/data-schemas/src/schema/*.ts` | 55개 Mongoose 스키마 (`convo`, `message`, `agent`, `user`, `file`, `skill`, `schedule`, `queuedTurn`, `triggerDelivery`, `aclEntry` …) |
| `packages/data-schemas/src/methods/*.ts` | 112개 모델별 DB 메서드 모듈. `createMethods(mongoose, deps)`로 주입 조립 |
| `packages/data-schemas/src/tenant/` | 테넌트 격리 플러그인·정책·적합성 검사 |

### 프론트엔드
| 파일 | 책임 |
| --- | --- |
| `client/src/App.jsx` | Provider 스택 구성. `RouterProvider`에 `useTransitions={false}` 명시 |
| `packages/chat/src/core/` | UI 비의존 채팅 코어 — `reducer.ts`, `transport/sse.ts`, `resumable/*`, `steer/*`, `turns/*`, `parts/*`, `stream/merge.ts` |
| `packages/chat/src/react/` | 코어를 감싼 React 훅 (`useResumableSSE`, `useAdaptiveSSE`, `useStepHandler`, `useUsageHandler` …) |
| `packages/data-provider/src/createPayload.ts` | submission → `POST /api/agents/chat/:endpoint` 페이로드·URL 생성 |
| `packages/data-provider/src/api-endpoints.ts` | 모든 REST 엔드포인트 URL 정의 (동적 세그먼트 인코딩 포함) |
| `packages/data-provider/src/keys.ts` | React Query 쿼리/뮤테이션 키 |
| `packages/data-provider/src/config.ts` | `configSchema` — `librechat.yaml`의 Zod 스키마 (새 설정 레버는 여기 추가) |
| `client/src/hooks/SSE/` | 스트림 이벤트 → 메시지 캐시 반영 (`useContentHandler`, `useAttachmentHandler`, `resumable.ts`, `steer.ts`) |

---

## 5. 데이터 흐름

### 5.1 채팅 턴 (핵심 경로)

```
[브라우저]
 1. client/src/components/Chat (사용자 입력)
 2. @librechat/chat 의 submission 생성
 3. createPayload() → POST /api/agents/chat/:endpoint  (SSE, sse.js)
        │
[서버 — 전역 미들웨어: api/server/index.js]
 4. securityHeaders → productTracking → requestContext → agentStartupIngress(/api/agents/chat)
    → metrics → noIndex → body parser(3mb) → mongoSanitize → cors → cookieParser
    → compression → static → telemetry → passport.initialize → capabilityContext
        │
[/api/agents — routes/agents/index.js]
 5. requireJwtAuth → 트리거 신원 캡처 → (privateTextIngress) → checkBan → uaParser
 5b. /chat 서브라우터: strictConfigMiddleware → 레이트 리밋
     (LIMIT_MESSAGE_IP / LIMIT_MESSAGE_USER 가 켜진 경우에만:
      generationRetryProbeLimiter → detectGenerationRetry → generationRetryLimiter
      → messageIpLimiter → messageUserLimiter. 에이전트 트리거는 면제)
        │
[/api/agents/chat — routes/agents/chat.js]
 6. admitAssistantRequest → validateChatMessageIds → restoreResumeContext
    → PII 필터 → moderateText → checkAgentAccess(USE 권한)
    → canAccessAgentFromBody(VIEW) → validateConvoAccess → guardSubagentThreadTurn
    → buildEndpointOption → createOpenIDTokenRefresh
        │
[컨트롤러]
 7. controllers/agents/request.js (ResumableAgentController)
      - 멱등성 클레임 / 재시도 탐지 / 컴팩션 거부 판단
      - GenerationJobManager 로 생성 job 생성 (streamId 발급)
 8. services/Endpoints/agents/initialize.js → initializeClient()
      - 에이전트 로드, 툴/MCP 초기화, 공급자 옵션 해석 → new AgentClient()
        │
[실행]
 9. AgentClient.sendMessage() → buildMessages() → createRun() (@librechat/agents / LangGraph)
      - 체크포인터: @langchain/langgraph-checkpoint-mongodb
      - 툴 호출: 내장 툴 / MCP / 스킬 / 코드 환경 (승인 정책 통과 시)
10. 그래프 이벤트 → GenerationJobManager → jobStore + eventTransport
      (Redis: RedisJobStore/RedisEventTransport, 미설정: InMemory*)
        │
[영속화]
11. packages/data-schemas methods → MongoDB (message / convo / transaction / toolCall …)
12. indexSync → MeiliSearch 색인
        │
[응답]
13. SSE 프레임 → packages/chat/src/core/transport/sse.ts → normalizeFrame()
14. client/src/hooks/SSE + @librechat/chat/react 핸들러 → reducer → React Query 캐시 갱신
```

보조 경로:
- **재연결/재개**: `GET /api/agents/chat/stream/:streamId` — job store에 남은 이벤트부터 이어 받음 (`packages/chat/src/core/resumable/*`)
- **중단**: `POST /api/agents/chat/abort` → `GenerationJobManager` abort → `abortMiddleware`
- **HITL 재개**: `POST /api/agents/chat/resume` (툴 승인 / Ask User 응답)
- **큐 적재 턴**: 생성 중 제출된 메시지는 `queuedTurn` 컬렉션에 FIFO로 적재되어 순차 실행
- **스티어링**: 실행 중 주입. `SteeringLifecycle.ts`, `SteerRecovery.ts`

### 5.2 외부 트리거 흐름
- **스케줄(cron)**: `packages/api/src/schedules/engine.ts` → `fire.ts` → 소유자 재수화·정책 검증·용량 확보 후 일반 채팅 턴과 동일한 실행 경로
- **외부 이벤트 수신**: `POST /api/agents/events/in` — 본문 파서보다 **먼저** 등록됨(서명이 raw body를 덮기 때문). `routes/ingress.js`
- **Slack 등 채널**: `packages/channel-gateway`가 별도 프로세스로 Socket Mode 수신 → HTTP로 LibreChat API 호출 (`packages/api/src/channels/`)

### 5.3 설정 흐름
`librechat.yaml` + 환경변수 → `loadCustomConfig()` → `configSchema`(Zod, data-provider) 검증 →
`packages/api/src/app/`에서 `appConfig` 해석(테넌트/역할 오버라이드 포함) → 캐시 → 요청 시 `req.config`로 노출.
클라이언트는 `GET /api/config`로 인터페이스 설정을 받는다.

### 5.4 인증 흐름
`POST /api/auth/login` → `requirePreAuthTenantContext` → `logHeaders` → `requireSameOrigin` →
`loginLimiter` → `checkBan` → `validateEmailLogin` → `requireLocalAuth`(또는 LDAP 설정 시 `requireLdapAuth`) →
`setBalanceConfig` → `loginController` → JWT 발급(쿠키 + Bearer). 소셜/OpenID/SAML은 `api/strategies/`의
Passport 전략과 `/oauth` 라우터를 거친다. 이후 모든 요청은 `requireJwtAuth`(passport-jwt)로 `req.user`를 얻고,
토큰 갱신은 `POST /api/auth/refresh`, 로그아웃은 `POST /api/auth/logout`(쿠키 선정리 후 JWT 검증)이다.
사용자 문서를 변경하는 코드는 **auth user document 캐시를 반드시 무효화**해야 한다(AGENTS.md).

---

## 6. 주요 의존 관계

### 워크스페이스 의존 그래프 (package.json 기준, 단방향)

```
librechat-data-provider  (외부 의존 없음 — 그래프의 뿌리)
      ├── @librechat/data-schemas ──┐
      ├── @librechat/client ────────┤
      │        └── @librechat/chat ─┤
      ├── @librechat/channel-gateway│
      │                             │
      └──────────── @librechat/api ─┘   (+ @librechat/agents, @librechat/code)
                          │
                         api/      (Express wiring; @librechat/api, data-schemas, data-provider, agents)
                          
client/  ← @librechat/chat, @librechat/client, librechat-data-provider
```

규칙:
- `packages/chat`는 **앱(`client/src`)을 절대 import 하지 않는다**. ESLint `chat/boundary` 규칙이 강제한다.
- `packages/chat/src/core`는 **JSX를 쓸 수 없다**(UI 비의존). ESLint `no-restricted-syntax`로 차단.
- `packages/api` / `packages/data-provider` / `client`의 공개 시그니처에 Mongoose 타입(`FilterQuery`, `Types.ObjectId`, `Document`)을 노출하지 않는다. DB 계약은 `packages/data-schemas` 소유.
- `packages/api` 모듈은 설정·DB 메서드·클라이언트를 **호출자로부터 주입받는다**(`createModels(mongoose)` 형태). 앱 싱글톤을 직접 import 하지 않는다.

### 호출 방향 (런타임)

| 호출자 | 피호출자 |
| --- | --- |
| `api/server/routes/*` | `api/server/controllers/*`, `api/server/middleware/*` |
| `api/server/controllers/agents/*` | `api/server/services/*`, `@librechat/api`, `api/models` |
| `api/server/services/Endpoints/agents/initialize.js` | `@librechat/api` (agents/mcp/tools), `AgentClient` |
| `AgentClient` | `@librechat/agents`(`createRun`), `GenerationJobManager`, `api/models` |
| `api/models/index.js` | `@librechat/data-schemas`(`createMethods`), `@librechat/api` 헬퍼 |
| `@librechat/api` | `@librechat/data-schemas`, `librechat-data-provider`, `@librechat/agents` |
| `client/src/data-provider/*` | `librechat-data-provider`(`api-endpoints`, `keys`, `data-service`) |
| `client/src/components/Chat` | `@librechat/chat`(상태/전송), `@librechat/client`(프리미티브) |

### 빌드 순서 (`turbo.json`)
`librechat-data-provider` → `@librechat/data-schemas` / `@librechat/client` → `@librechat/api` / `@librechat/chat` → `client`

---

## 7. 개발 시 주의사항

> 작업 규칙은 루트의 **`CLAUDE.md`**(이 포크의 작업 규칙 — 명령어·금지 사항·작업 흐름·커스터마이징 정책)와
> **`AGENTS.md`**(upstream 기술 규칙 전문)에 있다. 도메인 용어는 **`CONTEXT.md`** 에 정의되어 있다. 아래는 그 요약이다.

### 모듈 경계
1. **새 백엔드 로직은 전부 `packages/api`(TS)에 쓴다.** `api/`는 wiring 전용 — require, 라우트 등록, TS 모듈 호출만 둔다. CJS 파일에 분기·헬퍼·검증·서비스 호출을 추가하려면 그 로직은 `packages/api`로 가야 한다 (`MCPRequestContext.js`가 기준 형태: 13줄 re-export).
2. DB 계약은 `packages/data-schemas`, 프론트/백 공유 API 로직은 `packages/data-provider`.
3. 새 제한·타임아웃·토글·기능은 **설정 가능하게** 출시한다. `packages/data-provider/src/config.ts`의 `configSchema`에 필드를 추가하고, 기본값은 기존 동작을 그대로 재현해야 한다. 하드코딩 상수와 env 전용 스위치는 이유가 필요하다.
4. 모듈은 의존성을 **주입받는다**. `packages/api/src/mcp`의 정적 싱글톤은 따라 쓸 패턴이 아니라 더 확장하지 말아야 할 형태다.

### 서비스 실패 처리 (`packages/api`, `packages/data-schemas`)
- 성공 시 평범한 값 반환. `null`은 "문서 없음"처럼 **문서화된 부재**에만 쓴다 — 쿼리 실패를 숨기는 데 쓰지 않는다.
- 호출자가 복구 가능한 예상 실패는 `{ ok: true; value } | { ok: false; error: { code } }` 형태의 판별 결과를 선호.
- DB/공급자/네트워크 같은 예기치 못한 실패와 불변식 위반은 **throw**. 예외를 잡아 truthy 레코드/`null`/`{ message }`로 바꾸지 않는다 (장애가 HTTP 200으로 나간다).
- HTTP/스트림/잡 경계에서 **원시 예외·스택·쿼리문·자격증명·요청 본문·헤더·공급자 페이로드를 절대 클라이언트로 내보내지 않는다.** `getSafeErrorMetadata`를 쓴다 (`packages/api/src/utils/errors.ts`).
- 지역화는 UI 책임이다. 백엔드는 안정적인 코드를 내보내고, UI가 매핑한다.
- `packages/data-schemas/src/methods/prompt.ts`의 `{ message }` 반환은 **확장하지 말 패턴**.

### 테넌트 격리 (ESLint로 강제)
- `Model.bulkWrite()` 금지 → `tenantSafeBulkWrite()` 사용 (Mongoose 미들웨어가 bulkWrite에 안 걸려 격리 플러그인이 우회됨).
- `Model.collection.*` 금지 (raw 드라이버는 모든 미들웨어 우회).
- 테넌트 범위 밖 쿼리는 strict 모드에서 거부된다. 시스템 작업은 `runAsSystem()`으로 감싼다.

### 프론트엔드
- **상태 소유권**: 새 상태는 항상 Jotai. 기존 atom 변환 단위는 "atom 1개 + 그것을 읽고 쓰는 모든 파일"이다. 기능이 직접 쓰고 읽는 상태는 기능 소유(Jotai, 기능 내부), 앱 전역 설정/셸 상태(`maximizeChatSpace`, `showScrollButton`, `enterToSend`, 아티팩트 표시)는 `~/store`에서 꺼내지 않고 **props나 호스트 컨텍스트로 주입**받는다. 영속 atom은 `client/src/store/jotai-utils.ts` 헬퍼 사용.
- **모든 노출 문구는 `useLocalize()`** 를 통하고, `client/src/locales/en/translation.json`의 **영어 키만** 수정한다.
- 액션/정렬 메뉴는 `@librechat/client`의 `DropdownPopup` + `Ariakit.MenuButton` 패턴 (`HeaderMenu.tsx`, `useExportShare.tsx` 참고). **Radix `DropdownMenu` 계열을 다시 도입하지 않는다.**
- API 상호작용은 React Query로, 뮤테이션 후 관련 쿼리를 무효화한다. 키는 `packages/data-provider/src/keys.ts`에 정의.
- 스타일은 기존 `@librechat/client` 프리미티브와 variant를 먼저 조합한다. 원시 팔레트 유틸리티·하드코딩 색상·임의 테마 CSS 금지, 시맨틱 테마/Tailwind 역할만 사용. 라이트/다크 + reduced motion 지원.
- 로딩·빈 상태·성공·실패·취소·재시도·세션 복원까지 모두 구현해야 "완료"다.

### 코드 스타일
- **변수·객체·파라미터·함수 이름은 의미가 유지되는 한 짧은 단어 하나로.** 스코프와 타입이 맥락을 제공한다 (`sessionProvider` 대신 `provider`). 파일명도 짧은 단어 하나, 관련 모듈은 한 단어 디렉토리로 묶는다.
- **같은 디렉토리에 대소문자/확장자만 다른 두 모듈을 두지 않는다** (`Files.tsx` + `files.ts`, `Row.tsx` + `row/`). macOS/Windows는 대소문자를 무시해 로컬 빌드가 깨지고 Linux CI는 통과한다. `casing` 정적 검사가 거부한다.
- 플랫한 early return, 순수 함수, 명시적 타입. `any`·광범위한 `unknown`/캐스트·중복 타입·동적 import 회피.
- **import는 3구역**: ① 패키지 값(짧은 줄 먼저, `react`가 맨 처음) ② `import type`(긴 줄 먼저, 패키지 타입 → 로컬 타입) ③ 로컬/프로젝트 값(긴 줄 먼저). 인라인 `type` 대신 독립 `import type { ... }`. 수정한 파일에 `npm run sort-imports -- <경로>` 실행 (인수 없이 실행하면 전체 소스 루트를 재작성한다).
- 주석은 자명하지 않은 동작이나 공개 API 계약에만.

### 성능
- 시작·인증·설정·파일·메시지 로딩 경로에서 **직렬 DB 읽기를 피하고** 이미 로드한 요청 데이터를 재사용한다. 독립적인 읽기는 병렬로 시작한다.
- 공유 메시지 배열에 대한 추가 순회와 불필요한 할당을 피한다.
- 권한/테넌트 검사를 약화시키거나, 검사 통과 전에 응답을 쓰지 않는다.
- 핫 패스 변경 시 추가된 DB/네트워크 호출·직렬 대기·할당을 PR에 명시하고 전후를 측정한다.
- `npm run lighthouse` — CI 레인은 Mongo 쿼리마다 250ms를 더해 LCP를 검사한다 (`e2e/lighthouse/README.md`).

### 검증
- **빌드는 타입체크가 아니다.** `packages/api`, `packages/client`, `packages/chat`, `packages/data-schemas`는 `tsdown`으로 타입 검사 없이 emit 한다. 수정한 워크스페이스에서 타입체크를 직접 실행해야 한다(`npm run typecheck -w <워크스페이스>`). (`packages/client`는 `*.spec.ts(x)`/`*.test.ts(x)`를 타입체크에서 아예 제외)
- `npm run static-checks -- --against origin/dev` — PR의 정적 검사 재현. 느린 게이트는 `npm run static-checks:full`.
- pre-push 훅이 같은 검사(느린 티어 + 타입체크)를 푸시 대상 커밋에 실행한다. 더티 워크트리나 HEAD가 아닌 ref는 거부하므로, 우회하지 말고 먼저 커밋한다.
- 테스트는 **소유 워크스페이스에서 집중 실행**한다 (`npm run test:api`, `test:client`, `test:packages:*`). 모노레포 전체를 돌리지 않는다.
- 내부 모킹보다 실제 로직과 spy를 선호한다. DB는 `mongodb-memory-server`, MCP는 실제 MCP SDK. **외부 HTTP API나 제어 불가 서비스만** 모킹한다.
- 프론트엔드 테스트는 컴포넌트 옆 `__tests__/`와 `test/layout-test-utils` 사용.

### 보안 관련 체크리스트
- 자격증명을 받거나 반환하는 엔드포인트를 추가·변경하면 같은 변경에서 `client/src/lib/rum/privacy.ts`의 `CREDENTIAL_ROUTES`/`CREDENTIAL_HEADER`를 갱신하고 `privacy.spec.ts`에 회귀 케이스를 추가한다. 배포 base path를 포함한 모든 라우트/별칭을 확인한다.
- 사용자 문서를 변경하는 코드(대량 역할/사용자 변경 포함)는 해당 사용자의 auth 문서 캐시를 무효화한다. 안 하면 버스트 캐시된 JWT 요청이 캐시 만료까지 낡은 `req.user`를 본다.

### 브랜치 / PR
- 이 포크에는 `main` 하나만 있다. upstream의 `dev`/`canary` 워크플로는 여기에 적용되지 않는다. `AGENTS.md`의 Branching 절을 보라.
- PR 하나는 독립적으로 리뷰 가능한 변경 하나만. 작업 중 발견한 다른 버그는 별도 PR로 분리한다.
- 워크트리는 stash 스택을 공유한다 — 맨 `git stash pop`을 쓰지 말고 WIP 커밋을 선호한다.
- 리뷰는 요약 코멘트가 아니라 **인라인 스레드를 직접 읽는다.** 라운드마다 집중 테스트 + 워크스페이스 타입체크 + 푸시 후, 정확한 remote HEAD를 지정해 다음 리뷰를 요청한다.
