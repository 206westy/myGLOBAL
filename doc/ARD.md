# Architecture Reference Document (ARD)

myGLOBAL 프로젝트의 현재 기술 스택과 채택 이유를 정리한 문서.

> 단순 의존성 나열이 아니라 **왜 이 도구를 골랐는지**를 적는다. 새 기술을 도입하거나 기존 기술을 교체할 때 이 문서를 먼저 갱신한다.

---

## 0. Stack Matrix (23 Categories)

표준 23 카테고리에 대한 채택 현황. ✓ 사용 중 · ⚠ 부분/한정 · ✗ 미설정 / 미사용. 상세 설명은 ✓/⚠ 항목만 아래 섹션에 둔다.

| # | 카테고리 | 상태 | 도구 / 비고 |
|---|---|---|---|
| 1 | Frontend / 프레임워크 | ✓ | Next.js 15 (App Router, Turbopack), React 19, TypeScript |
| 2 | State / Data Fetching | ✓ | TanStack Query v5, Zustand, nuqs, axios |
| 3 | Validation | ✓ | Zod, React Hook Form (+ @hookform/resolvers) |
| 4 | Database | ✓ | Supabase Postgres (로컬 인스턴스, 마이그레이션 18+) |
| 5 | ORM / Query Builder | ⚠ | `@supabase/supabase-js` query builder 만. Prisma/Drizzle/Kysely 미도입 |
| 6 | Auth | ✗ | `supabase.auth` 호출 코드 0건 — 인증 미구현 |
| 7 | AI / LLM | ✓ | @anthropic-ai/sdk, openai (provider 추상화: `src/lib/llm/client.ts`) |
| 8 | UI 컴포넌트 | ✓ | shadcn/ui (Radix 14종), lucide-react, Tiptap, @dnd-kit, react-grid-layout |
| 9 | Styling | ✓ | Tailwind 4, framer-motion, tw-animate-css, CVA, `cn()` |
| 10 | Edge / Hosting | ✗ | `.vercel` / `vercel.json` 없음 — 배포 파이프라인 미설정 |
| 11 | Cache / Queue | ✗ | Redis / BullMQ 없음 (TanStack Query 의 클라이언트 캐시만 존재) |
| 12 | Realtime | ✗ | Supabase Realtime 호출 0건 |
| 13 | Testing | ⚠ | `project/tests/` 의 ad-hoc `.mjs` 2개. **runner(jest/vitest) 미설정** |
| 14 | Observability | ✗ | Sentry / Datadog / OpenTelemetry 없음 |
| 15 | Analytics / Product | ✗ | PostHog / Mixpanel / GA 없음 |
| 16 | Feature Flag | ✗ | LaunchDarkly / GrowthBook 없음 |
| 17 | CI / CD | ✗ | `.github/workflows/` 없음 (PR 템플릿만 존재) |
| 18 | 패키지 / 빌드 | ✓ | npm only, Turbopack, PostCSS, ESLint 9 |
| 19 | Email | ✗ | Resend / SendGrid / Nodemailer 없음 |
| 20 | Payment | ✗ | Stripe 등 없음 |
| 21 | File / CDN | ✗ | Supabase Storage 호출 0건. placeholder 는 `picsum.photos` |
| 22 | 검색 | ✓ | Postgres `pg_trgm` (lexical) + `pgvector` (embedding) — CCB 하이브리드 검색 |
| 23 | Git 워크플로 | ✓ | GitFlow (`main` / `develop` / `feature/*`) + PR 템플릿 |

### 요약

- **사용 중 (10)**: Frontend, State, Validation, DB, AI/LLM, UI, Styling, 빌드, 검색, Git 워크플로
- **부분 (2)**: ORM(supabase-js 만), Testing(runner 미설정)
- **미설정 (11)**: Auth, Hosting, Cache/Queue, Realtime, Observability, Analytics, Feature Flag, CI/CD, Email, Payment, File/CDN

> **운영 시 우선 도입 후보** (현재 갭 기준): Auth → CI/CD → Hosting → Observability. 사용자 도메인이 사내 분석 도구라 Email/Payment/Feature Flag 는 후순위.

---

## 1. Framework & Runtime

| 기술 | 버전 | 용도 | 채택 이유 |
|---|---|---|---|
| **Next.js** | 15.1 (App Router, Turbopack) | 웹 프레임워크 | App Router 의 RSC/스트리밍·내장 라우팅·API Routes 한 번에. Turbopack으로 dev HMR 속도 확보. |
| **React** | 19 | UI 라이브러리 | Next 15 권장 버전. 새 hook(`use`, transitions)·서버 컴포넌트 호환. |
| **TypeScript** | 5.x | 정적 타입 | 도메인(설비/수주/CIP) 타입을 강하게 묶어서 리팩터 안전성 확보. `strictNullChecks`/`noImplicitAny`는 의도적으로 off — 빠른 프로토타이핑 우선. |

