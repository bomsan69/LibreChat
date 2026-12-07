# README (한국어 번역)

> 루트 `README.md`의 한국어 번역본이다. **정본은 루트 `/README.md`** 이며,
> 원본이 변경되면 이 번역본도 같은 변경에서 갱신한다.

# LibreChat (사내 포크)

LibreChat을 포크해 사내용으로 커스터마이징한 셀프 호스팅 AI 채팅·에이전트 플랫폼이다.
이 README는 개발 환경에서 실행하는 방법, 배포 방법, 그리고 코드를 고치기 전에 알아야 할 것을 다룬다.

## Project Info

| 항목 | 값 |
|---|---|
| **Path** | `/Users/jeahyungchung/Project/claude_code/boranet_LibreChat` |
| **Repository** | `https://github.com/bomsan69/LibreChat` |
| **Upstream** | `https://github.com/LibreChat-AI/LibreChat` |
| **Version** | `v0.8.9` (`package.json`) |
| **Runtime** | Node 24.22.3 (`.nvmrc`), npm 11.13.0, Bun 1.4.4 선택 (`.bun-version`) |

---

## 개요

LibreChat은 여러 LLM 공급자(OpenAI, Anthropic, Google, AWS Bedrock, Azure, 그리고 OpenAI 호환
엔드포인트)를 하나의 웹 채팅 UI 뒤에 두고, 그 위에서 에이전트를 실행한다. LangGraph 기반 에이전트
그래프에 MCP 서버·스킬·코드 실행을 툴로 붙이고, 재개 가능한 스트리밍, 승인 게이트, 스케줄 실행,
Slack 같은 외부 채널 수신을 지원한다.

npm workspaces + Turborepo 모노레포 구조다:

| 워크스페이스 | 역할 |
|---|---|
| `api/` | Express 서버 — wiring 전용(라우트, 미들웨어 등록, TypeScript 모듈 호출) |
| `packages/api/` | `@librechat/api` — 모든 백엔드 로직, TypeScript |
| `packages/data-schemas/` | `@librechat/data-schemas` — Mongoose 스키마·모델·DB 메서드 |
| `packages/data-provider/` | `librechat-data-provider` — 프론트·백엔드 공유 타입, 엔드포인트 정의, `librechat.yaml` 스키마 |
| `client/` | React + Vite 단일 페이지 앱 |
| `packages/client/`, `packages/chat/` | 공유 UI 프리미티브, 그리고 앱에 의존하지 않는 채팅 상태·전송 레이어 |
| `packages/channel-gateway/` | Slack 등 채널 워커 (별도 프로세스) |

모듈 책임, 요청 경로, 의존 관계 그래프는 [`ARCHITECTURE.md`](../../ARCHITECTURE.md)에 있다.
코드를 고치기 전에 읽어라.

---

## 이 배포가 이미 커스터마이징한 것

아래 두 파일은 모두 **gitignore 대상**이다. 즉 머신별 파일이고 저장소를 통해 공유되지 않는다.
팀이 복구할 수 있는 곳에 사본을 두되, API 키는 커밋에 들어가지 않게 하라.

**`librechat.yaml`** — 런타임 설정:
- `Qwen3.6`이라는 이름의 커스텀 OpenAI 호환 엔드포인트 (`baseURL` + `apiKey`,
  `models.default: ["qwen3.8-27b-awq"]`, `models.fetch` 없음)
- `modelSpecs.list` 항목(`default: true`) — 새 채팅을 이 모델 하나로 고정한다. 아래 "모델 하나로
  고정하기" 참고
- stdio로 동작하는 `erp` MCP 서버. `uv --directory /opt/mcp/erp_connector run erp-connector`로 실행되고
  `ERP_API_TOKEN`을 전달하며 `initTimeout: 30000`

**`docker-compose.override.yml`** — 위 설정을 위한 컨테이너 배선:
- `librechat.yaml`을 컨테이너에 읽기 전용으로 마운트
- 호스트의 `erp_connector` 저장소를 `/opt/mcp/erp_connector`에 바인드 마운트
- `ERP_API_TOKEN`과 `uv` 캐시·가상환경 경로를 전달
- `SCHEDULES_SINGLE_PROCESS=true` 설정. 이 배포가 정확히 한 개의 레플리카로 돈다는 선언이다.
  스케줄·이벤트 기반 에이전트 실행은 이 선언이나 공유 Redis 스트림 저장소(`USE_REDIS_STREAMS=true`)
  중 하나를 요구하고, 둘 다 없으면 실행을 거부한다.

