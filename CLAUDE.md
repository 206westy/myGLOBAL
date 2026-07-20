# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working Directory

All source code and configuration live under `project/`, not the repo root. Run every command from `project/`:

```bash
cd project
```

## Commands

```bash
npm run dev      # Next.js dev server (uses --turbopack)
npm run build    # Production build
npm run start    # Serve production build
npm run lint     # next lint (ESLint 9, eslint-config-next)
```

There is no test runner configured.

**Package manager:** npm only — do not introduce yarn/pnpm/bun lockfiles.

## Tech Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 3 · shadcn/ui (Radix primitives) · TanStack Query v5 · Zustand · React Hook Form + Zod · date-fns · ts-pattern · es-toolkit · framer-motion · axios.

Path alias `@/*` → `./src/*`. `tsconfig.json` intentionally relaxes type checking: `strictNullChecks: false`, `noImplicitAny: false` — strict mode is on, but these are off.

## Architecture

### App Router + Providers
`src/app/layout.tsx` wraps all routes in `src/app/providers.tsx`, which sets up:
- `QueryClientProvider` with the standard SSR pattern (`getQueryClient()` returns a fresh client on the server, a singleton in the browser; default `staleTime: 60_000`).
- `ThemeProvider` from `next-themes` (`attribute="class"`, system theme).

When adding new top-level providers, compose them inside `providers.tsx` rather than `layout.tsx`.

### Feature-based directory layout
Common code lives at `src/`; per-feature code is colocated under `src/features/[featureName]/`:

```
src/
  app/                       # Next.js routes
  components/ui/             # shadcn-ui primitives (do not hand-edit; use shadcn CLI)
  hooks/                     # cross-feature hooks (e.g. use-toast)
  lib/                       # cross-feature utilities (e.g. cn() in utils.ts)
  constants/                 # cross-feature constants
  remote/                    # http client
  features/[featureName]/
    components/
    hooks/
    lib/
    constants/
    api.ts                   # fetch functions for the feature
```

When you build a new feature, create a new `src/features/<name>/` folder rather than dumping files into the shared roots.

## Project-specific Rules (from AGENTS.md / .cursor/rules)

These are non-obvious conventions enforced in this repo:

- **Every component is a client component.** Add `"use client"` at the top of every component file, including ones that look purely presentational. This is intentional for this template — do not "optimize" by switching to server components.
- **`page.tsx` params are Promises.** Type and `await` them per the Next.js 15 async-params API:
  ```ts
  export default async function Page({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
  }
  ```
- **Placeholder images:** use `picsum.photos` URLs (must be valid).
- **shadcn/ui components:** do not write them by hand. When a new primitive is needed, surface the install command for the user to run:
  ```
  npx shadcn@latest add <component>
  ```
- **Supabase:** 이 프로젝트는 **팀 공유 원격 Supabase**(셀프호스팅 Docker, `192.168.21.132`)를 사용한다. Supabase MCP 도구(`mcp__claude_ai_Supabase__*`)를 절대 사용하지 말 것. 스키마 분석·조회는 `psql`(host: 192.168.21.132, port: 55322, user: postgres, password: postgres)로 한다. 앱 REST 는 `http://192.168.21.132:55321`(`.env.local`).
  - **스키마 분리(2026-06-29~)**: D0 팩트→`raw`, `lu_*` 룩업→`lookup`, 나머지(D2 커스텀·MV·시스템)→`public`. **raw·lookup 은 클라이언트 읽기 전용**(쓰기·변경은 임포트 `SECURITY DEFINER` RPC 로만). 앱에서 raw/lookup 테이블은 `supabase.schema('raw'|'lookup').from(...)` 로 읽는다. 상세는 `doc/db-schema.md`.
  - **마이그레이션 적용은 Claude가 직접 하지 않는다.** `npx supabase db reset` / `migration up` 등으로 직접 적용하지 말 것. SQL 파일만 `supabase/migrations/`에 작성하면, **동료 개발자가 Supabase Studio의 SQL editor에서 실시간으로 직접 적용**한다.
  - 따라서 마이그레이션 작업 후 "DB에 적용할까요?"라고 묻지 말고, 마이그레이션 파일 작성 완료만 보고할 것.
- **Korean text:** after generating code, verify no Korean characters are mojibake under UTF-8 and fix any that are.

## Git Flow

이 프로젝트는 `main` / `develop` / `feature/*` 브랜치 전략을 사용한다.

- **main**: 배포 버전. 직접 push 금지. develop에서 PR로만 머지.
- **develop**: 통합 테스트 브랜치. 직접 push 금지. feature 브랜치에서 PR로만 머지.
- **feature/기능명**: develop에서 분기하여 작업. 완료 후 develop으로 PR.
- **hotfix/버그명**: main에서 분기. 수정 후 main + develop 둘 다 PR.

AI가 코드를 커밋할 때도 이 규칙을 따른다:
- 현재 브랜치가 `main`이나 `develop`이면 직접 커밋하지 말고 feature 브랜치를 만들어서 작업할 것.
- 커밋 메시지 컨벤션: `feat:`, `fix:`, `style:`, `refactor:`, `docs:`, `chore:`

## AI Development Rules

- AI(Claude Code, Cursor 등)로 개발할 때도 반드시 feature 브랜치에서 작업한다.
- `.env.local`은 git에 올리지 않는다. Supabase URL/키 등 환경 변수는 팀원에게 별도 공유.
- 새 기능 작업 시 `src/features/<name>/` 폴더를 만들어 코드를 격리한다.
- 작업 완료 후 `npm run build` + `npm run lint` 통과를 확인한 뒤 PR을 생성한다.

## Documentation Sync (API·DB 설계/변경 시 필수)

API 설계, DB 스키마 설계·마이그레이션을 **진행하기 전과 진행한 후**에는 **항상** 다음 두 문서를 최신 상태로 반영(업데이트)한다. 코드/마이그레이션만 바꾸고 문서를 빠뜨리지 말 것 — 두 문서는 스키마·임포트 구조의 **단일 진실 공급원**이다.

- **`doc/data_csv.md`** — 데이터 소스(SAP CSV)·임포트 대상 테이블·T-code 매핑·업서트(중복 방지) 키·룩업 추출 규칙.
- **`doc/db-schema.md`** — 전체 스키마(**D0/D1/D2 계층**), ERD, 키/제약, RPC 목록, 마이그레이션 이력.

> 두 문서는 **레포 루트의 `doc/`** 에 있다(`project/` 아님). 데이터 계층 정의: **D0**=임포트 raw 적재 팩트, **D1**=임포트 시 자동 생성되는 룩업, **D2**=룩업을 참조·CRUD 하는 커스텀/비즈니스 테이블.

## Code Style

- Functional, immutable style; prefer `map`/`filter`/`reduce` over mutation.
- Early returns over nested conditionals; conditional class composition (via `cn()` in `src/lib/utils.ts`) over ternaries in JSX.
- Minimize AI-generated comments — use descriptive names instead. Comment *why*, not *what*.
- Reuse existing components and patterns before introducing new abstractions.

## Ruler

`.ruler/AGENTS.md` is the source of truth that gets distributed to multiple AI agents (cursor, codex, claude) via the `ruler` tool, configured in `.ruler/ruler.toml`. The root `AGENTS.md` and `.cursor/rules/global.mdc` are generated copies — edit `.ruler/AGENTS.md` if you need to change shared agent instructions.