> **참고**: `src/app/layout.tsx` → `providers.tsx` 에서 모든 Provider 가 합성됨. 새 Provider는 여기서 합성한다 (layout.tsx 직접 수정 금지).

---

## 2. Styling / UI

| 기술 | 용도 | 채택 이유 |
|---|---|---|
| **Tailwind CSS 4** | 유틸리티 기반 스타일 | 디자인 토큰을 유틸 클래스로 직접 표현 → 컴포넌트 결합도 ↓. v4는 PostCSS 플러그인 기반으로 구성 단순화. |
| **shadcn/ui (Radix Primitives)** | 접근성 보장된 UI 프리미티브 | 코드를 복사해 들여오므로 디자인 토큰을 자유롭게 커스터마이즈 가능. **수기 편집 금지** — `npx shadcn@latest add <component>` 로만 추가. |
| **lucide-react** | 아이콘 | 트리쉐이킹 친화적 SVG 아이콘 셋. shadcn 표준. |
| **framer-motion** | 애니메이션 | 카드 전개·페이지 전환 등 인터랙티브 모션. |
| **tw-animate-css** | Tailwind 애니메이션 유틸 | `animate-*` 클래스로 framer 없이 가벼운 모션 처리. |
| **`cn()` (clsx + tailwind-merge)** | 조건부 className 합성 | `src/lib/utils.ts`. 충돌 클래스 자동 병합. |
| **class-variance-authority** | 컴포넌트 variant 관리 | shadcn 컴포넌트의 `variant`/`size` 표준 패턴. |
| **@floating-ui/dom** | 포지셔닝 엔진 | 툴팁·드롭다운 위치 계산 (Radix 내부에서도 활용). |

---

## 3. State Management & Data Fetching

| 기술 | 용도 | 채택 이유 |
|---|---|---|
| **TanStack Query v5** | 서버 상태 캐시·refetch | `providers.tsx` 에서 SSR 패턴으로 클라이언트 격리. 기본 `staleTime: 60_000`. fetch 함수는 feature 별 `api.ts` 에 위치. |
| **Zustand** | 클라이언트 전역 상태 | Redux 대비 보일러플레이트 적음. 대시보드 사이드바·전략 워크플로우 등 cross-component 상태에 사용 (예: `use-dashboard-store`, `use-workflow-store`). |
| **nuqs** | URL 쿼리 파라미터 상태 | 필터·탭 상태를 URL에 동기화해서 새로고침/공유 가능. Next App Router 호환. |
| **axios** | HTTP 클라이언트 | 인터셉터·취소 토큰 등 fetch 보다 풍부. `src/remote/` 에서 단일 인스턴스 관리. |
| **react-use** | 잡다한 hook 모음 | `useDebounce`, `useLocalStorage` 같은 표준 hook 재구현 회피. |

---

## 4. Forms & Validation

| 기술 | 용도 | 채택 이유 |
|---|---|---|
| **React Hook Form** | 폼 상태/검증 | 비제어 컴포넌트 기반으로 리렌더 최소화. shadcn `Form` 과 통합. |
| **Zod** | 스키마 검증 | 런타임 검증 + TS 타입 추론 동시. API 응답·폼 입력·LLM 출력 파싱 모두에 사용. |
| **@hookform/resolvers** | RHF ↔ Zod 어댑터 | 표준 통합 경로. |

---

## 5. Database & Backend

| 기술 | 용도 | 채택 이유 |
|---|---|---|
| **Supabase (Team 원격)** | Postgres + Auth + Storage | **팀 공유 원격 인스턴스**(셀프호스팅 `192.168.21.132`, MCP 금지). 조회는 `psql` (192.168.21.132:55322 / postgres/postgres). 스키마 분리: `raw`(D0)/`lookup`(lu_*, 읽기전용)/`public`(D2·MV). 마이그레이션은 `supabase/migrations/`, 동료가 Studio에서 적용. |
| **@supabase/supabase-js** | Supabase JS 클라이언트 | RLS·realtime·auth 통합. |

> **마이그레이션 정책**: 모든 스키마 변경은 마이그레이션 파일로만 한다. MV(materialized view)·RPC도 마이그레이션으로 관리.

---

## 6. AI / LLM

| 기술 | 용도 | 채택 이유 |
|---|---|---|
| **@anthropic-ai/sdk** | Claude API | CIP 추천·요약 등 도메인 LLM 작업. |
| **openai** | OpenAI API | 일부 추천 파이프라인(gpt-5.4-mini)에서 사용. mock fallback 포함. |

> LLM 호출은 `src/lib/llm/client.ts` 로 추상화 — provider 교체 가능.

