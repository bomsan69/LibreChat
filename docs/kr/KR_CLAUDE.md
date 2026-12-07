# CLAUDE.md (한국어 번역)

> 루트 `CLAUDE.md`의 한국어 번역본이다. **정본은 루트 `/CLAUDE.md`** 이며,
> 원본이 변경되면 이 번역본도 같은 변경에서 갱신한다.

이 프로젝트를 작업하기 전에 반드시 아래 파일을 먼저 읽어라:

- `ARCHITECTURE.md` — 전체 프로젝트 구조, 모듈 역할, 데이터 흐름 설명

코드 수정 시 ARCHITECTURE.md의 구조와 컨벤션을 따르고,
새로운 모듈이나 디렉토리가 추가되면 ARCHITECTURE.md도 함께 업데이트해라.

---

## 문서 작성 규칙

모든 마크다운 파일은 영문으로 작성한다.

`docs/kr/` 폴더에 `README.md`, `ARCHITECTURE.md`, `CLAUDE.md`를 한글로 번역해 `KR_` 접두사를 붙여 저장한다
(`docs/kr/KR_README.md`, `docs/kr/KR_ARCHITECTURE.md`, `docs/kr/KR_CLAUDE.md`).
원본 파일이 변경되면 **같은 변경에서** 번역본도 함께 갱신한다. 원본이 정본이고, 번역본은 원본을 따른다.

## 이 저장소의 정체

- **LibreChat v0.8.9 포크**. origin은 `git@github.com:bomsan69/LibreChat.git`, 원본은 `LibreChat-AI/LibreChat`.
- 목적은 **사내 커스터마이징**이다. upstream을 계속 따라가야 하므로 **변경 범위를 최소화**하는 것이 최우선 제약이다.
- 현재 포크 고유 애플리케이션 코드는 없다(`api/`·`client/`·`packages/`에 `boranet` 문자열 없음). upstream remote는 등록되어 있지 않다.
- 상세한 코딩 규칙 전문은 `AGENTS.md`에 있다. 이 파일은 그 중 **매 작업에서 반드시 지켜야 하는 것**만 추린 것이다.

## 관련 프로젝트: Admin Panel

별도 프로젝트인 **LibreChat Admin Panel**(업스트림 `https://github.com/LibreChat-AI/admin-panel`;
공식 Docker 이미지는 `registry.librechat.ai/librechat-ai/librechat-admin-panel`)이 이 앱과 함께
떠서 `librechat.yaml`에 해당하는 설정과 role/group 권한을 자체 웹 UI로 관리한다. **이 소스코드는
이 저장소에 없다.** 이 포크 작업용 로컬 클론 위치는
`/Users/jeahyungchung/Project/claude_code/boranet-admin-panel`이고, 그 클론의 `origin`은 포크
`https://github.com/bomsan69/admin-panel`이다. 운영 배포는 공식 이미지가 아니라 이 포크 소스로
빌드한다 — README의 "이 포크의 배포 방식" 절 참고.

**이 로컬 클론에 대한 접근 권한은 읽기 전용이다 — 소스를 절대 수정하지 않는다.** 그곳의 버그가
지금 당장 뭔가를 막고 있어도(예: 이 저장소의 변경을 끝까지 검증하려고 그 dev 서버를 띄웠는데
버그 때문에 안 뜨는 경우) 마찬가지다. 이 앱의 API를 어떻게 소비하는지 이해하거나, 수정 방법을
정확히 설명할 수 있을 만큼 버그를 진단하려고 **읽는 것**은 괜찮고 권장된다. 하지만 그 아래 어떤
파일이든 **쓰는 것**은, 수정이 얼마나 작든 상황이 얼마나 급하든 안 된다.

이곳(boranet_LibreChat)에서 생긴 요구사항을 해결하는 데 Admin Panel 자체의 소스 수정이 필요하면
— 새 페이지, 새 폼, 버그 수정처럼 그 별도 코드베이스에만 존재하는 것 — 여기서 직접 고치지 말고
대신 요구사항 인수 문서를 작성한다. `/Users/jeahyungchung/Project/claude_code/boranet-admin-panel/docs/frontend_requests/`
아래에 `YYYY-MM-DD-<짧은설명>.md` 이름으로 새로 만든다. 요구사항(또는 버그와 재현 방법),
진단하면서 알아낸 수정 방법(정확한 파일, 정확한 변경 내용), 이 앱 쪽에서 호출해야 할 API 계약,
이 앱이 아직 구현하지 못해 먼저 끝내야 할 선행 작업(예: 아직 없는 API 라우트)을 적는다. 그
프로젝트를 담당하는 쪽이 이 문서를 가져가 그 저장소에 직접 적용한다.