즉 현재 패턴은 **새 기능이 코드 변경이 아니라 설정 + 마운트된 MCP 서버로 들어온다**는 것이다.
그 경로를 우선하라.

### 모델 하나로 고정하기

**이 배포에 실제로 적용되어 있다.** 전부 설정만으로 가능하고(코드 변경 없음), 되돌리는 것도 각
파일에서 한 줄씩만 고치면 된다. 이 배포는 셀프호스팅 모델 `qwen3.8-27b-awq` 하나만 제공하고, 새
채팅은 사용자가 아무것도 고르지 않아도 그 모델로 시작된다.

- `librechat.yaml`의 `Qwen3.6` 엔드포인트에는 `models.fetch`가 없고
  `models.default: ["qwen3.8-27b-awq"]`만 있다. 모델 선택 목록에 이 모델 하나만 표시되고, 다른
  모델명을 직접 입력할 수 있는 자유 입력 칸도 없다.
- `.env`의 `ENDPOINTS=agents`가 기본으로 켜져 있는 내장 엔드포인트(OpenAI/Anthropic/Google/Assistants,
  `OPENAI_API_KEY=user_provided` 등으로 활성화됨)를 엔드포인트 선택 목록에서 완전히 숨긴다.
  `Qwen3.6` 같은 커스텀 엔드포인트는 이 목록과 무관하게 항상 노출된다. `agents`는 목록에 남겨
  둬야 한다 — 이 포크의 ERP MCP 기능이 Agents 엔드포인트를 통해 동작하므로, 빼면 ERP 연동까지
  같이 죽는다.
- `librechat.yaml`의 `modelSpecs.list` 항목이 `Qwen3.6`/`qwen3.8-27b-awq`를 하드 디폴트
  (`default: true`)로 고정해서, 새 채팅이 선택 과정 없이 바로 그 모델로 시작된다:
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
  모델 선택 버튼 자체는 여전히 보인다("Qwen3.6"이 이미 선택된 채로 표시됨). 다만 그 드롭다운을
  열어도 전환할 수 있는 다른 모델·엔드포인트가 전혀 없다.
  **알려진 한계(직접 재현해서 확인함):** 이 버튼을 완전히 숨기려고 `interface.modelSelect: false`를
  추가하고, 동시에 spec을 시작 설정에서 아예 빼려고 `showInMenu: false`까지 더하면 **새 채팅이
  통째로 깨진다**("Unable to load this chat's model or agent"). 버튼을 채우는 것과 새 채팅의
  기본값을 결정하는 것이 클라이언트에서 같은(숨김 필터가 적용된) spec 목록을 참조하기 때문에,
  그렇게 숨긴 spec은 둘 다에서 동시에 보이지 않게 된다. 채팅을 정상 동작시키면서 버튼까지 완전히
  없애려면 설정만으로는 안 되고 클라이언트 코드 수정이 필요하다.

---

## 사전 요구사항

- Node 24.22.3, npm 11.13.0
- MongoDB (필수)
- 아래 컨테이너 경로를 쓰려면 Docker와 Docker Compose
- 선택: MeiliSearch(전문 검색), Redis(캐시·재개 가능 스트림·레이트 리밋), RAG API + pgvector(파일 검색)

---

## 개발 환경 실행

```bash
# 1. 의존성 설치
npm ci

# 2. 환경 파일 생성 후 값 채우기
cp .env.example .env

# 3. 워크스페이스 패키지 빌드 (클라이언트 실행 전 필수)
npm run build:packages

# 4. 터미널 A — nodemon 백엔드, http://localhost:3080
npm run backend:dev

# 5. 터미널 B — Vite 개발 서버, http://localhost:3090
npm run frontend:dev
```

Vite 개발 서버가 `/api`와 `/oauth`를 백엔드로 프록시하므로, 개발 중에는 **http://localhost:3090** 을
열면 된다. `.env`의 `HOST`와 `PORT`가 백엔드 주소를 정하고(기본 `localhost:3080`),
`BACKEND_PORT`는 프록시 대상만 덮어쓴다.

소스에서 프로덕션에 가까운 형태로 실행하려면:

```bash
npm run frontend   # 모든 패키지와 클라이언트 번들 빌드
npm run backend    # 빌드된 클라이언트와 API를 PORT(3080)에서 서비스
```

