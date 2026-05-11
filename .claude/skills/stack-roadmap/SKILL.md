---
name: stack-roadmap
description: Use when a feature requires a capability that the project does not yet have (auth, cache/queue, realtime, observability, email, etc.) or when the user asks for tech-stack recommendations. Loads doc/TECH_STACK_ROADMAP.md, recommends a tool from the curated list, updates ARD.md, and guides the code adoption.
---

# Stack Roadmap

`doc/TECH_STACK_ROADMAP.md` 를 컨텍스트에 적재하고, 신규 카테고리에 도구를 도입할 때 **추천 → 합의 → ARD 갱신 → 코드 작업** 의 표준 흐름을 따른다. 매 작업이 코드만 들어가서 스택 표류(stack drift)가 발생하지 않도록 강제한다.

## When to invoke

- 사용자가 새 기능을 요청했고, 그 기능이 ARD 매트릭스에서 ✗(미설정) 카테고리에 해당함 (예: "로그인 추가", "Slack 알림", "에러 트래킹").
- 사용자가 "어떤 라이브러리를 쓸까?", "이 영역에 뭐가 좋아?" 류의 의사결정을 요청.
- 기존 ⚠ 카테고리의 한계를 넘어서야 하는 경우 (예: ORM 가 필요한 복잡 쿼리).

## Workflow

1. **컨텍스트 로드**
   - `doc/TECH_STACK_ROADMAP.md` 를 읽는다.
   - `doc/ARD.md` §0 매트릭스로 현재 상태를 확인한다.
   - 두 문서가 충돌하면 ARD 가 source of truth — 충돌 사실을 사용자에게 보고하고 진행 여부 확인.

2. **카테고리 식별**
   - 사용자의 작업이 어느 카테고리(1~13, 또는 그 외)에 매핑되는지 결정.
   - 카테고리가 명확하지 않으면 사용자에게 1~2개 후보를 제시하고 확인.

3. **옵션 제시**
   - 로드맵의 해당 섹션에서 ⭐ (우선 추천) + 보조 옵션 2~3개를 정리해서 제시.
   - 각 옵션의 **채택 이유 / 트레이드오프** 를 한 줄씩 보고.
   - 프로젝트의 기존 스택과의 통합 우위(예: "Supabase Auth — 이미 supabase-js 가 있어서 추가 벤더 없음")를 명시.

4. **합의 받기**
   - 사용자에게 명시적으로 선택을 요청. 답을 받기 전에 코드를 작성하거나 의존성을 설치하지 않는다.
   - 사용자가 로드맵에 없는 도구를 선호하면, 채택 이유를 들은 뒤 로드맵 자체를 갱신할지 함께 결정.

5. **ARD 갱신 (코드보다 먼저)**
   - 선택이 확정되면 `doc/ARD.md` 에 다음을 수정:
     - §0 매트릭스의 해당 행 (✗ → ✓ 또는 ⚠ → ✓), 도구 / 비고 컬럼 갱신.
     - 해당 카테고리의 상세 섹션 추가 또는 갱신 (도구 / 버전 / 채택 이유 / 사용 위치 메모).
     - `## Update Log` 에 날짜와 변경 요약.
   - 변경된 ARD diff 를 사용자에게 짧게 보고.

6. **코드 작업 개시**
   - 의존성 설치 / 환경변수 / 초기 통합 파일을 작성한다.
   - 통합은 `src/features/<name>/` 또는 `src/lib/<integration>/` 등 프로젝트 컨벤션 위치에 둔다.
   - 작업이 길다면 사용자에게 마일스톤(설치 → 클라이언트 셋업 → 첫 호출 → UI 연결) 단위로 진행 보고.

7. **TECH_STACK_ROADMAP 갱신 (선택)**
   - 도입 후 알게 된 트레이드오프(가격 / 한계 / 운영 이슈) 가 있다면 로드맵의 해당 카테고리에 짧게 보강.

## Anti-patterns (do not do)

- ARD / ROADMAP 갱신 없이 `npm install` 부터 시작 — 추후 다른 작업자가 채택 이유를 알 수 없게 됨.
- 한 카테고리에 두 도구를 병용 (예: TanStack Query 와 SWR 동시).
- 로드맵의 ⭐ 1순위를 건너뛰고 비주류 도구를 선택할 때 이유를 ARD 에 적지 않음.
- 사용자 합의 없이 SaaS 가입이 필요한 도구를 임의로 선택 (Sentry / Stripe / Resend 등).

## Quick-reference categories

| # | Category | ARD §0 row | Roadmap section |
|---|---|---|---|
| 1 | ORM / Query Builder | 5 | §1 |
| 2 | Auth | 6 | §2 |
| 3 | Edge / Hosting | 10 | §3 |
| 4 | Cache / Queue | 11 | §4 |
| 5 | Realtime | 12 | §5 |
| 6 | Testing | 13 | §6 |
| 7 | Observability | 14 | §7 |
| 8 | Analytics / Product | 15 | §8 |
| 9 | Feature Flags | 16 | §9 |
| 10 | CI / CD | 17 | §10 |
| 11 | Email | 19 | §11 |
| 12 | Payment | 20 | §12 |
| 13 | File / CDN | 21 | §13 |

> ARD 의 다른 카테고리(Frontend / State / Validation / DB / AI / UI / Styling / 빌드 / 검색 / Git)는 이미 ✓ 상태이므로 이 스킬을 거치지 않고 직접 작업해도 된다.
