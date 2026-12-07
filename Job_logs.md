# Job Logs

## 2026-12-07

### Ubuntu 서버 배포 + ERP MCP musl 버그 수정
- `/home/ai/docker/boranet_LibreChat`, `/home/ai/docker/boranet-admin-panel`로 소스 빌드 배포 (deploy-compose.yml + override, nginx 생략, Cloudflare Tunnel이 TLS 처리)
- 배포 중 ERP MCP 서버가 안 뜨는 문제 발견·해결: uv가 받는 "musl" CPython 빌드가 `EXTENSION_SUFFIXES`에 `linux-gnu`를 잘못 보고해서 musllinux wheel(`pydantic-core`)의 `.so`를 못 찾고 동명의 스텁 전용 네임스페이스 패키지로 폴백하는 버그를 재현·확인
- `Dockerfile.multi` 수정 — `api-build` 스테이지에 Alpine 네이티브 `python3` 설치 + `ENV UV_PYTHON=/usr/bin/python3`로 모든 MCP 서버의 `uv run`이 올바른 인터프리터를 쓰도록 고정
- 서버에서 즉시 확인: ERP MCP 46개 도구 정상 로드

### 배포 관련 문서 정리
- `.gitignore` — `deploy-compose.override.yaml`/`.yml` 추가 (머신별 배포 설정이 커밋되지 않도록)
- `deploy-compose.override.yml.example` 신규 — Cloudflare Tunnel 기반 배포에서 소스로 빌드한 `api`/`admin-panel` 이미지를 쓰는 override 템플릿
- `README.md` / `docs/kr/KR_README.md` — "이 포크의 배포 방식: Cloudflare Tunnel, nginx 미사용" 절 추가 (실제 적용한 단계 기술)
- `CLAUDE.md` / `docs/kr/KR_CLAUDE.md` — Admin Panel 관련 서술 보정: 운영 배포는 공식 이미지가 아니라 `bomsan69/admin-panel` 포크 소스로 빌드한다는 내용 추가

## 2026-12-06

### 프로젝트 문서 체계 구축
- `ARCHITECTURE.md` 신규 생성 — 코드베이스 분석 기반 구조 문서. 프로젝트 개요, 기술 스택, 디렉토리 구조, 핵심 모듈(백엔드/프론트엔드), 채팅 턴 데이터 흐름, 워크스페이스 의존 그래프, 컨벤션 요약
- `CLAUDE.md` 신규 생성 — 이 포크의 작업 규칙. ARCHITECTURE.md 선행 읽기 지시, 문서 작성 규칙, 명령어, 절대 금지 12개, 브랜치 규칙, 작업 흐름, 사내 커스터마이징 정책, AGENTS.md 절 매핑
- `README.md` 전면 재작성 — upstream 마케팅 README를 실무 문서로 교체. Project Info, 개요, 현재 배포의 커스터마이징(librechat.yaml / docker-compose.override.yml), 개발 환경 실행, Docker 실행, 배포(compose/Helm), 설정 2계층, 운영 CLI, 커스터마이징 정책, upstream 동기화
- `AGENTS.md` 수정 — 헤더에 CLAUDE.md·ARCHITECTURE.md 선행 읽기와 우선순위 명시, 마크다운 영문 작성 및 번역본 동기화 규칙 추가. Branching 절을 이 포크 기준(`main` 단일 브랜치, upstream remote 미등록)으로 교체하고 `YYYY-MM-DD-` 브랜치 명명 규칙 추가. upstream 기술 규칙 본문은 유지
- `.gitignore` 수정 — `!CLAUDE.md` 추가. upstream이 `CLAUDE.md`를 무시해 팀 공유가 불가능했던 문제 해결

### 한국어 번역본 추가
- `docs/kr/KR_ARCHITECTURE.md` 신규 — `ARCHITECTURE.md` 한국어 번역
- `docs/kr/KR_CLAUDE.md` 신규 — `CLAUDE.md` 한국어 번역
- `docs/kr/KR_README.md` 신규 — `README.md` 한국어 번역
- 각 파일 상단에 정본(루트 파일) 위치와 동기화 의무 명시

### 브랜치 작업 규칙 도입
- `CLAUDE.md` — `## Branching` 절 추가. 코드 수정은 `YYYY-MM-DD-<설명>` 브랜치에서 수행, `main` 체크아웃 상태에서 코드 수정 요청 시 사전 확인 필수. 작업 흐름 1단계를 브랜치 확인으로 변경