## 명령어

| 목적 | 명령 |
| --- | --- |
| 패키지 전체 빌드 | `npm run build` (turbo) 또는 `npm run build:packages` |
| 백엔드 개발 서버 | `npm run backend:dev` |
| 프론트엔드 개발 서버 | `npm run frontend:dev` (사전에 `npm run build:packages` 필요) |
| 프론트엔드 프로덕션 빌드 | `npm run frontend` |
| 테스트 (워크스페이스별) | `npm run test:api` / `test:client` / `test:packages:api` / `test:packages:data-provider` / `test:packages:data-schemas` / `test:packages:chat` |
| 타입체크 (수정한 워크스페이스에서) | `npm run typecheck -w packages/api` (각 워크스페이스에 `typecheck` 스크립트 존재) |
| 린트 | `npm run lint` / `npm run lint:fix` |
| import 정렬 | `npm run sort-imports -- <수정한 경로>` |
| 정적 검사 | `npm run static-checks` / `npm run static-checks:full` |
| E2E | `npm run e2e:mock` (모킹) / `npm run e2e` (실제) |
| 성능 게이트 | `npm run lighthouse` |
| 의존성 재설치 | `npm run update:local` |

Node 24.22.3 (`.nvmrc`), Bun 1.4.4 (`.bun-version`).

## 절대 금지 (ESLint·정적 검사로 강제되는 것 포함)

1. **`api/`(CJS)에 로직을 추가하지 않는다.** 분기·헬퍼·검증·서비스 호출은 전부 `packages/api`(TS)로. `api/`는 require, 라우트 등록, TS 모듈 호출만 담는다. 기준 형태는 `api/server/services/MCPRequestContext.js`.
2. **`Model.bulkWrite()` / `Model.collection.*` 금지.** Mongoose 미들웨어를 우회해 테넌트 격리가 깨진다. `tenantSafeBulkWrite()`를 쓴다.
3. **원시 예외를 클라이언트로 내보내지 않는다.** 스택·쿼리문·자격증명·요청 본문·헤더·공급자 페이로드 금지. `getSafeErrorMetadata`(`packages/api/src/utils/errors.ts`) 사용.
4. **예외를 잡아 truthy 레코드·`null`·`{ message }`로 바꾸지 않는다.** 장애가 HTTP 200으로 나간다. `null`은 "문서 없음" 같은 문서화된 부재에만.
5. **하드코딩 색상·원시 Tailwind 팔레트 유틸리티·임의 테마 CSS 금지.** `@librechat/client` 프리미티브와 시맨틱 테마 역할을 조합한다.
6. **Radix `DropdownMenu` 계열을 액션/정렬 메뉴에 쓰지 않는다.** `DropdownPopup` + `Ariakit.MenuButton` 패턴(`HeaderMenu.tsx`, `useExportShare.tsx`).
7. **`client/src/locales/en/translation.json`의 영어 키만 수정한다.** 나머지 47개 로케일은 건드리지 않는다. 노출 문구는 전부 `useLocalize()`.
8. **같은 디렉토리에 대소문자/확장자만 다른 파일을 만들지 않는다** (`Files.tsx` + `files.ts`, `Row.tsx` + `row/`). macOS에서만 깨지고 Linux CI는 통과한다. `casing` 검사가 거부한다.
9. **`packages/chat`은 앱(`client/src`)을 import 하지 않고, `packages/chat/src/core`에는 JSX를 쓰지 않는다.**
10. **Mongoose 타입(`FilterQuery`, `Types.ObjectId`, `Document`)을 `packages/api`·`data-provider`·`client`의 공개 시그니처에 노출하지 않는다.** DB 계약은 `packages/data-schemas` 소유.
11. **빌드 성공을 타입체크로 착각하지 않는다.** `packages/api`·`client`·`chat`·`data-schemas`는 `tsdown`으로 타입 검사 없이 emit 한다.
12. **새 상태는 항상 Jotai.** 파일이 이미 Recoil을 import 하고 있어도 그렇다. 영속 atom은 `client/src/store/jotai-utils.ts` 헬퍼 사용.

## 브랜치

**코드 수정은 `main`에서 직접 하지 않고 새 브랜치에서 한다.** 브랜치 이름은 날짜를 접두사로 붙여
`YYYY-MM-DD-<짧은설명>` 형식으로 만든다:

