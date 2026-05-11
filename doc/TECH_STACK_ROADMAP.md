# Tech Stack Roadmap

프로젝트가 향후 확장할 가능성이 있는 각 기능 카테고리에 대해 **현대적이고 운영 가능한(production-grade) 후보들**을 정리한 로드맵 카탈로그. 현 시점 실제 사용 인벤토리는 `ARD.md` 에 있다.

> **사용 방법**
> 1. 필요한 기능 카테고리(예: Auth, Cache/Queue)를 식별한다.
> 2. `ARD.md` §0 (Stack Matrix) 에서 현재 상태를 확인한다.
> 3. 카테고리가 ✗ (미사용) 또는 ⚠ (부분) 이면, 아래 **추천** 항목 중 하나를 선택한다.
> 4. **코드 작업보다 먼저** `ARD.md` 를 갱신한다 (매트릭스 행 + 상세 섹션 + Update Log).
> 5. `/stack-roadmap` 스킬이 1~4 단계를 자동화한다.

---

## 선택 원칙 (Selection Principles)

도구를 고를 때 다음 우선순위를 따른다:

1. **이미 통합된 도구 먼저** — 예: Supabase 가 Auth/Storage/Realtime 을 모두 제공하므로, 다른 벤더를 추가하기 전에 Supabase 기능부터 검토.
2. **TypeScript 네이티브** — 일급 타입 + 트리쉐이킹 지원.
3. **Edge 런타임 호환** — Next.js Route Handlers / Middleware 에서 호출 가능해야 함.
4. **OSS / self-hostable 대체재 존재** — 벤더 종속 회피 가능성 확보.
5. **활발한 유지보수** — 마지막 릴리스가 6개월 이내.

피해야 할 것:

- 같은 카테고리에 두 도구를 병용 (한 관심사에 한 source-of-truth).
- 무거운 엔터프라이즈 플랫폼(Splunk, Datadog 풀스위트) — 가벼운 옵션으로 충분할 때.

---

## 1. ORM / Query Builder

| 상태 | 현재 |
|---|---|
| ⚠ 부분 | `@supabase/supabase-js` query builder 만 사용. 스키마 타입형 ORM 없음. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **Drizzle ORM** ⭐ | TypeScript 네이티브, schema-as-code, edge 호환, 런타임 오버헤드 0. Postgres-only 인 우리 환경에 가장 적합. Supabase 와도 잘 맞음. |
| **Kysely** | 순수 SQL 빌더 + 완전한 TS 추론. raw SQL 감각을 선호하면 Drizzle 보다 가벼움. |
| Prisma | DX 는 성숙하지만 런타임이 무겁고 edge cold-start 비용 큼. 마이그레이션 도구가 결정적으로 필요한 경우가 아니면 보류. |

**도입 시점**: `supabase-js` 로 표현하기 어려운 쿼리(3개 이상 테이블 join, 동적 필터, TS 측 window 함수 등)가 누적될 때.

---

## 2. Authentication (인증)

| 상태 | 현재 |
|---|---|
| ✗ 미설정 | 코드베이스에 `supabase.auth` 호출 없음. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **Supabase Auth** ⭐ | `@supabase/supabase-js` 통해 이미 스택에 존재. 무료, RLS 와 통합, OAuth + 매직링크 + 패스워드 모두 지원. 신규 벤더 0. |
| **Clerk** | 잘 다듬어진 prebuilt UI, organizations, MFA 기본 제공. 빠른 출시 + SaaS 비용 감수 가능 시. |
| Auth.js (NextAuth v5) | self-hosted, 다양한 provider. 셋업이 무거우므로 Supabase Auth 가 부족할 때만. |

**통합 메모**: Supabase Auth + RLS 조합은 Postgres 레벨에서 row-level 보안을 직접 구현 — 이미 Supabase 를 쓰는 우리에겐 큰 이점.

---

## 3. Edge / Hosting (호스팅)

| 상태 | 현재 |
|---|---|
| ✗ 미설정 | `.vercel/`, `vercel.json`, workflow 파일 없음. 로컬 dev 만. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **Vercel** ⭐ | Next.js 의 first-party. 무설정 빌드, edge functions, PR 별 preview URL, KV/Postgres 애드온. |
| **Cloudflare Pages + Workers** | 스케일에서 더 저렴, edge-everywhere. `@cloudflare/next-on-pages` 어댑터 필요. |
| Self-hosted (Docker + Fly.io / Railway) | 완전한 통제. 데이터 거주(residency) / 비용 요구 시에만. |

