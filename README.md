<div align="center">

# myGLOBAL

### 반도체 CS 운영을 위한 AI 기반 제조 인텔리전스 플랫폼

**SAP 원천 데이터를 "지표"가 아니라 "의사결정"으로 바꾸는 단일 플랫폼**
데이터 임포트 · 계층형 분석 대시보드 · RAG 챗봇 · 고객 VOC 관리를 하나로.

<br/>

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?logo=supabase&logoColor=white)
![ECharts](https://img.shields.io/badge/Apache_ECharts-6-AA344D?logo=apacheecharts&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-5-FF4154?logo=reactquery&logoColor=white)

<br/>

![myGLOBAL 랜딩 — Dashboard · Workspace · Strategy 3-도메인 런처와 myBOT 검색](assets/screenshots/01-landing.png)

</div>

---

## 목차

- [한 문장 소개](#한-문장-소개)
- [왜 만들었나 — 문제 정의](#왜-만들었나--문제-정의)
- [3가지 설계 축](#3가지-설계-축)
- [핵심 기능](#핵심-기능)
  - [1. 계층형 분석 대시보드](#1-계층형-분석-대시보드)
  - [2. Rework Δ 기여도 분해 (Waterfall + Pareto)](#2-rework-δ-기여도-분해-waterfall--pareto)
  - [3. myBOT — 사내 문서 기반 RAG 챗봇](#3-mybot--사내-문서-기반-rag-챗봇)
  - [4. SAP 데이터 임포트 파이프라인](#4-sap-데이터-임포트-파이프라인)
  - [5. Workspace — 운영 앱 모음 (myVOC 외)](#5-workspace--운영-앱-모음-myvoc-외)
- [아키텍처](#아키텍처)
- [데이터 모델 — D0 / D1 / D2 3계층](#데이터-모델--d0--d1--d2-3계층)
- [기술 스택](#기술-스택)
- [기획 배경 — 8모듈 통합 플랫폼 구상](#기획-배경--8모듈-통합-플랫폼-구상)
- [프로젝트 구조](#프로젝트-구조)
- [시작하기](#시작하기)
- [문서](#문서)

---

## 한 문장 소개

**myGLOBAL** 은 PSK 반도체 장비의 글로벌 CS(Customer Service) 운영팀을 위한 사내 인텔리전스 플랫폼이다. 매월 SAP `mySERVICE` 에서 추출되는 **70만+ 행**의 설비·오더·작업 데이터를 PostgreSQL 로 임포트하고, 이를 **국가 → 브랜치 → 모델 → 태스크** 계층으로 분석하며, 사내 문서에 근거한 **RAG 챗봇(myBOT)** 과 **고객 미팅(VOC) 관리**까지 하나의 화면 안에서 제공한다.

> 타깃 사용자는 **반도체 설비 CS 엔지니어링팀 매니저**다. "숫자를 보여주는" 대시보드가 아니라, **데이터 기반 의사결정을 5분 안에 끝내게 하는** 엔터프라이즈 대시보드를 지향한다.

---

## 왜 만들었나 — 문제 정의

기존 사내 대시보드는 Maint Rework / Setup Rework 같은 지표를 국가·브랜치·모델 필터 기반의 막대/꺾은선 그래프로 보여줬다. 이 방식은 **"지표가 얼마인가"** 는 답하지만 **"왜 변했는가"** 는 답하지 못한다.

지표가 전월 대비 악화되면, 담당자는 필터를 수동으로 바꿔가며 국가별 → 브랜치별 → 모델별 화면을 오가며 원인을 추적해야 했다. 이 과정은 수 분~수십 분이 걸리고, 필터 조합 간 수치 비교가 머릿속에서 이뤄져 오판 위험이 컸다. 여기에 더해 —

| 문제 | 증상 |
|---|---|
| **원인 분해 부재** | 지표 변화량(Δ)의 원인을 계층적으로 자동 분해해주는 뷰가 없음 |
| **데이터 신뢰성** | 업서트가 INSERT/UPDATE 만 하고 DELETE 를 안 해, SAP 에서 빠진 설비가 "유령 행"으로 누적 |
| **지식 분산** | 정비 SOP·설비 이력·KPI 가 문서·시스템·개인에게 흩어져 검색 불가 |
| **고객 접점 관리** | 고객 미팅·후속 대응이 개인 엑셀/메일에 흩어져 팀 단위 추적 불가 |

myGLOBAL 은 이 네 가지를 각각 **Δ 기여도 분해 · 전체 스냅샷 동기화 · RAG 챗봇 · VOC 관리**로 해결한다.

---

## 3가지 설계 축

이 플랫폼을 관통하는 세 가지 원칙.

### ① 임포트가 곧 진실 — "쓰기는 임포트만, 클라이언트는 읽기 전용"

원천 팩트 데이터(D0)와 룩업 차원(D1)은 사용자가 손대지 않는다. SAP CSV 임포트만이 이들을 채우고 바꿀 수 있으며, 이 불변식을 **애플리케이션이 아니라 DB 권한으로 강제**한다. `raw`·`lookup` 스키마에는 어떤 역할(anon·authenticated·service_role)에도 INSERT/UPDATE/DELETE 를 부여하지 않고, 쓰기는 오직 `SECURITY DEFINER` 임포트 RPC 로만 통과한다. → 여러 명이 동시에 작업해도 원천 데이터를 실수로 훼손할 수 없다.

### ② 지표에서 원인으로 — 가법(加法) 분해

"이번 달 rework 가 나빠졌다"에서 멈추지 않고, 변화량 Δ 를 **자식 기여의 합이 부모 기여와 정확히 일치**하도록(가법 분해) 국가→브랜치→모델→태스크로 쪼갠다. 클릭 3번 안에 *"이번 달 −5.78%p 중 어느 국가의 어느 모델이 얼마나 기여했는가"* 를 특정한다.

```
Σ contribution(자식 노드) = contribution(부모 노드)      ← 모든 레벨에서 성립
Σ contribution(L1 국가들) = Δ_total                       ← 워터폴 합계 불변식
```

### ③ AI 는 "검증 가능한 조수" — RAG 근거 기반

myBOT 은 사내 CCB 지식베이스(pgvector 임베딩)와 KPI 데이터에 **근거한** 답만 생성한다. 화면에는 항상 *"AI 응답은 검증이 필요할 수 있습니다"* 를 노출해, AI 를 최종 결정자가 아니라 **초안을 빠르게 만들어주는 조수**로 위치시킨다.

---

## 핵심 기능

### 1. 계층형 분석 대시보드

![분석 대시보드 — KPI 카드, Overall Rework 추이, 설비 건강도, 국가 랭킹](assets/screenshots/02-dashboard.png)

SAP 팩트 데이터를 11개 분석 뷰로 제공한다. 좌측 내비게이션은 성격에 따라 3그룹으로 나뉜다.

| 그룹 | 분석 뷰 |
|---|---|
| **Historical Analytics** | Overview · Creation/Approval · **Maint Quality** · Setup Rework · Setup Lead Time · GCB Openings · Workload · Part Life / FTFR |
| **Real-time Analytics** | Live Monitoring · Business Trips |
| **Forecast Analytics** | Forecast Trend |

- **KPI 카드**: Creation Rate, Approval Rate, Maint Quality, Setup Rework 를 전월 대비 증감과 함께 표시
- **Overall Rework 추이**: 현재/직전 기간 비교 라인 + 목표선(target)
- **Equipment Health**: 전체 설비를 Healthy / Warning / Critical / Offline 로 분류
- **Country Ranking**: 국가별 rework rate 랭킹 + 추세
- 모든 지표는 임포트 직후 자동 refresh 되는 **Materialized View** 에서 조회 → 대시보드 응답이 빠르다

### 2. Rework Δ 기여도 분해 (Waterfall + Pareto)

![Maint Quality Breakdown — Waterfall 기여도 분해 + Pareto 우선순위](assets/screenshots/03-maint-quality-breakdown.png)

이 플랫폼의 **시그니처 분석 기능**. 두 기간(P0 비교 기준 · P1 현재)의 Maint Rework 변화량을 계층적으로 분해한다.

- **Waterfall**: 각 노드의 기여도(%p)를 부동 막대로 표시. **악화(+)는 코럴, 개선(−)은 틸, 합계(Total)는 브랜드 퍼플** — 브랜드 컬러와 시맨틱 컬러의 역할을 분리해 "합계"가 "악화/개선"과 같은 층위로 오독되지 않게 했다. 색 외에 `+/−` 부호와 `%p` 라벨로 이중 인코딩(색각 이상 대응).
- **드릴다운**: 막대 클릭 → `Country → Branch → Model → Defect` 로 진입. 브레드크럼으로 즉시 복귀.
- **Pareto**: 악화(+) 항목만 누적 기여율로 정렬, 80% 기준선 왼쪽이 우선 대응 대상.
- **불변식 검증**: 자식 기여 합 = 부모 기여(허용 오차 ±0.005%p)를 집계 파이프라인의 assertion 으로 강제. Postgres RPC `get_maint_rework_contribution(p0, p1, path)` 이 요청 path 의 **직계 자식만** lazy-load 한다(트리 전체는 수천 조합이라 한 번에 내리지 않음).
- 그 밖에 Maint Quality 하위에는 **Explorer · Drivers · Chronic · Heatmap · Raw Data** 뷰가 함께 있어, 워터폴에서 발견한 원인을 다른 각도로 교차 검증한다.

> 목표: 원인 특정 소요 시간을 **기존 대비 −80%** (수십 분 → 3분 이내).

### 3. myBOT — 사내 문서 기반 RAG 챗봇

![myBOT — 사내 문서·설비 데이터·KPI 기반 RAG 챗봇](assets/screenshots/04-mybot-chat.png)

사내 매뉴얼·SOP·CCB 지식베이스와 실시간 KPI 를 근거로 답하는 RAG 어시스턴트.

- **스트리밍 답변**: SSE(Server-Sent Events) 로 토큰 단위 실시간 출력
- **근거 검색**: CCB 문서를 `vector(1024)` 임베딩으로 저장(`pgvector`)하고 `search_ccb_by_embedding` 유사도 검색으로 컨텍스트 확보
- **FAB(Floating Action Button)**: 모든 화면 우하단에 상주해, 대시보드에서 보던 지표를 그 자리에서 질문(*"이번 달 악화 원인이 뭐야?"*)
- **BFF 프록시**: RAG 백엔드는 별도 서비스로, 앱은 route handler 를 통해 프록시(CORS·이중 SSE 프레이밍 처리)

### 4. SAP 데이터 임포트 파이프라인

![데이터 임포트 콘솔 — 8개 T-code 순차 임포트 + 71만 행 임포트 이력](assets/screenshots/05-data-import.png)

SAP `mySERVICE` 에서 추출한 CSV 를 브라우저에서 업로드하면, 파싱·변환·업서트가 스트리밍으로 진행된다.

- **8개 T-code 순차 임포트**: 룩업이 먼저 채워져야 코어 테이블 FK 가 맞으므로 순서가 강제된다.

  | # | T-code | 대상 테이블 | 업서트 키 |
  |---|---|---|---|
  | 1 | `ZCSR0010` 설비마스터 | `equipment` | `equip_no` |
  | 2·3 | `ZCSR0070D` 셋업/정비오더 | `service_orders` | `order_no` |
  | 4 | `ZCSR0140D` 작업이력 | `service_tasks` | `content_hash` |
  | 5 | `ZCSR0100` 파트사용 | `part_usage` | `content_hash` |
  | 6 | `ZCSR0150` 월별 가동 | `equipment_monthly_metrics` | `(equip, year_month, division)` |
  | 8 | `ZSDR0040D` 국내 FCST | `sales_forecast_domestic` | `(wo, lot, version)` |

- **SSE 스트리밍 + 2,000행 청크**: 71만 행짜리 파일도 진행률을 실시간 표시하며 처리
- **룩업 자동 추출**: CSV 안의 코드/이름 컬럼에서 `lu_*` 룩업 **23종**(국가·고객·모델·사업유형·작업센터·결함/원인코드…)을 함께 업서트
- **전체 스냅샷 동기화**: `ZCSR0150` 은 CSV 를 "그 시점의 전부"로 취급 → 업서트 후 **CSV 에 없는 설비 행을 삭제**(`sync_equipment_monthly_metrics`). 단, 삭제 범위는 CSV 에 포함된 월로 한정하고, 에러가 1건이라도 나면 동기화를 건너뛴다(부분 적재 상태 삭제 방지). 화면에 `전체 교체` 뱃지와 경고를 노출.
- **모델코드 정규화**: T-code 마다 같은 모델을 다른 제로패딩으로 내보내므로(`033` vs `33`), 파싱 직후와 DB RPC 양쪽에서 앞자리 0을 제거해 한 코드로 통일
- **임포트 후처리**: Materialized View 자동 refresh + `import_logs` 에 행수·성공·에러·소요시간 기록

### 5. Workspace — 운영 앱 모음 (myVOC 외)

![Workspace — myWORKS·myLEVEL·myVOC·Business Trips·myJOBS·mySERVICE·myCIP 런처](assets/screenshots/06-workspace.png)

대시보드가 "분석"이라면 Workspace 는 "운영"이다. 7개 앱을 런처 그리드로 제공한다.

그중 **myVOC(고객 미팅 관리)** 가 가장 성숙한 앱이다.

![myVOC — 국가→사업유형→고객사→라인 캐스케이드 입력 + 자료 첨부](assets/screenshots/07-myvoc.png)

- **캐스케이드 입력**: `국가 → Business Type → 고객사 → Customer Line` 을 실존 조합만 노출하는 룩업(`lu_voc_cascade`)으로 단계적 선택
- **자료 첨부**: PDF·DOCX·XLSX·PPTX·이미지를 드래그·붙여넣기로 첨부(Supabase Storage)
- **캘린더 개요**: 월별 미팅 현황 + 공휴일 연동 + 예정/완료/후속대응/취소 상태
- **분석 탭**: 월별 추이 · 사업유형/고객사별 분포 · 고객 히트맵 · **미결(후속 대응 필요) 현황** · 후속 발생률 — 각 차트는 PNG 로 내보내기 가능
- 함께 제공되는 관리자 마스터: **Worker**(인력) · **Branch/Region** · **Company**(회사명 정규화) · **Model** · **Holidays**(라이브러리 + DB 오버라이드 기반 8개국 글로벌 공휴일) · **CCB Import**(지식베이스 JSONL + 임베딩)

---

## 아키텍처

### 데이터 흐름

```mermaid
flowchart LR
    SAP[("SAP mySERVICE<br/>CSV 추출")]
    subgraph APP["myGLOBAL (Next.js 15 · App Router)"]
      IMPORT["/admin/import<br/>SSE · 2,000행 청크"]
      RPC["Import RPC<br/>SECURITY DEFINER"]
      UI["Dashboard · myVOC · myBOT"]
    end
    subgraph DB["PostgreSQL (Supabase)"]
      RAW[("raw 스키마<br/>D0 팩트 6")]
      LOOKUP[("lookup 스키마<br/>D1 룩업 23")]
      PUBLIC[("public 스키마<br/>D2 커스텀 + MV")]
    end
    KB[("CCB KB<br/>pgvector")]
    LLM["OpenAI<br/>(RAG 생성)"]

    SAP --> IMPORT --> RPC
    RPC -- "쓰기 (유일 경로)" --> RAW
    RPC -- "룩업 추출 upsert" --> LOOKUP
    RPC -- "refresh" --> PUBLIC
    RAW -. "읽기 전용" .-> UI
    LOOKUP -. "읽기 전용" .-> UI
    PUBLIC <--> UI
    UI --> KB --> LLM --> UI
```

### 레이어 규율

앱은 **화면(FE) → 서버 로직(route handler / BFF) → 데이터(RPC·DB)** 로 책임을 분리하며, 호출은 한 방향으로만 흐른다. 원천/룩업 스키마는 클라이언트에서 `supabase.schema('raw'|'lookup').from(...)` 로 **읽기만** 하고, 쓰기·변경은 전부 `SECURITY DEFINER` RPC 를 경유한다. 이 구조 덕분에 권한·감사·캐싱을 단일 지점에 모을 수 있다.

- **App Router + Providers**: 모든 라우트를 `QueryClientProvider`(TanStack Query, SSR 패턴) + `ThemeProvider`(라이트/다크) 로 감싼다.
- **Feature-based 레이아웃**: 공통 코드는 `src/` 에, 기능별 코드는 `src/features/<name>/` 에 격리(components / hooks / lib / constants / api.ts).
- **모든 컴포넌트는 client component**: 이 템플릿의 의도적 규약.
- **URL = 상태**: 드릴 경로·필터를 `nuqs` 로 URL query 에 직렬화 → 공유·북마크 가능한 분석 링크.

---

## 데이터 모델 — D0 / D1 / D2 3계층

테이블을 **출처·생애주기** 기준으로 3계층으로 나누고, 이를 Postgres 스키마로 물리 분리했다.

| 계층 | 정의 | 스키마 | 쓰기 권한 | 예시 |
|---|---|---|---|---|
| **D0** | 임포트 raw 적재 팩트 | `raw` | 임포트 RPC 만 | `equipment` · `service_orders` · `service_tasks` · `part_usage` · `equipment_monthly_metrics` |
| **D1** | 임포트 시 자동 추출되는 룩업(차원) | `lookup` | 임포트 RPC 만 | `lu_countries` · `lu_models` · `lu_customers` … (23종) |
| **D2** | 룩업을 참조·CRUD 하는 비즈니스 테이블 | `public` | 앱/관리자 CRUD | `voc_meetings` · `branches` · `personnel` · `ccb_documents` · `holiday_*` |

- **불변식**: *임포트로는 쓰기·변경 / 클라이언트는 읽기 전용*. `raw`·`lookup` 에는 어떤 역할에도 쓰기 권한이 없다.
- **룩업 중복 방지**: 모든 `lu_*` 는 `code` PK + `ON CONFLICT (code) DO UPDATE SET name=…` → 임포트 때 명칭만 최신화되고 중복이 생기지 않는다.
- **느슨한 참조**: D2 커스텀 테이블은 룩업을 **이름값으로 느슨 참조**(FK 아님) → 룩업이 비어도 orphan 으로 생존.

> 스키마 전체(ERD·키·제약·RPC·마이그레이션 이력)는 [`doc/db-schema.md`](doc/db-schema.md), 임포트 소스·T-code 매핑·업서트 키는 [`doc/data_csv.md`](doc/data_csv.md) 참고.

---

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| **프레임워크** | Next.js 15 (App Router, Turbopack) · React 19 · TypeScript 5 |
| **스타일링 / UI** | Tailwind CSS v4 · shadcn/ui (Radix Primitives) · tw-animate-css · framer-motion · lucide-react |
| **서버/클라이언트 상태** | TanStack Query v5 · Zustand · nuqs (URL 상태) · React Hook Form + Zod |
| **차트 / 시각화** | Apache ECharts 6 · Recharts · html-to-image (PNG 내보내기) |
| **데이터베이스** | Supabase (PostgreSQL + `pgvector` + `pg_trgm`) · `SECURITY DEFINER` RPC · Materialized View |
| **AI / RAG** | OpenAI SDK · pgvector 유사도 검색 · SSE 스트리밍 |
| **데이터 처리** | papaparse (CSV) · xlsx (Excel) · jstat · simple-statistics |
| **인터랙션** | @dnd-kit · react-grid-layout · TipTap 3 (리치 텍스트) |
| **유틸** | date-fns · es-toolkit · ts-pattern · axios |

**디자인 시스템** — 브랜드 퍼플 `#5F3ADD` 액센트, Plus Jakarta Sans(헤드라인) + Inter(본문), 8px 그리드, 소프트 라운딩 · pill 버튼의 "editorial" 톤, 라이트/다크 테마.

---

## 기획 배경 — 8모듈 통합 플랫폼 구상

myGLOBAL 은 더 큰 그림의 일부다. PSK GFP 팀은 개별적으로 발전해 온 여러 사내 플랫폼(대시보드·RAG·예측·전략)을 **하나의 모노레포로 통합**하고, 게이트웨이·SSO·GitOps 로 운영을 표준화하는 로드맵을 세웠다. 그 통합 모델의 핵심 원칙은 —

1. **모노레포 ≠ 단일 이미지** — 모듈별 독립 빌드/배포/롤백으로 장애를 격리
2. **모듈 간 통신은 게이트웨이 + API 명세서로만** — 순환 호출 제거
3. **외부 시스템(SAP·LLM)에는 어댑터 게이트웨이** — 외부 장애의 사내 전이 차단
4. **시크릿은 코드 밖** — 평문 비밀번호/키 제거, SSO 를 인증 단일 출처로
5. **품질 기준은 CI 게이트로 자동 강제** — 타입·테스트·시크릿 스캔·API 호환성

이 저장소(**myGLOBAL = 데이터 허브**)는 그 구상에서 *"여러 모듈의 데이터를 모아 리포트로 흘려보내는 허브"* 역할을 맡는 조각이며, 정상적인 Git Flow 운영과 D0/D1/D2 스키마 규율을 먼저 정착시킨 **모범 사례 모듈**로 설계됐다.

> 통합 아키텍처·운영 토폴로지·마일스톤의 상세 설계는 [`doc/`](doc/) 폴더의 설계 문서를 참고.

---

## 프로젝트 구조

```text
myGLOBAL/
├── project/                      # ← 모든 소스·설정은 이 폴더 안에서 실행
│   ├── src/
│   │   ├── app/                  # Next.js 라우트 (App Router)
│   │   │   ├── (app)/            #   dashboard · workspace · strategy
│   │   │   ├── admin/            #   import · ccb-import · 마스터(worker/branch/…)
│   │   │   ├── aichat/           #   myBOT 챗봇
│   │   │   └── api/              #   route handlers (import · RAG 프록시 …)
│   │   ├── features/<name>/      # 기능별 격리 (components/hooks/lib/api.ts)
│   │   ├── components/ui/        # shadcn/ui 프리미티브
│   │   ├── remote/ · lib/ · hooks/  # 공통 http·유틸·훅
│   │   └── constants/
│   └── supabase/migrations/      # SQL 마이그레이션 (동료가 Studio 에서 적용)
├── doc/                          # 설계·스키마 문서 (SSOT)
│   ├── db-schema.md · data_csv.md · prd-maintq.md · …
└── assets/screenshots/           # README 이미지
```

---

## 시작하기

> 모든 명령은 `project/` 안에서 실행한다. 패키지 매니저는 **npm** 고정.

```bash
cd project
npm install
npm run dev      # 개발 서버 (--turbopack)
npm run build    # 프로덕션 빌드
npm run lint     # ESLint 9
```

### 환경 변수

`project/.env.local` 에 Supabase 접속 정보를 넣는다(값은 팀 내부 공유).

```env
NEXT_PUBLIC_SUPABASE_URL=<your-supabase-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
# myBOT RAG · CCB 임베딩용
OPENAI_API_KEY=<your-openai-key>
```

### 마이그레이션

`project/supabase/migrations/` 에 SQL 파일만 작성하고, 적용은 Supabase Studio SQL editor 에서 수행한다. self-hosted PostgREST 는 `raw,lookup` 스키마를 노출하도록 설정해야 `.schema()` 호출이 동작한다.

---

## 문서

| 문서 | 내용 |
|---|---|
| [`doc/db-schema.md`](doc/db-schema.md) | 전체 스키마 — D0/D1/D2 계층, ERD, 키/제약, RPC, 마이그레이션 이력 |
| [`doc/data_csv.md`](doc/data_csv.md) | 데이터 소스(SAP CSV) · T-code 매핑 · 업서트 키 · 룩업 추출 규칙 |
| [`doc/prd-maintq.md`](doc/prd-maintq.md) | Rework Δ 기여도 분해(Waterfall + Pareto) PRD |
| [`CLAUDE.md`](CLAUDE.md) | 아키텍처 규약 · Git Flow · 개발 규칙 |

---

<div align="center">

**myGLOBAL** · PSK Inc. GFP Team
_Built with Next.js 15 · React 19 · Supabase_

</div>