유용한 변형: `npm run backend:dev:redis:single`(로컬 Redis 6379, `npm run redis:single`로 기동),
`npm run backend:inspect`(Node 인스펙터), `npm run update:local`(pull 후 재설치·재빌드).

### 헬스 엔드포인트

`GET /health`, `GET /livez`, `GET /readyz` (readiness는 Redis가 켜져 있으면 Redis도 확인한다).

### 변경 검증

```bash
npm run sort-imports -- <수정한 경로>
npm run typecheck -w <수정한 워크스페이스>
npm run test:api        # 또는 test:client / test:packages:*
npm run lint
npm run static-checks
```

**빌드 성공은 타입체크가 아니다.** `packages/api`, `client`, `packages/chat`,
`packages/data-schemas`는 `tsdown`으로 타입 검사 없이 emit 하므로 워크스페이스 타입체크를 직접
돌려야 한다. pre-commit과 pre-push 훅이 같은 검사를 다시 실행한다.

E2E 테스트: `npm run e2e:mock`(공급자 모킹) 또는 `npm run e2e`(실제). 시작·인증·설정·파일·메시지
로딩 경로를 바꿨다면 성능 게이트 `npm run lighthouse`도 돌린다.

---

## Docker로 실행

```bash
cp .env.example .env            # 시크릿 채우기
docker compose up -d
```

`docker-compose.yml`이 6개 서비스를 띄우고, `docker-compose.override.yml`이 자동으로 위에 병합된다:

| 서비스 | 이미지 | 비고 |
|---|---|---|
| `api` | `librechat-dev:latest` | `${PORT}` 공개. `.env`, `images/`, `uploads/`, `logs/`, `skill/` 바인드 |
| `admin-panel` | `librechat-admin-panel:latest` | 포트 `${ADMIN_PANEL_PORT:-3000}`. `ADMIN_PANEL_SESSION_SECRET` 필요 |
| `mongodb` | `mongo:8.0.20` | 데이터는 `./data-node`, `--noauth`로 기동 |
| `meilisearch` | `getmeili/meilisearch:v1.35.1` | 데이터는 `./meili_data_v1.35.1` |
| `vectordb` | `pgvector:0.8.0-pg15` | RAG 임베딩용 Postgres |
| `rag_api` | `librechat-rag-api-dev-lite:latest` | `.env`를 직접 읽는다 |

`docker-compose.yml`은 절대 직접 수정하지 말고 `docker-compose.override.yml`에 변경을 넣는다
(`docker-compose.override.yml.example`에 로컬 빌드 방법을 포함한 패턴이 있다).

배포된 이미지 대신 이 소스로 빌드한 이미지를 쓰려면 override 파일에 다음을 추가한다:

```yaml
services:
  api:
    image: librechat
    build:
      context: .
      target: node
```

`Dockerfile`은 단일 이미지를 빌드한다(Node 24 alpine, `npm run frontend` 후
`CMD npm run backend`, `EXPOSE 3080`). `Dockerfile.multi`는 빌드를 패키지별 스테이지와
`client-build` / `api-build` 타깃으로 쪼갠 것이고, 배포용 compose 파일이 이것을 쓴다.

---

## 배포

### Nginx 뒤의 Compose

```bash
npm run start:deployed    # docker compose -f ./deploy-compose.yml up -d
npm run stop:deployed
```

`deploy-compose.yml`은 개발 스택과 다르다. API는 공개(publish)하지 않고 `expose`만 하며,
`LibreChat-NGINX` 서비스가 트래픽을 받고, `NODE_ENV=production`과 `TRUST_PROXY=1`이 설정되며,
`librechat.yaml`이 컨테이너에 바인드 마운트된다. 배포된 체크아웃은
`npm run update:deployed`(또는 `npm run rebase:deployed`)로 갱신한다.

### 이 포크의 배포 방식: Cloudflare Tunnel, nginx 없음

이 배포는 `deploy-compose.yml`의 `client`(nginx) 서비스를 완전히 건너뛴다. Docker Compose 바깥에서
별도로 구성한 Cloudflare Tunnel(Zero Trust)이 Cloudflare 엣지에서 공개 TLS를 종료하고
`https://boranet.aifreechatbot.com`을 서버의 `localhost:3000` 평문 HTTP로 전달한다 — nginx 자체의
TLS·도메인 라우팅은 중복이 된다. 채팅 프론트엔드만 공개되고, Admin Panel은 `127.0.0.1`에만
바인딩되어 서버 자신에서만 접속 가능하다(`ssh -L 3001:localhost:3001 <user>@<server>` 후 로컬에서
`http://localhost:3001`).