---

## 7. Visualization

| 기술 | 용도 | 채택 이유 |
|---|---|---|
| **echarts + echarts-for-react** | 고급 차트 (대시보드 비교 차트) | 이중축 line + bar 결합, dataZoom 슬라이더, 대량 데이터 처리에 강함. Workload Dashboard 의 핵심. |
| **recharts** | 단순 차트 (전략 페이지) | 선언형 API. 가벼운 KPI 카드용. |
| **jstat / simple-statistics** | 통계 함수 | 변동계수·분산·정규화 등 스크리닝 연산. |

> echarts 는 기본 차트 표준, recharts 는 작은 KPI 차트 표준. 둘이 공존하는 이유: 마이그레이션 비용 회피 + 각자의 sweet spot.

---

## 8. Rich Text Editor

| 기술 | 용도 | 채택 이유 |
|---|---|---|
| **@tiptap/* (react, starter-kit, image, table, placeholder)** | WYSIWYG 에디터 | ProseMirror 기반. CIP 의 분석/계획 노트·솔루션 인테이크 폼 등에서 표·이미지 포함 본문 입력. |

---

## 9. Drag & Drop

| 기술 | 용도 | 채택 이유 |
|---|---|---|
| **@dnd-kit/core + @dnd-kit/sortable** | DnD 상호작용 | Workload Dashboard 의 인덱스 팔레트 → 차트 카드 드래그. accessible, mobile 친화적. react-dnd 대비 React 19 호환성·번들 크기 우위. |
| **react-grid-layout** | 드래그 리사이즈 + 그리드 재배치 | Workload Dashboard 의 차트 카드 크기/위치 사용자 커스터마이징 (resize handle + reorder + responsive breakpoint). 카드별 `{x,y,w,h}` zustand 저장. dnd-kit 과 영역 분리: dnd-kit 은 인덱스 팔레트 → 차트 본문 드래그, react-grid-layout 은 카드 헤더 드래그·코너 리사이즈. |

---

## 10. Utilities

| 기술 | 용도 | 채택 이유 |
|---|---|---|
| **es-toolkit** | 유틸 함수 | lodash 대체. 트리쉐이킹·TS 타입 우수. |
| **ts-pattern** | exhaustive 패턴 매칭 | discriminated union 분기를 안전하게 (switch 문 한계 보완). |
| **date-fns 4** | 날짜 처리 | 함수형 + 트리쉐이킹. moment 대비 가벼움. |
| **papaparse** | CSV 파싱 | SAP T-code CSV 임포트 (`/admin/import`). 스트리밍 지원. |
| **next-themes** | 다크/라이트 테마 | `attribute="class"` + system theme 자동 감지. |
| **server-only** | 서버 전용 모듈 마킹 | 서버 비밀(API 키 등) 코드가 클라이언트로 새는 것 방지. |

---

## 11. Dev Tooling

| 기술 | 용도 | 채택 이유 |
|---|---|---|
| **ESLint 9 (eslint-config-next)** | 린트 | Next 권장 룰셋. `next.config.ts` 에서 빌드 시 린트 무시 (`ignoreDuringBuilds: true`) — CI 가 아닌 별도 `npm run lint` 단계로 분리. |
| **PostCSS + @tailwindcss/postcss** | CSS 빌드 파이프라인 | Tailwind 4 표준. |
| **@tailwindcss/typography** | `prose` 클래스 | Markdown/Tiptap 본문 렌더링용. |
| **Turbopack** | dev 번들러 | webpack 대비 dev 시작·HMR 속도 향상 (Next 15 안정화). |

---

## 12. Project Convention

코드 컨벤션·디렉토리 구조는 `CLAUDE.md` 와 `.ruler/AGENTS.md` 가 source of truth. 요약:

- **모든 컴포넌트는 client component** (`'use client'` 명시) — 의도적 결정.
- **Feature-based layout**: 새 기능은 `src/features/<name>/` 에 격리 (components / hooks / lib / constants / api.ts).
- **`page.tsx` params 는 Promise** (Next 15 async-params).
- **Path alias**: `@/*` → `./src/*`.
- **Package manager**: npm only (yarn/pnpm/bun lockfile 도입 금지).
- **Git Flow**: `main` ← `develop` ← `feature/*` (feature 브랜치만 직접 작업).

---

## Update Log

- **2026-05-11**: 초안 작성. 현 시점 `package.json` + `CLAUDE.md` + `supabase/migrations/` 기준.
- **2026-05-11**: §0 Stack Matrix (23 카테고리) 추가 — 사용 중 / 부분 / 미설정 명시.
- **2026-05-12**: §9 Drag & Drop 에 react-grid-layout 추가 — Workload Dashboard 차트 카드 드래그 리사이즈/재배치용.