**도입 시점**: 외부 사용자 테스트 직전. PR 별 preview deploy 부터 세팅.

---

## 4. Cache / Queue

| 상태 | 현재 |
|---|---|
| ✗ 미설정 | TanStack Query 의 클라이언트 캐시만 존재. 서버 캐시·잡 큐 없음. |

### 추천

#### Cache (KV)
| 도구 | 채택 이유 |
|---|---|
| **Upstash Redis** ⭐ | Serverless Redis + HTTP API → edge 호환. pay-per-request. |
| Vercel KV | 동일하게 Upstash backend, Vercel 배포 시 네이티브 통합. |

#### Background Jobs / Queues
| 도구 | 채택 이유 |
|---|---|
| **Inngest** ⭐ | Durable function, retry, scheduled jobs, fan-out — Redis 운영 부담 없음. DX 최고. |
| Trigger.dev | Inngest 유사, OSS-first. |
| BullMQ + Upstash Redis | self-managed, node-runtime 전용. 완전 통제 필요 시. |

**도입 시점**: 10초 이상 걸리는 잡이 생길 때 (LLM 배치, 대용량 CSV 임포트, 사용자 액션 트리거 MV refresh). 현재 SAP import + screening 이 첫 후보.

---

## 5. Realtime

| 상태 | 현재 |
|---|---|
| ✗ 미설정 | Supabase Realtime 이 사용 *가능* 하지만 미사용. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **Supabase Realtime** ⭐ | 이미 스택에 있음. Postgres CDC → WebSocket. "임포트 진행률", "screening run 상태", "신규 CIP 알림" 토스트 등에 사용. |
| Liveblocks | 실시간 협업 프리미티브 (커서, presence). 협업 기능을 추가할 때만. |
| Pusher / Ably | 일반 pub-sub. Supabase Realtime 으로 커버되므로 보류. |

---

## 6. Testing

| 상태 | 현재 |
|---|---|
| ⚠ 부분 | `project/tests/` 의 ad-hoc `.mjs` 2개. runner 없음. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **Vitest** ⭐ | Vite 네이티브, 빠름, Jest 호환 API. TS-first. |
| **Playwright** ⭐ | 멀티브라우저 E2E. record/replay 강력. |
| **Testing Library** | DOM 쿼리 헬퍼. Vitest 와 페어로 컴포넌트 테스트. |
| MSW (Mock Service Worker) | 네트워크 모킹. unit + E2E 양쪽 사용 가능. |

**도입 순서**: 먼저 Vitest (lib/aggregation, lib/run-screening 같은 순수 함수 단위·통합). UI 흐름이 안정화되면 Playwright.

---

## 7. Observability (관측성)

| 상태 | 현재 |
|---|---|
| ✗ 미설정 | 에러 트래킹·트레이싱·로그 집계 없음. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **Sentry** ⭐ | 에러 + 퍼포먼스 업계 표준. Next.js SDK 우수. 초기 단계는 free tier 로 충분. |
| **Axiom** | 구조화 로그 + 트레이스, 넉넉한 free tier, Vercel 네이티브 통합. |
| Better Stack (Logtail) | 로그 + 업타임 + 상태 페이지 번들. 단일 벤더 옵션. |
| Datadog / New Relic | 엔터프라이즈; 현재 단계엔 과함. |

**도입 시점**: 외부 사용자가 시스템에 들어오는 즉시. Sentry 단독으로 케이스의 80% 커버.

---

## 8. Analytics / Product (제품 분석)

| 상태 | 현재 |
|---|---|
| ✗ 미설정 | 사용량 분석 없음. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **PostHog** ⭐ | 제품 분석 + 세션 리플레이 + 피처 플래그 + 실험 통합. self-host 옵션. 단일 도구로 가장 유리. |
| Vercel Analytics | 가벼움, 프라이버시 우선, 페이지뷰 + Web Vitals. PostHog (이벤트) 와 페어 가능. |
| Plausible / Umami | cookieless, GDPR 친화. 페이지뷰만 — 이벤트 분석은 PostHog 필요. |