두 이미지 모두 **소스에서 빌드**한다(공개 레지스트리 이미지가 아님) — 이 포크의 관리자 사용자
생성·비밀번호 변경 API와, Admin Panel 쪽의 대응 UI는 각 프로젝트의 체크아웃에만 존재한다:

1. 서버에 이 저장소와 별도 저장소인
   [`boranet-admin-panel`](https://github.com/bomsan69/admin-panel)
   ([`LibreChat-AI/admin-panel`](https://github.com/LibreChat-AI/admin-panel)의 포크)을 나란히
   체크아웃한다.
2. 이 저장소에 `.env`(`.env.example` 기반, 운영용 시크릿으로 새로 작성 — 개발용 `.env`를 그대로
   복사하지 않는다)와 `librechat.yaml`(개발용과 동일한 내용: `Qwen3.6` 엔드포인트, `modelSpecs`
   디폴트, `erp` MCP 서버)을 만든다. 인터넷에 노출하기 전에 `.env`의 `ALLOW_REGISTRATION=false`로
   설정한다 — 관리자만 계정을 만드는 인터넷 공개 인스턴스에서는 자가 가입을 꺼 둬야 한다.
3. [`deploy-compose.override.yml.example`](../../deploy-compose.override.yml.example)을
   `deploy-compose.override.yml`(gitignore 대상)로 복사하고, 표시된 두 경로(이 서버에서
   `erp_connector`와 `boranet-admin-panel`이 체크아웃된 위치)를 채운다.
4. 이 배포에 필요한 서비스만 이름으로 지정해서 띄운다 — `client`를 빼는 것이 nginx를 건너뛰는
   방법이다:
   ```bash
   docker compose -f deploy-compose.yml -f deploy-compose.override.yml \
     up -d --build api admin-panel mongodb meilisearch vectordb rag_api
   ```

### 쿠버네티스

Helm 차트는 [`helm/librechat`](../../helm/librechat)에 있다(차트 3.2.3). `values.yaml`, 예제,
[`DNS_CONFIGURATION.md`](../../helm/librechat/DNS_CONFIGURATION.md)가 포함된다. RAG API용 별도
차트는 [`helm/librechat-rag-api`](../../helm/librechat-rag-api)에 있다.

### 프로덕션 전 확인

- `CREDS_KEY`(16진수 64자)와 `CREDS_IV`(16진수 32자)를 명시적으로 설정한다. 설정하지 않으면 임시
  자격증명 파일에 생성되고, 그 파일을 잃은 재시작은 저장된 자격증명을 읽을 수 없게 만든다. 길이가
  틀리면 나중에 실패하는 대신 기동 자체를 거부한다.
- `JWT_SECRET`, `JWT_REFRESH_SECRET`을 설정한다.
- `DOMAIN_CLIENT`, `DOMAIN_SERVER`를 공개 URL로 설정한다.
- 리버스 프록시 뒤라면 `TRUST_PROXY=1`로 설정한다.
- `ALLOW_REGISTRATION`을 결정한다. 최초 계정은 아래 CLI 스크립트로 만든다.
- 검색은 `SEARCH=true`와 고유한 `MEILI_MASTER_KEY`로 활성화한다.
- 레플리카가 둘 이상이면 `USE_REDIS=true` / `USE_REDIS_STREAMS=true`를 켜고
  `SCHEDULES_SINGLE_PROCESS`를 제거한다.

---

## 설정

두 레이어이며 둘 다 gitignore 대상이다:

| 파일 | 용도 |
|---|---|
| `.env` | 시크릿과 인프라: 포트, `MONGO_URI`, 공급자 API 키, `JWT_*`, `CREDS_*`, Redis, MeiliSearch, OAuth, 텔레메트리. `.env.example`에 모든 키가 문서화되어 있다. |
| `librechat.yaml` | 제품 동작: 엔드포인트, 모델, MCP 서버, 인터페이스 토글, 레이트 리밋. `packages/data-provider/src/config.ts`의 `configSchema`로 검증되고, `librechat.example.yaml`이 레퍼런스다. |

새 동작을 넣을 때의 규칙: **새 제한·타임아웃·토글·기능은 `configSchema`에 필드를 얻어
`librechat.yaml`에서 설정할 수 있어야 한다.** 기본값은 기존 동작을 그대로 재현해야 한다.
하드코딩 상수와 env 전용 스위치는 이유가 필요하다.

### 운영 CLI 스크립트

```bash
npm run create-user          # 그 외: invite-user, list-users, reset-password, ban-user, delete-user
npm run add-balance          # 그 외: set-balance, list-balances, user-stats
npm run update-banner        # 그 외: delete-banner
npm run flush-cache
npm run reset-meili-sync
```

데이터 마이그레이션은 `config/`에 있고 모두 `--dry-run`을 지원한다.
예: `npm run migrate:agent-permissions:dry-run`.

---

## 이 포크를 커스터마이징하기

upstream을 계속 머지해야 하므로 **upstream 코드를 얼마나 적게 건드렸는지가 변경의 품질 기준이다.**
전체 정책은 [`CLAUDE.md`](../../CLAUDE.md)에 있고, 요약하면:

1. **설정이 먼저다.** `librechat.yaml` + MCP 서버로 할 수 있으면 코드를 고치지 않는다.
2. **기존 파일을 고치지 말고 새 파일을 추가한다.** upstream 파일에는 호출 한 줄만 넣는 것을 목표로
   한다. 기존 파일을 다시 쓰면 upstream 머지마다 충돌한다.
3. **백엔드 동작은 `packages/api/src/<도메인>/`(TypeScript)에 넣고, `api/`에는 넣지 않는다.**
   `api/`는 wiring 전용이다 — require, 라우트 등록, TypeScript 모듈 호출.
   `api/server/services/MCPRequestContext.js`가 기준 형태다.
4. DB 계약은 `packages/data-schemas`, 프론트·백엔드 공유 타입은 `packages/data-provider`,
   새 프론트 기능은 `client/src/components/<기능>/`에 넣는다.
5. **`AGENTS.md`의 기술 규칙은 수정하지 않는다** — upstream 것이다. 포크 규칙은 `CLAUDE.md`에 쓴다.
6. 모듈이나 디렉토리가 추가되면 같은 변경에서 `ARCHITECTURE.md`를 갱신한다.

ESLint나 정적 검사로 강제되어 CI를 깨뜨리는 제약: `Model.bulkWrite()`와 `Model.collection.*` 금지
(테넌트 격리를 우회한다), 원시 예외가 클라이언트에 도달 금지, 하드코딩 색상·원시 팔레트 유틸리티 금지,
액션 메뉴에 Radix `DropdownMenu` 금지, `client/src/locales/en/translation.json`의 영어 키만 수정,
한 디렉토리에 대소문자만 다른 경로 금지, `packages/chat`은 앱을 import 하지 않음.
전부 이유와 함께 `CLAUDE.md`에 정리되어 있다.

### upstream 동기화

아직 `upstream` remote가 등록되어 있지 않고, 여기에는 `main` 브랜치만 있다:

```bash
git remote add upstream https://github.com/LibreChat-AI/LibreChat.git
git fetch upstream
git merge upstream/main        # 이 포크가 건드린 파일의 충돌을 검토한다
npm run update:local           # 재설치·재빌드
```

`AGENTS.md`에 적힌 upstream의 `dev` / `canary` 브랜치 워크플로는 이 포크에 적용되지 않는다.

---

## 문서 안내

| 파일 | 내용 |
|---|---|
| [`CLAUDE.md`](../../CLAUDE.md) | 이 포크의 작업 규칙: 명령어, 절대 금지, 변경 절차, 커스터마이징 정책 |
| [`ARCHITECTURE.md`](../../ARCHITECTURE.md) | 구조, 핵심 모듈, 요청·데이터 흐름, 의존 관계 그래프 |
| [`AGENTS.md`](../../AGENTS.md) | upstream 기술 지침: 실패 계약, 테넌트 격리, 스타일, 테스트, 검증 |
| [`CONTEXT.md`](../../CONTEXT.md) | 에이전트 런타임 도메인 용어 사전 |
| [`docs/`](../) | 기능별 설계·API 문서 (`docs/kr/`에 한국어 번역본) |
| [`UPGRADING.md`](../../UPGRADING.md) | 업그레이드 노트 |
| [`librechat.example.yaml`](../../librechat.example.yaml) | `librechat.yaml`의 모든 옵션 |
| [`.env.example`](../../.env.example) | 모든 환경 변수 |

upstream 문서: [librechat.ai/docs](https://www.librechat.ai/docs) ·
[changelog](https://www.librechat.ai/changelog)

## 라이선스

upstream LibreChat과 동일하게 ISC. [`LICENSE`](../../LICENSE) 참고.