### 빌드 에러 수정
- `packages/api/src/agents/events/subject.ts` — `RECORD` 상수에 명시적 타입 어노테이션 추가. `isolatedDeclarations` 요건으로 `npm run build:packages` 클린 설치 시 빌드 실패하던 문제 해결

### Admin이 사용자 생성하는 API 추가
- `packages/api/src/admin/users.ts` — `createUser` 핸들러 추가. 기존 `registerUser`(CLI와 동일 로직) 재사용, 생성 후 `emailVerified: true`로 인증메일 생략
- `api/server/routes/admin/users.js` — `POST /` 라우트 연결, `MANAGE_USERS` capability로 보호
- `packages/api/src/admin/users.spec.ts` — createUser 테스트 10건 추가

### 모델 고정 설정 방법 문서화 (설정만으로 가능)
- `README.md` / `docs/kr/KR_README.md` — "Locking the deployment to a single model" 절 추가. `models.fetch` 제거 + `models.default`, `.env`의 `ENDPOINTS=agents`, `interface.modelSelect: false` 설정법 기술

### 관련 프로젝트(Admin Panel) 문서 핸드오프 체계 도입
- `CLAUDE.md` / `docs/kr/KR_CLAUDE.md` — Admin Panel(`LibreChat-AI/admin-panel`, 별도 저장소) 로컬 클론 위치와 `docs/frontend_requests/YYYY-MM-DD-*.md` 요구사항 핸드오프 컨벤션 명시

### 로그인 후 비밀번호 직접 변경 기능 추가
- `packages/api/src/auth/passwordChange.ts` 신규 — 현재 비밀번호 검증 후 새 비밀번호 해싱·저장하는 서비스
- `packages/api/src/auth/rateLimits.ts` — `createPasswordChangeLimiter` 추가 (`PASSWORD_CHANGE_USER_MAX/WINDOW` env로 설정 가능)
- `api/server/middleware/limiters/passwordChangeLimiter.js` 신규, `api/server/middleware/limiters/index.js` 등록
- `api/server/controllers/UserController.js` / `api/server/routes/user.js` — `POST /api/user/password/change` 연결
- `packages/data-provider/src/types.ts` / `api-endpoints.ts` / `data-service.ts` — 타입·엔드포인트·서비스 함수 추가
- `client/src/components/Nav/SettingsTabs/Account/ChangePassword.tsx` 신규 — 계정 설정 Security 섹션에 추가 (로컬 계정만 노출)
- `client/src/data-provider/Auth/mutations.ts` — `useChangePasswordMutation` 추가
- `client/src/components/Nav/Settings/registry.tsx` — `changePassword` 항목 등록
- `client/src/locales/en/translation.json` — 관련 번역 키 18개 추가
- `packages/api/src/auth/passwordChange.spec.ts`, `client/.../__tests__/ChangePassword.spec.tsx` 신규 테스트 추가

### Admin Panel 읽기 전용 규칙 명시
- `CLAUDE.md` / `docs/kr/KR_CLAUDE.md` — `boranet-admin-panel` 로컬 클론은 읽기 전용이며 절대 수정하지 않는다는 규칙 추가. 검증이 막혀도 예외 없음. 필요한 수정은 `docs/frontend_requests/`에 요구사항(버그 재현 방법 + 알아낸 수정 방법 포함)으로만 작성하도록 명문화. Playwright 검증 중 그쪽 코드(`Transport.tsx`/`Editor.tsx`)를 직접 고쳤다가 되돌리고 요구사항 문서로 남긴 사건이 계기

### 모델 하나로 고정하기 — 실제 적용 및 문서 갱신
- `librechat.yaml`(gitignored) — Qwen3.6 엔드포인트 `models.fetch: true` 제거, `modelSpecs.list`에 `default: true`로 qwen3.8-27b-awq를 하드 디폴트로 지정
- `.env`(gitignored) — `ENDPOINTS=agents` 적용 (내장 OpenAI/Anthropic/Google/Assistants 숨김, ERP MCP용 agents는 유지)
- `interface.modelSelect: false` + `showInMenu: false` 조합은 새 채팅이 통째로 깨지는 걸 직접 재현해서 확인 (클라이언트가 숨김 필터링된 같은 spec 목록을 기본값 해석에도 사용하기 때문) — 채택 안 함
- `README.md` / `docs/kr/KR_README.md` — 실제 적용된 방법과 위 한계를 정확하게 재기술