---

## 9. Feature Flags (피처 플래그)

| 상태 | 현재 |
|---|---|
| ✗ 미설정 | 플래그 시스템 없음. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **PostHog Feature Flags** ⭐ | 무료, PostHog analytics 와 통합되어 실험 진행 가능. PostHog (#8) 채택 시 함께 사용. |
| **GrowthBook** | OSS, 실험/통계 엔진 우수, self-hosted. |
| Vercel Edge Config | 초저지연 edge read. UI 는 최소 — kill-switch 용도로 좋음. |
| Statsig / LaunchDarkly | 엔터프라이즈; 스케일이 요구할 때까지 보류. |

---

## 10. CI / CD

| 상태 | 현재 |
|---|---|
| ✗ 미설정 | `.github/workflows/` 없음. PR 템플릿만 존재. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **GitHub Actions** ⭐ | 레포가 이미 GitHub. 공개 레포 무료, 비공개도 넉넉한 quota. |

#### 베이스라인 파이프라인
1. **PR checks**: `npm ci` → `npm run lint` → `npm run build` → (추후) `npm test`.
2. **Preview deploy**: Vercel Git 연동으로 PR 별 자동 배포 — Vercel 연결 시 Action 불필요.
3. **마이그레이션 lint**: Supabase 마이그레이션 forward-only / squash-safe 검사.

---

## 11. Email (이메일)

| 상태 | 현재 |
|---|---|
| ✗ 미설정 | 이메일 provider 없음. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **Resend** ⭐ | DX 우선 이메일 API, React Email 템플릿, 넉넉한 free tier. |
| Postmark | 트랜잭션 전달률 최고. 단가 높음. |
| Plunk | Resend 대안, OSS-friendly. |
| SendGrid | 레거시; 보류. |

**도입 시점**: Auth (#2) 가 매직 링크를 보내기 시작하거나, CIP 워크플로가 알림이 필요할 때.

---

## 12. Payment (결제)

| 상태 | 현재 |
|---|---|
| ✗ 미설정 | 결제 통합 없음. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **Stripe** ⭐ | 사실상 표준. 문서·결제 수단 커버리지 최고. |
| Lemon Squeezy | Merchant-of-record (VAT 처리 대행). 컴플라이언스 부담 없이 글로벌 SaaS 시 적합. |

> **메모**: 본 프로젝트(사내 분석 도구)에선 사용 가능성 낮음. 완전성을 위해 등록.

---

## 13. File / CDN (파일 / CDN)

| 상태 | 현재 |
|---|---|
| ✗ 미설정 | `picsum.photos` placeholder 만. 실제 업로드 경로 없음. |

### 추천

| 도구 | 채택 이유 |
|---|---|
| **Supabase Storage** ⭐ | 이미 스택에. RLS 통합, S3 호환. |
| UploadThing | TypeScript-first 업로드 + 클라이언트 UI 내장. 백엔드를 Supabase Storage 로 두는 페어링도 가능. |
| Cloudinary | 이미지 변환·최적화가 핵심 기능일 때. |

---

## 부록: 채택 가치 있는 모던 Next.js 패턴

23 카테고리 외에도, React 19 + Next 15 스택과 잘 맞는 모던 패턴들:

| 패턴 | 채택 이유 |
|---|---|
| **Server Actions** | 다수의 `/api/*` route 를 typed 서버 함수로 대체. (참고: 본 프로젝트 컨벤션은 client component 강제이므로, 도입 전 합의 필요.) |
| **Suspense + Streaming** | 느린 데이터 fetch 를 `<Suspense>` 로 감싸 점진 렌더. |
| **`react-email`** | 이메일을 React 컴포넌트로 작성 — Resend (#11) 와 자연스럽게 페어. |
| **`shadcn/ui` Blocks** | 미리 조립된 UI 섹션 (대시보드, 사이드바 등). 신규 페이지 개발 가속. |

---

## Update Log

- **2026-05-11**: 초안 작성. 13개 기능 카테고리에 대해 현재 상태 vs 추천 모던 옵션 정리.
- **2026-05-11**: 본문 한글화 (도구명 / 코드 식별자는 영문 유지).
