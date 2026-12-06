# Job Logs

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