```bash
git switch -c "$(date +%F)-<짧은설명>"   # 예: 2026-12-06-erp-mcp-timeout
```

**`main`이 체크아웃된 상태에서 코드 수정 요청을 받으면, 아무것도 고치기 전에 사용자에게 확인을
받는다.** 현재 브랜치가 `main`이라는 이유로 바로 작업을 시작하지 말고, 날짜 브랜치를 만들지 먼저
물어본다. 사용자가 명시적으로 허용한 경우에만 `main`에서 진행한다.

## 작업 흐름

코드를 수정할 때마다:

1. 현재 브랜치를 확인한다. `main`이면 사용자에게 확인받고 `YYYY-MM-DD-*` 브랜치를 만든다
2. `ARCHITECTURE.md`로 해당 기능이 어느 레이어에 속하는지 확인 → 올바른 워크스페이스에 작성
3. 수정한 파일에 `npm run sort-imports -- <경로>`
4. 수정한 워크스페이스에서 `npm run typecheck -w <워크스페이스>`
5. 해당 워크스페이스의 집중 테스트 (모노레포 전체를 돌리지 않는다)
6. `npm run lint` + `npm run static-checks`
7. 새 모듈/디렉토리가 생겼으면 `ARCHITECTURE.md` 갱신. 번역 대상 파일이 바뀌었으면 `docs/kr/KR_*.md`도 함께 갱신

시작·인증·설정·파일·메시지 로딩 경로를 건드렸으면 `npm run lighthouse`도 돌린다 (CI 레인이 Mongo 쿼리마다 250ms를 더해 LCP를 검사한다).

커밋·푸시는 사용자가 요청할 때만 한다. pre-commit/pre-push 훅이 같은 검사를 다시 돌리므로 우회하지 말고 먼저 커밋한다.

## 사내 커스터마이징 지침

upstream을 계속 머지해야 하므로, **"upstream 파일을 얼마나 적게 건드렸는가"가 변경의 품질 기준**이다.

1. **설정으로 해결할 수 있으면 코드를 고치지 않는다.** 새 제한·타임아웃·토글·기능은 `packages/data-provider/src/config.ts`의 `configSchema`에 필드를 추가해 `librechat.yaml`에서 설정하게 만들고, 기본값은 기존 동작을 그대로 재현한다. 하드코딩 상수와 env 전용 스위치는 이유가 필요하다.
2. **사내 기능은 신규 파일로 추가한다.** 기존 upstream 파일은 호출 지점 한 줄만 바꾸는 것을 목표로 한다. 기존 파일 대량 수정은 다음 upstream 머지에서 전부 충돌한다.
3. **새 백엔드 기능은 `packages/api/src/<도메인>/`에 새 디렉토리로**, 새 프론트 기능은 `client/src/components/<기능>/`에. 공유 타입·엔드포인트 정의는 `packages/data-provider`.
4. **모듈은 의존성을 주입받는다.** 설정·DB 메서드·클라이언트를 호출자로부터 받는다(`createModels(mongoose)` 형태). 앱 싱글톤을 직접 import 하지 않는다. `packages/api/src/mcp`의 정적 싱글톤은 따라 쓸 패턴이 아니다.
5. **`AGENTS.md`의 upstream 기술 규칙은 수정하지 않는다.** 사내 규칙은 이 `CLAUDE.md`에 쓴다.
6. upstream을 따라갈 계획이면 `git remote add upstream https://github.com/LibreChat-AI/LibreChat.git`를 먼저 등록한다. 현재 등록되어 있지 않다.

## 세부 규칙은 AGENTS.md

다음 주제는 `AGENTS.md`에 전문이 있다. 해당 영역을 건드리기 전에 그 절을 읽어라.

| 주제 | AGENTS.md 절 |
| --- | --- |
| 모듈 경계·설정 가능성·의존성 주입 | Module boundaries and configuration |
| 서비스 실패 계약·에러 노출 | Service failures and user-facing errors |
| 자격증명 엔드포인트의 RUM 마스킹 | RUM privacy |
| 테마·스타일 | Frontend theming and styling |
| auth 사용자 문서 캐시 무효화 | Backend auth cache |
| Recoil → Jotai 전환 단위 | Client state ownership |
| 네이밍·import 3구역·성능 | Code style and performance |
| React Query·접근성·메뉴 패턴 | Frontend rules |
| 테스트 전략 | Testing |
| 검증 절차 | Verification |
