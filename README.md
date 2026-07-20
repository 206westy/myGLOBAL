<div align="center">

# myGLOBAL

### 반도체 CS 운영을 위한 AI 기반 제조 인텔리전스 플랫폼

**SAP 원천 데이터를 "지표"가 아니라 "의사결정"으로 바꾸는 단일 플랫폼**
계층형 데이터 파이프라인 · 분석 대시보드 · RAG 챗봇 · 고객 VOC 관리를 하나로.

<br/>

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-self--hosted-3FCF8E?logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

<br/>

![myGLOBAL 랜딩 — Dashboard · Workspace · Strategy 3-도메인 런처와 myBOT 검색](assets/screenshots/01-landing.png)

</div>

---

## 목차

- [한 문장 소개](#한-문장-소개)
- [왜 만들었나 — 문제 정의](#왜-만들었나--문제-정의)
- [3가지 설계 축](#3가지-설계-축)
- [**시스템 아키텍처**](#시스템-아키텍처)
- [**데이터베이스 설계**](#데이터베이스-설계)
  - [D0 / D1 / D2 3계층](#d0--d1--d2-3계층)
  - [ERD](#erd)
  - [핵심 설계 결정](#핵심-설계-결정)
  - [RPC · Materialized View 카탈로그](#rpc--materialized-view-카탈로그)
- [데이터 파이프라인](#데이터-파이프라인)
- [핵심 기능](#핵심-기능)
- [기술 스택](#기술-스택)
- [프로젝트 구조](#프로젝트-구조)
- [시작하기](#시작하기)
- [문서](#문서)

---

## 한 문장 소개

**myGLOBAL** 은 PSK 반도체 장비의 글로벌 CS(Customer Service) 운영팀을 위한 사내 인텔리전스 플랫폼이다. 매월 SAP `mySERVICE` 에서 추출되는 **70만+ 행**의 설비·오더·작업 데이터를 self-hosted PostgreSQL 로 임포트하고, **국가 → 브랜치 → 모델 → 태스크** 계층으로 분석하며, 사내 문서에 근거한 **RAG 챗봇(myBOT)** 과 **고객 미팅(VOC) 관리**까지 하나의 화면에서 제공한다.

> 이 저장소의 핵심 가치는 화면이 아니라 **아키텍처·데이터베이스 설계**에 있다. "임포트가 곧 진실"이라는 불변식을 DB 권한으로 강제하고, 팩트/차원/커스텀을 물리 스키마로 분리하며, 지표 변화량을 가법 분해하는 구조 — 이 설계 결정들이 문서 대부분을 차지한다.

---

## 왜 만들었나 — 문제 정의

기존 사내 대시보드는 Maint Rework / Setup Rework 같은 지표를 필터 기반 막대/꺾은선으로 보여줬다. 이 방식은 **"지표가 얼마인가"** 는 답하지만 **"왜 변했는가"** 는 답하지 못한다.

| 문제 | 증상 | 해결 |
|---|---|---|
| **원인 분해 부재** | 지표 변화량(Δ)의 원인을 계층 자동 분해하는 뷰가 없음 | Waterfall Δ 가법 분해 (`get_maint_rework_contribution`) |
| **데이터 신뢰성** | 업서트가 DELETE 를 안 해 SAP 에서 빠진 설비가 "유령 행"으로 누적 | 전체 스냅샷 동기화 (`sync_equipment_monthly_metrics`) |
| **중복 적재** | 작은 자연키로 행을 유일 식별 못 해 재임포트 시 중복 | `content_hash`(md5) 멱등 업서트 |
| **원천 훼손 위험** | 여러 명이 작업하다 팩트/룩업을 실수로 변경 | `raw`·`lookup` 스키마 DB 권한 read-only 강제 |
| **지식·고객접점 분산** | SOP·설비 이력·미팅이 개인 파일에 흩어짐 | pgvector RAG(myBOT) + VOC 관리 |

---

## 3가지 설계 축

### ① 임포트가 곧 진실 — "쓰기는 임포트만, 클라이언트는 읽기 전용"

원천 팩트(D0)와 룩업 차원(D1)은 사용자가 손대지 않는다. SAP 임포트만이 이들을 채우고, 이 불변식을 **애플리케이션이 아니라 DB 권한으로 강제**한다. `raw`·`lookup` 스키마에는 어떤 역할(anon·authenticated·service_role)에도 INSERT/UPDATE/DELETE 를 부여하지 않고, 쓰기는 오직 `SECURITY DEFINER` RPC(owner=postgres)로만 통과한다.

### ② 지표에서 원인으로 — 가법(加法) 분해

변화량 Δ 를 **자식 기여의 합이 부모 기여와 정확히 일치**하도록 국가→브랜치→모델→결함으로 분해한다.

```
Σ contribution(자식 노드) = contribution(부모 노드)      ← 모든 레벨에서 성립
Σ contribution(L1 국가들) = Δ_total                       ← 워터폴 합계 불변식
```

### ③ AI 는 "검증 가능한 조수" — RAG 근거 기반

myBOT 은 CCB 지식베이스(pgvector)와 KPI 에 **근거한** 답만 생성하고, 화면에 항상 *"AI 응답은 검증이 필요할 수 있습니다"* 를 노출한다.

---

## 시스템 아키텍처

**self-hosted Supabase(Docker Compose) + Next.js 15** 를 축으로 한다. 앱은 **화면(FE) → 서버 로직(Route Handler / BFF) → 데이터(RPC · DB)** 로 책임을 분리하고, 호출은 한 방향으로만 흐른다.

```mermaid
flowchart TB
    Browser["브라우저 · React 19 UI"]

    subgraph app["Next.js 15 · App Router · Turbopack"]
      FE["Client Components<br/>features/*"]
      BFF["Route Handlers / BFF<br/>/api/import · /api/rag 프록시"]
    end

    subgraph host["사내 Docker 호스트 · Docker Compose"]
      subgraph sb["Self-hosted Supabase"]
        REST["PostgREST<br/>auto REST"]
        AUTH["GoTrue · Auth"]
        STORE["Storage<br/>voc-attachments"]
        STUDIO["Studio<br/>SQL editor"]
        PG[("PostgreSQL 16<br/>pgvector · pg_trgm")]
      end
    end

    RAG["myBOT RAG 백엔드<br/>별도 서비스"]
    OAI["OpenAI API<br/>임베딩 · 생성"]

    Browser --> FE --> BFF
    BFF -->|"supabase-js .schema(raw / lookup / public)"| REST --> PG
    AUTH --> PG
    STORE --> PG
    STUDIO -.운영 마이그레이션.-> PG
    BFF -->|SSE 프록시| RAG --> OAI
    BFF -->|임베딩| OAI
```

| 계층 | 책임 |
|---|---|
| **FE** (Client Components) | React 19 화면. 모든 컴포넌트가 `"use client"` (이 템플릿의 의도적 규약). 상태는 TanStack Query(서버) + Zustand(로컬) + `nuqs`(URL) |
| **BFF** (Route Handler) | 임포트·RAG 프록시·권한 경계. `service_role` 키는 서버에서만. 원천/룩업은 `.schema('raw'\|'lookup')` 로 **읽기만** |
| **Data** | self-hosted Supabase — PostgREST(자동 REST) · GoTrue(Auth) · Storage · Studio · PostgreSQL 16(pgvector/pg_trgm). 쓰기는 전부 `SECURITY DEFINER` RPC 경유 |

> 마이그레이션은 `supabase/migrations/` 에 SQL 로만 작성하고, 적용은 Studio SQL editor 에서 수행한다(자동 적용 안 함).

---

## 데이터베이스 설계

이 프로젝트의 중심. 테이블을 **출처·생애주기**로 3계층으로 나누고 이를 **Postgres 물리 스키마로 분리**했다.

### D0 / D1 / D2 3계층

```mermaid
flowchart TB
    CSV["SAP CSV · 8 T-codes"]
    RPC["SECURITY DEFINER 임포트 RPC<br/>upsert_*_batch · sync_* · reset_import_data<br/>EXECUTE = service_role only"]

    subgraph raw["🔒 raw 스키마 — D0 팩트 6 · 읽기 전용"]
      D0["equipment · service_orders · service_tasks<br/>part_usage · equipment_monthly_metrics<br/>sales_forecast_domestic"]
    end
    subgraph lookup["🔒 lookup 스키마 — D1 룩업 23 · 읽기 전용"]
      D1["lu_countries · lu_models · lu_customers · lu_customer_lines<br/>lu_business_types · lu_defect_codes · ...<br/>lu_voc_cascade(복합키) · lu_personnel"]
    end
    subgraph pub["✏️ public 스키마 — D2 커스텀(CRUD) + MV"]
      D2["voc_meetings · voc_meeting_attachments<br/>branches · personnel · region · ccb_documents(pgvector)"]
      MV["mv_maint_rework_monthly · _equipment<br/>mv_equipment_monthly_summary"]
    end
    CLIENT["클라이언트 / BFF"]

    CSV --> RPC
    RPC -->|"쓰기 (유일 경로)"| D0
    RPC -->|룩업 추출 upsert| D1
    RPC -->|refresh| MV
    D0 -->|집계| MV
    D2 -.이름값 느슨참조.-> D1
    CLIENT -.읽기 전용.-> D0
    CLIENT -.읽기 전용.-> D1
    CLIENT <-->|CRUD| D2
    CLIENT -->|조회| MV
```

| 계층 | 정의 | 스키마 | 쓰기 권한 | 대표 테이블 |
|---|---|---|---|---|
| **D0** | 임포트 raw 적재 팩트 | `raw` | 임포트 RPC 만 | `equipment` · `service_orders` · `service_tasks` · `part_usage` · `equipment_monthly_metrics` |
| **D1** | 임포트 시 자동 추출되는 룩업(차원) | `lookup` | 임포트 RPC 만 | `lu_*` 23종 (국가·모델·고객·결함코드 …) |
| **D2** | 룩업 참조 + CRUD 하는 비즈니스 | `public` | 앱/관리자 | `voc_meetings` · `branches` · `personnel` · `ccb_documents` · MV |

### ERD

팩트(D0)가 차원(D1)을 참조하는 **스타 스키마**에 가깝다. 코어 조인 키(`order_no`·`equip_no`·`sap_equip_no`)는 임포트 순서/시점 차이로 인한 적재 실패를 피하려 **FK 없는 논리적 링크**로 둔다.

```mermaid
erDiagram
    equipment {
      uuid id PK
      text equip_no UK "4,568"
      text model_code FK
      text country_code FK
      text customer_code FK
    }
    service_orders {
      uuid id PK
      text order_no UK "46,957"
      text priority_code FK "rework 판별 6/7/8"
    }
    service_tasks {
      uuid id PK
      text content_hash UK "md5 · 266,240"
      text worker_id "→ personnel"
    }
    part_usage {
      uuid id PK
      text content_hash UK "md5 · 66,677"
    }
    equipment_monthly_metrics {
      uuid id PK
      text sap_equip_no "574,050"
      text year_month
      numeric value
    }
    ccb_documents {
      uuid id PK
      text ccb_no UK
      vector embedding "1024d pgvector"
    }
    voc_meetings {
      uuid id PK
      text customer_code FK
      text status "예정/완료/후속/취소"
    }

    lu_countries ||--o{ lu_customers : country_code
    lu_customers ||--o{ lu_customer_lines : customer_code
    lu_business_types ||--o{ lu_models : business_type_code
    lu_countries ||--o{ equipment : country_code
    lu_models ||--o{ equipment : model_code
    lu_customers ||--o{ equipment : customer_code
    equipment ||..o{ service_orders : "equip_no · logical"
    service_orders ||..o{ service_tasks : "order_no · logical"
    service_orders ||..o{ part_usage : "order_no · logical"
    equipment ||--o{ equipment_monthly_metrics : sap_equip_no
    lu_countries ||--o{ voc_meetings : country_code
    lu_customers ||--o{ voc_meetings : customer_code
    voc_meetings ||--o{ voc_meeting_attachments : meeting_id
    lu_countries ||--o{ branches : country_code
    personnel ||--o{ personnel_divisions : personnel_id
    lu_business_types ||--o{ personnel_divisions : division_code
```

### 핵심 설계 결정

| 결정 | 내용 | 이유 |
|---|---|---|
| **물리 스키마 분리** | D0→`raw`, D1→`lookup`, D2→`public`. raw·lookup 은 역할에 SELECT 만 부여, 쓰기·변경 RPC 는 EXECUTE 를 `service_role` 로 제한 | "임포트만 쓰기 / 클라이언트는 읽기"를 REST 우회까지 막아 DB 레벨로 강제 |
| **`content_hash` 멱등 식별** | `service_tasks`·`part_usage` 는 작은 자연키가 없고 `record_date` 가 100% NULL → 행 전체 업무컬럼을 정규화한 `md5` 를 UK 로 두고 `ON CONFLICT DO NOTHING` | 완전 동일 행 재임포트 = 0건(멱등), 같은 슬롯의 다른 행은 모두 보존 |
| **모델코드 정규화** | T-code 마다 같은 모델을 다른 제로패딩으로 내보냄(`033` vs `33`) → 파싱 직후 + RPC(`normalize_model_code`) 양쪽에서 앞자리 0 제거 | `lu_models` 유령 중복 방지, 모델당 1행 보장 |
| **전체 스냅샷 동기화** | `equipment_monthly_metrics`(ZCSR0150)만 업서트 후 CSV 에 없는 설비 행 삭제. 단 **삭제 범위는 CSV 포함 월로 한정**, 에러 시 스킵 | 업서트가 DELETE 를 안 해 쌓이던 유령 설비(33대·4,950행) 제거, 롤링 윈도우에도 과거 이력 보존 |
| **비정규화 팩트** | 분석 성능을 위해 `service_tasks`·`part_usage`·`emm` 에 `model_code`·`country_code` 등을 비정규화(FK 없음) | 조인 없이 대시보드 집계, 논리 링크로 적재 순서 의존 제거 |
| **가법 기여도 분해** | Δ%p 를 `country→branch→model→defect` 4계층으로, 요청 path 의 **직계 자식만 lazy** 반환. weight=전역 order 비중 → 자식 합=부모 | 트리 전체(수천 조합)를 한 번에 안 내리고, 워터폴 합계 불변식 보장 |

### RPC · Materialized View 카탈로그

**임포트 업서트** — `upsert_equipment_batch` · `upsert_service_orders_batch` · `upsert_service_tasks_batch` · `upsert_part_usage_batch` · `upsert_equipment_monthly_metrics_batch` · `upsert_sales_forecast_domestic_batch` · `upsert_ccb_documents_batch` (청크 2,000 / CCB 200)
**룩업 업서트** — `upsert_lookup_batch` · `upsert_lookup_models_batch`(정규화) · `upsert_lookup_customers_batch` · `upsert_voc_cascade_batch` …
**스냅샷 동기화** — `sync_equipment_monthly_metrics(sap_equip_nos[], year_months[])`
**VOC 캐스케이드** — `get_voc_countries` → `get_voc_business_types` → `get_voc_customers` → `get_voc_customer_lines` (백킹 = `lu_voc_cascade` 255 실존 조합)
**Maint Quality (읽기, EXECUTE=service_role)** — `get_maint_rework_agg` · `get_maint_rework_equipment` · `get_maint_rework_contribution`
**CCB 검색** — `search_ccb_by_embedding(vector)`
**시스템** — `refresh_all_materialized_views` · `normalize_model_code` · `reset_import_data`

| Materialized View | 내용 |
|---|---|
| `mv_maint_rework_monthly` | maint 오더만 · month × 필터 디멘전 12 · order/rework(1·2·3차)_cnt (23,479행) |
| `mv_maint_rework_equipment` | equip_no × month · 만성(반복) 리워크 설비 분석 (19,286행) |
| `mv_equipment_monthly_summary` | equip_no + month · total/rework calls, avg work time (21,908행) |

> 모든 SAP 임포트의 마지막 단계에서 `refresh_all_materialized_views()` 가 3개 MV 를 순차 refresh 한다. 전체 스키마·마이그레이션 이력은 [`doc/db-schema.md`](doc/db-schema.md).

---

## 데이터 파이프라인

`/admin/import` → `POST /api/import`(SSE). **PapaParse(BOM/NBSP 정리) → 룩업 추출·업서트 → transform(ZCSR0150 은 unpivot) → 2,000행 청크 업서트(청크 실패 시 행 단위 재시도) → MV refresh → `import_logs` 기록**.

```mermaid
flowchart LR
    subgraph SAP["SAP CSV · 8 T-codes"]
      F1["ZCSR0010 설비마스터"]
      F2["ZCSR0070D 셋업/정비오더"]
      F4["ZCSR0140D 작업이력"]
      F5["ZCSR0100 파트사용"]
      F6["ZCSR0150 월별가동"]
      F9["ZSDR0040D 국내 FCST"]
    end
    subgraph PG["PostgreSQL (raw + lookup)"]
      T1["equipment"]
      T2["service_orders"]
      T3["service_tasks"]
      T4["part_usage"]
      T5["equipment_monthly_metrics"]
      T8["sales_forecast_domestic"]
      LU["lu_* 룩업 23"]
    end
    MV["Materialized Views"]

    F1 --> T1
    F2 --> T2
    F4 --> T3
    F5 --> T4
    F6 -->|전체 스냅샷 동기화| T5
    F9 --> T8
    F1 -. 룩업 추출 .-> LU
    F2 -. 룩업 추출 .-> LU
    T1 & T2 --> MV
```

| # | T-code | 대상 | 업서트 키 |
|---|---|---|---|
| 1 | `ZCSR0010` 설비마스터 | `equipment` | `equip_no` |
| 2·3 | `ZCSR0070D` 셋업/정비오더 | `service_orders` | `order_no` |
| 4 | `ZCSR0140D` 작업이력 | `service_tasks` | `content_hash` |
| 5 | `ZCSR0100` 파트사용 | `part_usage` | `content_hash` |
| 6 | `ZCSR0150` 월별가동 | `equipment_monthly_metrics` | `(sap_equip_no, year_month, division)` |
| 8 | `ZSDR0040D` 국내 FCST | `sales_forecast_domestic` | `(wo, lot, version)` |

![데이터 임포트 콘솔 — 8개 T-code 순차 임포트 + 71만 행 임포트 이력](assets/screenshots/05-data-import.png)

---

## 핵심 기능

### 계층형 분석 대시보드 · Rework Δ 분해

11개 분석 뷰(Overview · Creation/Approval · **Maint Quality** · Setup Rework · Setup Lead Time · GCB Openings · Workload · Part Life/FTFR · Live Monitoring · Business Trips · Forecast Trend). 모든 지표는 임포트 직후 refresh 되는 **MV** 에서 조회한다.

| | |
|---|---|
| ![대시보드](assets/screenshots/02-dashboard.png) | ![Waterfall 분해](assets/screenshots/03-maint-quality-breakdown.png) |

시그니처 기능 **Rework Δ Attribution** — 두 기간의 변화량을 Waterfall(가법 분해) + Pareto(우선순위)로 표현하고, 막대 클릭으로 `Country → Branch → Model → Defect` 드릴다운한다. 악화(+)/개선(−)/합계(브랜드 퍼플)의 색 역할을 분리하고 `+/−`·`%p` 라벨로 이중 인코딩했다.

### myBOT — 사내 문서 기반 RAG 챗봇

![myBOT RAG 챗봇](assets/screenshots/04-mybot-chat.png)

SSE 스트리밍 답변 · CCB 문서 `vector(1024)` pgvector 유사도 검색 · 모든 화면 우하단 FAB 상주 · RAG 백엔드는 route handler 로 프록시(CORS·SSE 프레이밍 처리).

### Workspace — 운영 앱 (myVOC 외)

7개 앱 런처. 가장 성숙한 **myVOC(고객 미팅 관리)** 는 `국가 → Business Type → 고객사 → Customer Line` 캐스케이드 입력(`lu_voc_cascade` 실존 조합), 자료 첨부(Storage), 월별 캘린더·공휴일 연동, 분석 탭(추이·분포·히트맵·미결·후속 발생률)을 제공한다.

| | |
|---|---|
| ![Workspace 런처](assets/screenshots/06-workspace.png) | ![myVOC 캘린더 개요](assets/screenshots/08-myvoc-calendar.png) |

> 위 myVOC 캘린더의 고객사명·Fab 코드는 포트폴리오 공개용으로 **마스킹**(`Customer A~J` / `Fab-·Line-·Bay-·Site-`) 처리했다. 실제 앱은 SAP 룩업의 실 고객사명을 사용한다.

---

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| **프레임워크** | Next.js 15 (App Router, Turbopack) · React 19 · TypeScript 5 |
| **스타일 / UI** | Tailwind CSS v4 · shadcn/ui (Radix) · tw-animate-css · framer-motion · lucide-react |
| **상태 / 데이터** | TanStack Query v5 · Zustand · nuqs (URL 상태) · React Hook Form + Zod |
| **차트** | Apache ECharts 6 · Recharts · html-to-image (PNG 내보내기) |
| **백엔드 (BaaS, 셀프호스팅)** | **Supabase self-hosted** — PostgreSQL 16 (+ `pgvector` · `pg_trgm`) · PostgREST(auto REST) · GoTrue(Auth) · Storage · Studio |
| **인프라** | **Docker · Docker Compose** (사내 호스트 셀프호스팅) |
| **AI / RAG** | OpenAI SDK · pgvector 유사도 검색 · SSE 스트리밍 |
| **데이터 처리** | papaparse (CSV) · xlsx (Excel) · jstat · simple-statistics |
| **인터랙션** | @dnd-kit · react-grid-layout · TipTap 3 (리치 텍스트) |
| **유틸** | date-fns · es-toolkit · ts-pattern · axios |

**디자인 시스템** — 브랜드 퍼플 `#5F3ADD`, Plus Jakarta Sans(헤드라인) + Inter(본문), 8px 그리드, 소프트 라운딩·pill 버튼의 "editorial" 톤, 라이트/다크 테마.

---

## 프로젝트 구조

```text
myGLOBAL/
├── project/                      # ← 모든 소스·설정은 이 폴더에서 실행
│   ├── src/
│   │   ├── app/                  # Next.js 라우트 (App Router)
│   │   │   ├── (app)/            #   dashboard · workspace · strategy
│   │   │   ├── admin/            #   import · ccb-import · 마스터(worker/branch/…)
│   │   │   ├── aichat/           #   myBOT 챗봇
│   │   │   └── api/              #   route handlers (import · RAG 프록시 …)
│   │   ├── features/<name>/      # 기능별 격리 (components/hooks/lib/server/api.ts)
│   │   ├── components/ui/        # shadcn/ui 프리미티브
│   │   └── remote/ · lib/ · hooks/ · constants/
│   └── supabase/migrations/      # SQL 마이그레이션 (Studio 에서 적용)
├── doc/                          # 설계·스키마 문서 (SSOT)
│   └── db-schema.md · data_csv.md · prd-maintq.md · …
└── assets/screenshots/           # README 이미지
```

---

## 시작하기

> 모든 명령은 `project/` 안에서 실행. 패키지 매니저는 **npm** 고정.

```bash
cd project
npm install
npm run dev      # 개발 서버 (--turbopack)
npm run build    # 프로덕션 빌드
npm run lint     # ESLint 9
```

### 환경 변수 (`project/.env.local`)

```env
NEXT_PUBLIC_SUPABASE_URL=<self-hosted-supabase-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
OPENAI_API_KEY=<openai-key>        # myBOT RAG · CCB 임베딩
```

self-hosted Supabase 는 Docker Compose 로 기동하며, PostgREST 노출 스키마에 `raw,lookup` 을 추가해야 `.schema()` 호출이 동작한다. 마이그레이션 SQL 은 `supabase/migrations/` 에 작성 후 Studio SQL editor 에서 적용한다.

---

## 문서

| 문서 | 내용 |
|---|---|
| [`doc/db-schema.md`](doc/db-schema.md) | 전체 스키마 — D0/D1/D2, ERD, 키/제약, RPC, MV, 마이그레이션 이력 |
| [`doc/data_csv.md`](doc/data_csv.md) | 데이터 소스(SAP CSV) · T-code 매핑 · 업서트 키 · 룩업 추출 규칙 |
| [`doc/prd-maintq.md`](doc/prd-maintq.md) | Rework Δ 기여도 분해(Waterfall + Pareto) PRD |
| [`CLAUDE.md`](CLAUDE.md) | 아키텍처 규약 · Git Flow · 개발 규칙 |

---

<div align="center">

**myGLOBAL** · PSK Inc. GFP Team
_Self-hosted Supabase · Next.js 15 · React 19_

</div>
