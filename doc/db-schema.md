# myATHENA3 Database Schema

> 팀 공유 원격 Supabase(`192.168.21.132:55322`) 실제 스키마 기준. 행 수는 snapshot 값이며 환경마다 다를 수 있다.
> 갱신: 2026-06-24 (D0/D1/D2 계층 분류 반영, `sales_forecast_intl` 폐기·`content_hash` 식별 반영).

## 데이터 계층 (D0 / D1 / D2)

테이블을 **데이터 출처·생애주기** 기준 3계층으로 나눈다.

- **D0 — Raw 임포트 팩트**: SAP CSV 를 `/admin/import` 로 올리면 변환 없이 그대로 업서트되는 팩트 테이블. 사용자가 직접 수정하지 않는다(임포트가 곧 진실).
- **D1 — 임포트 파생 룩업(차원)**: 임포트 시 D0 CSV 의 코드/이름 컬럼에서 **자동 추출·업서트**되는 `lu_*` 룩업, 또는 임포트 훅으로 자동 적재되는 룩업. 코드↔명칭 차원.
- **D2 — 커스텀/비즈니스 테이블**: D1 룩업을 **참조·조회**하면서 앱/관리자 UI 의 비즈니스 로직으로 **CRUD** 하는 테이블. 임포트 대상이 아니다.

> **물리 스키마 분리 (2026-06-29)**: 이 논리 계층을 Postgres 스키마로 물리 분리했다.
> | 스키마 | 내용 | 쓰기 권한 |
> |--------|------|-----------|
> | `raw` | D0 팩트 6개 | **임포트 RPC(`SECURITY DEFINER`)만**. 역할(anon·authenticated·service_role)은 SELECT 만 |
> | `lookup` | D1 룩업 `lu_*` (`rename_rision_to_region` 후 23개; lu_rision 제외) | **임포트 RPC(`SECURITY DEFINER`)만**. 역할은 SELECT 만 |
> | `public` | D2 커스텀(`region` 포함) + MV + 시스템(import_logs·users 등) | 기존대로(커스텀은 CRUD) |
>
> **불변식**: *"임포트로는 쓰기·변경 가능 / 클라이언트는 읽기 전용"*. raw·lookup 에는 어떤 역할에도 INSERT/UPDATE/DELETE 를 부여하지 않고, 쓰기·변경(`ON CONFLICT DO UPDATE`)은 `SECURITY DEFINER` 임포트 RPC(owner=postgres)로만 통과한다 → 여러 명이 작업해도 D0/룩업을 실수로 못 바꾼다. **RPC 우회도 차단**: 쓰기/변경 RPC 의 EXECUTE 는 service_role(서버=임포트)에만, anon·authenticated 회수(`restrict_write_rpc_execute`).
>
> **앱 접근**: supabase-js 는 PostgREST 경유라, raw/lookup 테이블 읽기는 `supabase.schema('raw'|'lookup').from(...)` 로 호출한다(서버 코드 11곳). 교차 스키마 FK(D2→lookup, raw→lookup) 41개는 `SET SCHEMA` 가 자동 보존. MV 2개는 public 에 남고 OID 의존성으로 유효.
>
> ⚠️ **운영(동료) 적용 필수**: self-hosted PostgREST 노출 스키마에 `raw,lookup` 추가 후 rest 재시작(`PGRST_DB_SCHEMAS=public,storage,graphql_public,raw,lookup` 또는 Studio→API→Exposed schemas). 없으면 `.schema()` 호출이 404.

### D0 — Raw 임포트 팩트 (6) — CSV → upsert
| 테이블 | T-code | 업서트 키 | 비고 |
|--------|--------|-----------|------|
| `equipment` | ZCSR0010 | `equip_no` | 설비 마스터 |
| `service_orders` | ZCSR0070D(_INSTALL/_MAINT) | `order_no` | 오더 헤더(유니크) |
| `service_tasks` | ZCSR0140D | `content_hash` | 작업자×시간대 로그(작은 자연키 없음) |
| `part_usage` | ZCSR0100 | `content_hash` | 오더별 파트 다행 |
| `equipment_monthly_metrics` | ZCSR0150 | `(sap_equip_no, year_month, division)` NULLS NOT DISTINCT | unpivot |
| `sales_forecast_domestic` | ZSDR0040D | `(wo, production_lot, plan_version)` | 국내 FCST |

### D1 — 임포트 파생 룩업 (`lu_*` 23) — 차원
| 종류 | 테이블 |
|------|--------|
| 자동 추출(20) | `lu_countries` `lu_business_types` `lu_platforms` `lu_segments` `lu_models` `lu_customers` `lu_customer_lines` `lu_work_centers` `lu_sales_modes` `lu_act_types` `lu_cost_types` `lu_warranty_codes` `lu_priorities` `lu_defect_codes` `lu_cause_codes` `lu_order_types` `lu_task_codes` `lu_damage_codes` `lu_activity_codes` `lu_material_groups` |
| 임포트 훅 자동 적재 | `lu_personnel` (ZCSR0140D 임포트 시 작업자 자동 populate, 기존 행은 빈 값만 backfill) |
| cascade 조합 추출 | `lu_voc_cascade` (ZCSR0010 임포트 시 `country_code × business_type_code × customer_code` 실존 조합만 추출. code/name 쌍이 아닌 **복합키 조합** 룩업이라 별도 분류) |
| orphan(미사용) | `lu_wo_types` (0행 → 정리 대상) |

> (구) `lu_part_groups` 는 `service_orders.part_group_code` 제거와 함께 **2026-07-15 drop** — 실제로는 0행이었고 참조 의존성도 없었다.

> D1 룩업은 모두 `code` PK. 임포트 시 `on conflict (code) do update set name=…` 으로 명칭만 최신화되어 중복이 생기지 않는다.
>
> **불변식 — lu_* 는 "임포트 시에만 쓰기, 그 외 전부 읽기 전용"**: 앱/관리자 UI(model·worker·company·branch·myvoc·business-trips·holidays)는 lu_* 를 **`.select` 로만** 읽는다. 커스텀 기능이 들고 있는 자기 데이터는 별도 D2 테이블(`model_series`·`company_normalizations` 등)에 두고 lu_* 를 **이름값으로 느슨 참조**한다(FK 아님, lu_* 가 비어도 orphan 으로 생존). 따라서 lu_* 의 유일한 쓰기 경로는 임포트(추출 upsert RPC + `lu_personnel` 임포트 훅)뿐이다.

### D2 — 커스텀/비즈니스 테이블 — D1 룩업 참조 + CRUD
| 테이블 | 용도 / 관리 화면 | 참조 D1 룩업 |
|--------|------------------|--------------|
| `personnel`, `personnel_divisions` | 인력 마스터 (`/admin/worker`) | `lu_business_types`(부서) |
| `branches` | 브랜치 매핑 (`/admin/branch`) | `lu_countries` |
| `company_normalizations` | 회사명 정규화 매핑 | (lu_personnel 보조) |
| `voc_meetings`, `voc_meeting_attachments` | VOC 미팅 (Storage 첨부) | `lu_customers`·`lu_customer_lines`·`lu_countries`·`lu_business_types` |
| `ccb_documents` | CCB 지식베이스 (JSONL 임포트 + pgvector) | (loose 배열 매칭) |
| `holiday_countries`, `holiday_overrides`, `holiday_google_imports` | 글로벌 공휴일 (라이브러리 + DB 오버라이드) | `lu_countries` |

### 시스템 / 지원 · MV
| 구분 | 테이블 |
|------|--------|
| 시스템 | `users`(인증), `import_logs`(임포트 이력) |
| 머티리얼라이즈드 뷰 | `mv_equipment_monthly_summary`, `mv_maint_rework_monthly`, `mv_maint_rework_equipment` (임포트 후 자동 refresh) |

> **폐기 이력**: Strategy/CIP 인프라(테이블 15·MV `mv_cip_dashboard`·뷰 `v_action_queue*`)는 `20260522000001_drop_strategy_infra.sql` 에서 전량 drop. `sales_forecast_intl`(ZSDR0030D)은 `20260624000003` 에서 drop(미사용).
>
> ⚠️ **정리 후보 (orphan)**: `sla_definitions`(0행), `lu_wo_types`(0행), `get_cip_timeline()` / `get_or_create_rollout_for_cip()` 함수. (아래 "Orphan / 정리 대상" 참고)

## ER Diagram

```mermaid
erDiagram
    %% ============================================================
    %% D1 — 임포트 파생 룩업 (lu_* 23, Dimension)
    %% ============================================================
    lu_countries {
        text code PK
        text name_ko
        text name_en
    }
    lu_platforms {
        text code PK
        text name
    }
    lu_segments {
        text code PK
        text name
    }
    lu_models {
        text code PK
        text name
        text segment_code FK
        text platform_code FK
        text business_type_code FK
    }
    lu_customers {
        text code PK
        text name
        text country_code FK
    }
    lu_customer_lines {
        text code PK
        text name
        text customer_code FK
    }
    lu_work_centers {
        text code PK
        text name
        text plant
    }
    lu_business_types {
        text code PK
        text name
    }
    lu_act_types {
        text code PK
        text name
    }
    lu_cost_types {
        text code PK
        text name
    }
    lu_warranty_codes {
        text code PK
        text name
    }
    lu_priorities {
        text code PK
        text name
    }
    lu_order_types {
        text code PK
        text name
    }
    lu_sales_modes {
        text code PK
        text name
    }
    lu_defect_codes {
        text code PK
        text name
    }
    lu_cause_codes {
        text code PK
        text name
    }
    lu_damage_codes {
        text group_code
        text code PK
        text name
    }
    lu_activity_codes {
        text group_code
        text code PK
        text name
    }
    lu_material_groups {
        text code PK
        text name
    }
    lu_task_codes {
        text code PK
        text name
    }
    lu_wo_types {
        text code PK
        text name
    }
    lu_voc_cascade {
        text country_code PK "복합키"
        text business_type_code PK
        text customer_code PK
    }
    lu_personnel {
        text worker_id PK
        text name
        text company
        text company_code
    }

    %% Lookup hierarchy (실제 FK)
    lu_models }o--|| lu_segments : segment_code
    lu_models }o--|| lu_platforms : platform_code
    lu_models }o--|| lu_business_types : business_type_code
    lu_customers }o--|| lu_countries : country_code
    lu_customer_lines }o--|| lu_customers : customer_code

    %% ============================================================
    %% D0 — Raw 임포트 팩트 (CSV → upsert)
    %% ============================================================
    equipment {
        uuid id PK
        text equip_no UK "4,568 rows"
        text sap_equip_no
        text upper_equip_no
        text fsc
        boolean as_bom
        text wo
        text equip_id
        text plant
        text model_code FK
        text country_code FK
        text customer_code FK
        text customer_line_code FK
        text business_type_code FK
        text platform_code FK
        text segment_code FK
        text work_center_code FK
        text sales_mode_code FK
        text wo_type_code "no FK"
        date shipping_date
        date fab_in_date
        date sign_off_date
        date warranty_start
        date warranty_end
        text status
    }

    service_orders {
        uuid id PK
        text order_no UK "46,957 rows"
        text order_type_code FK
        text equip_no "logical"
        text model_code FK
        text country_code FK
        text customer_code FK
        text customer_line_code FK
        text business_type_code FK
        text act_type_code FK
        text cost_type_code FK
        text warranty_code FK
        text priority_code FK
        text work_center_code FK
        text defect_code "no FK"
        text cause_code "no FK"
        int total_task
        int total_working_time_min
        date work_start_date
        date work_end_date
    }

    service_tasks {
        uuid id PK
        text content_hash UK "md5, 266,240 rows"
        text order_no "logical"
        text task_no
        text task_code FK
        text worker_id "logical → personnel"
        date record_date
        text act_type_code FK
        text cost_type_code FK
        text warranty_code FK
        text priority_code FK
        text work_center_code FK
        text equip_no "denormalized"
        text model_code "denormalized"
        text country_code "denormalized"
        text customer_line_code "denormalized"
        int work_time_min
        int total_min
        int moving_time_min
    }

    part_usage {
        uuid id PK
        text content_hash UK "md5, 66,677 rows"
        text order_no "logical"
        text part_no
        text task_no
        text location_code
        date usage_date
        text part_path
        text material_group_new FK
        text equip_no "denormalized"
        text model_code "denormalized"
        text damage_code "no FK"
        text activity_code "no FK"
        int used_qty
        boolean is_return
    }

    equipment_monthly_metrics {
        uuid id PK
        text sap_equip_no "574,050 rows"
        text year_month
        text division
        numeric value
        text model_code "denormalized"
        text country_code "denormalized"
        text customer_line_code "denormalized"
    }

    sales_forecast_domestic {
        uuid id PK
        text production_lot "459 rows"
        text wo
        text plan_version
        text customer_code
        text customer_line_code
        text model_code
        text country_code
        date production_end_date
        int planned_qty
        date part_delivery_date
    }

    %% Core SAP FK relationships
    equipment }o--|| lu_models : model_code
    equipment }o--|| lu_countries : country_code
    equipment }o--|| lu_customers : customer_code
    equipment }o--|| lu_customer_lines : customer_line_code
    equipment }o--|| lu_business_types : business_type_code
    equipment }o--|| lu_platforms : platform_code
    equipment }o--|| lu_segments : segment_code
    equipment }o--|| lu_work_centers : work_center_code
    equipment }o--|| lu_sales_modes : sales_mode_code

    service_orders }o--|| lu_order_types : order_type_code
    service_orders }o--|| lu_countries : country_code
    service_orders }o--|| lu_business_types : business_type_code
    service_orders }o--|| lu_customers : customer_code
    service_orders }o--|| lu_customer_lines : customer_line_code
    service_orders }o--|| lu_models : model_code
    service_orders }o--|| lu_work_centers : work_center_code
    service_orders }o--|| lu_act_types : act_type_code
    service_orders }o--|| lu_cost_types : cost_type_code
    service_orders }o--|| lu_warranty_codes : warranty_code
    service_orders }o--|| lu_priorities : priority_code

    service_tasks }o--|| lu_task_codes : task_code
    service_tasks }o--|| lu_act_types : act_type_code
    service_tasks }o--|| lu_cost_types : cost_type_code
    service_tasks }o--|| lu_warranty_codes : warranty_code
    service_tasks }o--|| lu_priorities : priority_code
    service_tasks }o--|| lu_work_centers : work_center_code

    part_usage }o--|| lu_material_groups : material_group_new

    %% Logical links (no FK constraint)
    service_orders }o..|| equipment : "equip_no (logical)"
    service_tasks }o..|| service_orders : "order_no (logical)"
    part_usage }o..|| service_orders : "order_no (logical)"
    service_tasks }o..|| personnel : "worker_id (logical)"

    %% ============================================================
    %% D2 — 커스텀/비즈니스 (D1 룩업 참조 + CRUD)
    %% ============================================================
    personnel {
        bigint id PK
        text worker_id UK "5 rows"
        text name
        smallint engineer_level
        text company_code
        text company
        date hire_date
        date quit_date
        text country_code
        text subsidiary
        text branch
        text job
        text first_multi_model
        date first_multi_level_start
        text second_multi_model
        text third_multi_model
        text fourth_multi_model
        timestamptz created_at
        timestamptz updated_at
    }

    personnel_divisions {
        bigint personnel_id PK,FK
        text division_code PK,FK
        timestamptz created_at
    }

    branches {
        uuid id PK
        text customer_line_name "371 rows"
        text office
        text country_code FK
        timestamptz imported_at
        timestamptz updated_at
    }

    personnel_divisions }o--|| personnel : personnel_id
    personnel_divisions }o--|| lu_business_types : division_code
    branches }o--|| lu_countries : country_code

    %% ============================================================
    %% KNOWLEDGE BASE (CCB)
    %% ============================================================
    ccb_documents {
        uuid id PK
        text ccb_no UK
        text title
        text content
        text summary
        text[] target_model
        text[] target_module
        text[] target_part_group
        text[] country_codes
        text solution_type
        boolean verified
        vector embedding "1024 dim (pgvector)"
        text old_part_no
        text new_part_no
        text source
    }

    %% ============================================================
    %% VOC (고객 미팅)
    %% ============================================================
    voc_meetings {
        uuid id PK
        text title "3 rows"
        date meeting_date
        text business_type_code FK
        text customer_code FK
        text customer_line_code FK
        text country_code FK
        text meeting_type
        text status "enum 예정/완료/Completed/Follow-up/Cancelled"
        uuid series_id "self group, no FK"
        date next_meeting_date
        timestamptz created_at
        timestamptz updated_at
    }

    voc_meeting_attachments {
        uuid id PK
        uuid meeting_id FK
        text stage "enum pre/result"
        text file_name
        text file_path "storage: voc-attachments"
        bigint file_size
        text mime_type
    }

    voc_meetings }o--|| lu_business_types : business_type_code
    voc_meetings }o--|| lu_customers : customer_code
    voc_meetings }o--|| lu_customer_lines : customer_line_code
    voc_meetings }o--|| lu_countries : country_code
    voc_meeting_attachments }o--|| voc_meetings : meeting_id

    %% ============================================================
    %% SYSTEM / SUPPORT
    %% ============================================================
    users {
        text id PK
        text name
        text email
        text role
        text country_code
        text work_center_code
        boolean is_active
    }

    import_logs {
        uuid id PK
        text tcode
        text file_name
        int row_count
        int success_count
        int error_count
        jsonb errors
        text status "completed/failed"
        timestamptz started_at
        timestamptz completed_at
    }
```

## Key Constraints

### Primary / Unique keys
- `equipment` — UK `equip_no`
- `service_orders` — UK `order_no`
- `service_tasks` — UK `content_hash` (전 업무컬럼 md5, `service_task_content_hash()`)
- `part_usage` — UK `content_hash` (전 업무컬럼 md5, `part_usage_content_hash()`)
- `equipment_monthly_metrics` — UK `(sap_equip_no, year_month, division)` **NULLS NOT DISTINCT**
- `personnel` — UK `worker_id`
- `personnel_divisions` — PK 복합 `(personnel_id, division_code)`
- `ccb_documents` — UK `ccb_no`

이 UK 들이 임포트 RPC 의 `ON CONFLICT` 업서트 키로 사용된다.

> **`service_tasks` / `part_usage` 의 content_hash 식별 (2026-06-24)**: 두 테이블은 같은 오더에 작업자×시간대 / 파트별로 여러 행이 정상이고, `record_date` 등 후보 키에 NULL 이 섞여(특히 `service_tasks.record_date` 100% NULL) 작은 자연키로 행을 유일하게 구별할 수 없다. 그래서 행 전체 업무컬럼(메타 `id`/`imported_at`/`updated_at`/`content_hash` 제외)을 결정적으로 정규화한 `md5` 를 `content_hash` 평컬럼에 저장하고 유니크 인덱스를 건다. RPC 는 `ON CONFLICT(content_hash) DO NOTHING` → **완전 동일 행 재임포트 시 0건(멱등)**, 같은 슬롯의 서로 다른 행은 모두 보존. 나머지 자연키 테이블은 `DO UPDATE … WHERE 대상 IS DISTINCT FROM excluded` no-op 가드로 변경분만 UPDATE 한다.

### 참조 무결성 동작
- `branches.country_code`, `voc_meetings.*_code` → lu_* : `ON UPDATE CASCADE ON DELETE SET NULL` (룩업에 없는 코드 허용)
- `personnel_divisions.division_code` → `lu_business_types` : `ON UPDATE CASCADE ON DELETE RESTRICT`
- `personnel_divisions.personnel_id` → `personnel` : `ON DELETE CASCADE`
- `voc_meeting_attachments.meeting_id` → `voc_meetings` : `ON DELETE CASCADE`
- 그 외 코어 FK(`equipment`, `service_orders`, `service_tasks`, `part_usage`)는 기본 동작(NO ACTION).

### Generated column
- 없음. (`service_orders.part_group_code` = `right(title_sort, 2)` 는 **2026-07-15 제거** — 아래 "커스텀 파생 컬럼 제거" 참고.)

### Denormalization
`service_tasks` / `part_usage` / `equipment_monthly_metrics` 는 분석 성능을 위해 `model_code`·`country_code`·`customer_line_code` 등을 **비정규화**해서 들고 있다(해당 컬럼엔 FK 없음). 코어 조인 키(`order_no`, `equip_no`, `sap_equip_no`)도 FK 없는 **논리적 링크**다 — 임포트 순서·시점 차이로 인한 적재 실패를 피하기 위함.

## Materialized Views

```mermaid
flowchart LR
    SO[service_orders] --> MV2[mv_equipment_monthly_summary]
    SO --> MV3[mv_maint_rework_monthly]
    SO --> MV4[mv_maint_rework_equipment]
    EQ[equipment] --> MV2

    MV2 --- D2["equip_no + month
    total_calls, rework_calls, avg_work_time
    (21,908 rows)"]
    MV3 --- D3["ZCS1(maint)만 · month × 필터 디멘전 11
    order/rework(1st·2nd·3rd)_cnt, work_min
    (23,479 rows)"]
    MV4 --- D4["ZCS1(maint)만 · equip_no × month
    만성설비 분석용 (19,286 rows)"]
```

- `refresh_all_materialized_views()` 가 MV 3개를 순차 refresh 하며, 모든 SAP 임포트의 마지막 단계에서 호출된다.
- (구) `mv_monthly_part_stats` 는 `part_group_code` 제거와 함께 drop(2026-07-15) — 존재 이유가 파트군 집계였고 앱 참조가 없었다.
- **리워크 판별 단일 정의 = `maint_is_rework(priority_code)`** (`'6'`=1st/`'7'`=2nd/`'8'`=3rd, `'5'`=Normal). (구) `service_orders.rework` boolean 은 전 행 NULL/false 라 2026-07-07 에 사용 중단됐고 2026-07-15 에 컬럼 자체가 제거됐다.
- (구) `mv_cip_dashboard` 는 Strategy 폐기와 함께 drop 됨.

## RPC Functions

### 임포트 업서트 (chunk = 2,000 / CCB = 200)
| RPC | 대상 |
|-----|------|
| `upsert_equipment_batch(jsonb)` | equipment |
| `upsert_service_orders_batch(jsonb)` | service_orders |
| `upsert_service_tasks_batch(jsonb)` | service_tasks |
| `upsert_part_usage_batch(jsonb)` | part_usage |
| `upsert_equipment_monthly_metrics_batch(jsonb)` | equipment_monthly_metrics |
| `upsert_sales_forecast_domestic_batch(jsonb)` | sales_forecast_domestic |
| `upsert_branches_batch(jsonb)` | branches |
| `upsert_ccb_documents_batch(jsonb)` | ccb_documents |

### 룩업 업서트
`upsert_lookup_batch(p_table, p_rows)`, `upsert_lookup_with_group_batch(p_table, p_rows)`,
`upsert_lookup_countries_batch`, `upsert_lookup_customers_batch`, `upsert_lookup_customer_lines_batch`,
`upsert_lookup_models_batch`, `upsert_lookup_work_centers_batch`.

### 스냅샷 동기화 (삭제)
| RPC | 용도 |
|-----|------|
| `sync_equipment_monthly_metrics(p_sap_equip_nos text[], p_year_months text[])` | **ZCSR0150 전용**. 업서트 직후 임포트가 호출해, `p_year_months` 범위 안에서 CSV(`p_sap_equip_nos`)에 없는 설비의 행을 삭제한다. `{deleted_count, deleted_equips}` 반환. CSV 가 다루지 않는 월은 보존(롤링 윈도우 대비). 빈 배열이면 예외. EXECUTE=service_role. |

> 업서트 계열 RPC 는 **DELETE 를 하지 않는다**. 그래서 SAP 추출에서 빠진 엔티티의 행이 계속 남는데, "매월 전체" 성격인 `equipment_monthly_metrics` 만 이 RPC 로 동기화한다. 다른 팩트(`service_orders` 등)는 누적 이력이라 삭제하면 안 된다.

### VOC 캐스케이드 드롭다운
`get_voc_countries()`, `get_voc_business_types(p_country_code)`,
`get_voc_customers(p_country_code, p_business_type_code)`,
`get_voc_customer_lines(p_country_code, p_business_type_code, p_customer_code)` (+ 1-인자 오버로드).

- **백킹 테이블 = `lookup.lu_voc_cascade`** (255행 · country 10 × business_type 7 × customer 178 의 **실존 조합만**). 앞 단계 선택값으로 다음 드롭다운을 좁히는 myVOC 필터가 이 조합을 그대로 따른다 — 예: KR → 사업유형 7개 → (KR,DS) → 고객 13개.
- ZCSR0010(설비마스터) 임포트의 `cascadeExtractions` 가 `upsert_voc_cascade_batch` 로 채운다. 원래 `raw.equipment` 를 직접 조회하던 것을 `lookup` 단독으로 떼어낸 구조(`20260630000001_lu_voc_cascade.sql`) — 클라이언트가 raw 를 안 봐도 되게 하기 위함.
- 호출부: `features/myvoc/server/lookups.ts`.

### CCB 검색
`search_ccb_by_embedding(p_query_embedding vector, ...)`, `mark_ccb_embedding_dirty(p_ccb_id)`.

### Maint Quality 대시보드 (읽기 전용, EXECUTE=service_role만 — BFF 경유)
| RPC | 용도 |
|-----|------|
| `get_maint_rework_agg(p_bucket, p_group_by, p_filters jsonb, p_date_from, p_date_to)` | `mv_maint_rework_monthly` 동적 집계. bucket=`month`/`total`, group_by 는 필터 디멘전 11개 화이트리스트, filters=`{"country_code":["KR"],...}`. 응답 ≤ 그룹 수(수십 행), ~5ms |
| `get_maint_rework_equipment(p_filters, p_date_from, p_date_to, p_limit)` | 만성(반복) 리워크 설비 랭킹 (`mv_maint_rework_equipment` 재집계, rework>0, 상한 500) |
| `get_maint_rework_contribution(p_path text[], p_filters jsonb, p_p0_from, p_p0_to, p_p1_from, p_p1_to)` | **Detail 탭 기여도 분해**(PRD `doc/prd-maintq.md`). 두 기간 Δ%p 를 `country_code→branch→model_code→defect_code` 4계층 가법 분해, 요청 path 의 직계 자식만 반환(lazy). 분모=order 수(rate=rework_cnt/order_cnt, 기존 rework_rate 와 동일). weight=전역 order 비중 → 자식 기여 합=부모 기여, 최상위 Σ=Δ_total(불변식). `mv_maint_rework_monthly` |

### 시스템
`refresh_all_materialized_views()`, `update_updated_at()` (트리거),
`normalize_model_code(text)` (immutable; 모델코드 앞자리 0 제거 — `upsert_lookup_models_batch` 와 임포트가 사용),
`reset_import_data()` (D0 팩트 6개 + `import_logs` TRUNCATE → MV refresh. **lu_*/D2 는 보존**. 임포트 반복 테스트용. `/admin/import` 의 "데이터 초기화" 버튼이 호출).

> **`reset_import_data()` 범위**: 비움 = D0 팩트(`equipment`·`service_orders`·`service_tasks`·`part_usage`·`equipment_monthly_metrics`·`sales_forecast_domestic`) + `import_logs`. 보존 = lu_* 룩업 전부 + D2 커스텀(personnel/branches/voc/model_series/company_normalizations/ccb). MV 2개는 truncate 대상이 아니라 refresh 로 빈 D0 와 동기화된다(파생 캐시이므로). 룩업을 안 지우는 이유: ①차원 보존 ②D2 FK 참조(personnel_divisions=RESTRICT, branches/voc=SET NULL) 손상 방지 ③다음 임포트가 `ON CONFLICT DO UPDATE` 로 바뀐 값만 멱등 갱신.

## Orphan / 정리 대상

Strategy/CIP 폐기 후 남은 잔재. 다음 마이그레이션에서 정리 권장:

| 객체 | 종류 | 상태 |
|------|------|------|
| `sla_definitions` | 테이블 (0행) | 앱 코드 참조 없음. Strategy 잔재. |
| `lu_wo_types` | 테이블 (0행) | `equipment.wo_type_code` 에 FK 없음, 임포트 추출도 안 함 → 사실상 미사용. |
| `get_cip_timeline(uuid)` | 함수 | 본문이 drop된 `cip_stage_history` 참조 → 호출 시 에러. |
| `get_or_create_rollout_for_cip(uuid)` | 함수 | 본문이 drop된 `cip_items` 참조 → 호출 시 에러. |

> `drop_strategy_infra` 가 `get_cip_timeline(text)` / `get_or_create_rollout_for_cip(text)` 시그니처만 drop 했고, 실제 배포된 `(uuid)` 오버로드가 남아 있어 발생한 누락이다.

## Data Flow (SAP Import)

`/admin/import` UI → `POST /api/import` (SSE 스트리밍). 파이프라인: PapaParse(BOM/NBSP 정리) → 룩업 추출·업서트 → transform(+ ZCSR0150 은 unpivot) → 2,000행 청크 업서트(청크 실패 시 행 단위 재시도) → MV refresh → `import_logs` 기록.

```mermaid
flowchart TD
    subgraph SAP["SAP CSV (8 T-codes)"]
        F1[ZCSR0010]
        F2[ZCSR0070D_INSTALL]
        F3[ZCSR0070D]
        F4[ZCSR0140D]
        F5[ZCSR0100]
        F6[ZCSR0150]
        F9[ZSDR0040D]
    end

    subgraph DB["PostgreSQL (Supabase)"]
        T1[equipment 4,568]
        T2[service_orders 46,957]
        T3[service_tasks 266,240]
        T4[part_usage 66,677]
        T5[equipment_monthly_metrics 574,050]
        T8[sales_forecast_domestic 1,104]
        LU[22 Lookup Tables]
    end

    subgraph ADMIN["Admin UI (SAP 임포트 아님)"]
        AT1[branches 371 — /admin/branch]
        AT2[personnel 5 — /admin/worker]
    end

    subgraph KB["Knowledge Base"]
        CCB[ccb_documents — JSONL 임포트 /api/admin/import-ccb]
    end

    F1 --> T1
    F2 --> T2
    F3 --> T2
    F4 --> T3
    F5 --> T4
    F6 --> T5
    F9 --> T8
    F1 -. lookup 추출 .-> LU
    F2 -. lookup 추출 .-> LU
```

전 T-code별 컬럼 매핑·룩업 추출·업데이트 주기는 [`data_csv.md`](./data_csv.md) 참고.

## Recent migrations

- **2026-07-16** `emm_full_snapshot_sync` — `equipment_monthly_metrics`(ZCSR0150)를 **전체 스냅샷 동기화**로 전환. 업서트가 INSERT/UPDATE 만 하고 DELETE 를 안 해서, SAP 추출에서 빠진 설비의 행이 영구히 남아 대시보드에 유령 가동시간으로 잡히던 문제. ①유령 설비 **33대·4,950행 일회성 제거**(CSV·설비마스터 양쪽에 없음) ②`sync_equipment_monthly_metrics(p_sap_equip_nos, p_year_months)` RPC 추가 — 임포트가 업서트 직후 호출해 CSV 에 없는 설비를 삭제(EXECUTE=service_role). **삭제 범위는 CSV 에 포함된 월로 한정**(롤링 윈도우 추출로 바뀌어도 과거 이력 보존), 빈 배열이면 예외로 전 행 삭제 방지, **임포트 에러 1건이라도 있으면 동기화 스킵**(부분 적재 상태에서 삭제 금지). 검증: 적용 후 DB 718,380행 = CSV 718,380행 정확히 일치, 재실행 시 `deleted_count: 0`(멱등).

- **2026-07-15** `drop_service_orders_custom_cols` (+`rpcs_after_custom_col_drop`, `get_maint_rework_contribution_whitelist`) — SAP ZCSR0070D_MAINT 추출 정책 변경(CSV 가 `Plant` 에서 끝남, 이후 13개 컬럼 삭제)에 맞춰 **D0 커스텀 파생 컬럼 12개 제거**: `rework`·`rework_check`·`year`·`month`·`title_true_false`·`position`·`part_name`·`work_type`·`title_sort`·`module`·`chamber` + 생성컬럼 `part_group_code`. 이들은 `order_title` 파싱·priority 판정으로 만든 커스텀 값이라 D0 성격이 아니며, 필요해지면 D1/D2/MV 로 재구축한다. 근거: `rework` 전 행 false, `rework_check` 는 `maint_is_rework(priority_code)` 와 불일치 0건, 나머지 9개는 앱 참조 0건. 연쇄: `mv_maint_rework_monthly` 디멘전 15→12 재생성(35,230→23,479행), `mv_monthly_part_stats` drop(앱 참조 0), `mv_equipment_monthly_summary` 에서 `affected_modules` 제거, `lookup.lu_part_groups` drop(0행·의존성 0), 인덱스 6개 자동 삭제, RPC 화이트리스트 14→11(`get_maint_rework_agg`/`get_maint_rework_contribution`), `upsert_service_orders_batch` 컬럼 목록 정리, `refresh_all_materialized_views()` 3-MV 재정의. 대시보드 영향은 필터 3개·Drivers 파레토 2개·Explorer 칩 3개·Raw Data Module 열 1개 제거뿐(Heatmap·Chronic·Detail 기여도·Overview 무영향). CSV 의 `Create`/`Approval` 은 애초에 미매핑이라 DB 영향 없음.
- **2026-07-07** `v_branch_map` — customer_line→branch 매핑을 공용 뷰 `v_branch_map`(customer_line_code → office, distinct on 1:1)으로 승격하고 maint rework MV 2개가 이 뷰를 참조하도록 재생성(수치 동일). 이후 다른 인덱스 MV 는 `left join v_branch_map` 한 줄로 브랜치 디멘전 재사용.
- **2026-07-07** `mv_maint_rework_branch` — MV 2개에 `branch` 디멘전 추가(브랜치 전용 lu_* 없음 → `lu_customer_lines.name = branches.customer_line_name` 조인으로 `branches.office` 비정규화, distinct on 으로 1:1 강제, maint order 98% 커버). RPC 화이트리스트에 'branch' 추가. raw 에 branch 컬럼이 없어 오더 목록(BFF listOrders)은 branch → customer_line_code 목록으로 번역 후 조회.
- **2026-07-07** `mv_maint_rework` — Maint Quality 대시보드용 인프라. ①`maint_is_rework(text)` 리워크 판별 단일 정의(priority 6/7/8) ②`mv_maint_rework_monthly`(ZCS1 · month × 디멘전 13 · 가산 측정값) ③`mv_maint_rework_equipment`(equip_no × month) ④읽기 RPC `get_maint_rework_agg`/`get_maint_rework_equipment`(화이트리스트 동적 SQL, EXECUTE=service_role) ⑤기존 MV 2개의 `rework = true` 버그(전 행 NULL → count 항상 0)를 priority 기반으로 수정 ⑥`refresh_all_materialized_views()` 4-MV 재정의.
- **2026-06-29** `rename_rision_to_region` — `lu_rision`(임포트 파생 아님·관리자 수기 관리) 를 `lookup` 에서 빼 `public.region` 으로 이동·개명(컬럼 `rision`→`region` 등). `branches.rision`→`branches.region`. region 은 D2 public 쓰기가능(service_role). 앱 branch 기능 코드 전부 `rision`→`region`. (lu_rision 은 정의 마이그레이션 없이 Studio 생성 → DO 블록으로 존재 시 이동·없으면 생성.)
- **2026-06-29** `restrict_write_rpc_execute` — 쓰기/변경 RPC(`upsert_*_batch`·`reset_import_data`·`refresh_all_materialized_views`·`mark_ccb_embedding_dirty` 18개) EXECUTE 를 anon·authenticated 에서 회수, service_role 만 부여. 이유: SECURITY DEFINER RPC 가 클라이언트 read-only 불변식을 REST 로 우회하는 구멍 차단. 앱 임포트/초기화는 BFF(service_role)라 그대로 동작.
- **2026-06-29** `postgrest_expose_raw_lookup` — `alter role authenticator set pgrst.db_schemas='public, graphql_public, raw, lookup'` + `notify pgrst,'reload config'`·`'reload schema'`. supabase-js `.schema('raw'|'lookup')` 가 REST 로 동작하게. (없으면 PGRST106/205.)
- **2026-06-29** `schema_split` (1/2 `move_and_grants`, 2/2 `function_search_path`) — 논리 계층 D0/D1/D2 를 물리 스키마로 분리. D0 6개→`raw`, `lu_*` 24개→`lookup`(`ALTER TABLE SET SCHEMA`, FK·인덱스·트리거·MV 의존성 보존). raw·lookup 는 역할에게 **읽기 전용**(insert/update/delete revoke + select grant + default privileges), 쓰기는 임포트 RPC 를 `SECURITY DEFINER`+`search_path=public,raw,lookup` 로 통과. 앱 서버 `.from()` 11곳을 `.schema('raw'|'lookup')` 로 수정. **운영**: PostgREST 노출 스키마에 `raw,lookup` 추가 필요.
- **2026-06-29** `reset_import_data` — D0 임포트 데이터 초기화 RPC `reset_import_data()` 신설. D0 팩트 6개 + `import_logs` 만 TRUNCATE 후 MV refresh, lu_*/D2 는 보존. `/admin/import` "데이터 초기화" 버튼(BFF `POST /api/import/reset` → `features/import/server/reset.ts`). 임포트 기능 반복 테스트/최적화용. lu_* 읽기전용 불변식을 코드/문서에 명문화.
- **2026-06-25** `lu_models_zero_padding_dedup` — SAP T-code 별 모델코드 제로패딩 불일치(`033` vs `33`)로 생긴 `lu_models` 유령중복 42쌍 정리. 정규 형태 = **앞자리 0 제거**(`normalize_model_code(text)` 헬퍼 신설). 패딩 쌍둥이 분류값을 정규 행으로 백필 → `model_code` 보유 6개 테이블 전부 정규화 → 고아 패딩 행 삭제. `upsert_lookup_models_batch` 가 `code` 를 항상 정규화 저장하도록 하드닝(임포트 측 `route.ts` 도 파싱 직후 strip — 이중 방어, 중복 재발 차단).
- **2026-06-24** `content_hash_dedup` / `natural_key_noop_guards` / `drop_sales_forecast_intl` — 임포트 중복 적재 해결. `service_tasks`·`part_usage` 를 `content_hash`(전 업무컬럼 md5) 식별로 전환(기존 중복 정리·`ON CONFLICT(content_hash) DO NOTHING`). 자연키 테이블은 `DO UPDATE … WHERE IS DISTINCT FROM` no-op 가드로 멱등화, `equipment_monthly_metrics` 인덱스 `NULLS NOT DISTINCT`. 미사용 `sales_forecast_intl`(ZSDR0030D) 테이블·RPC·임포트 탭 제거.
- **2026-06-23** `create_lu_personnel` / `lu_personnel_import_hook` / `holidays` — `lu_personnel` d1 룩업 추가, `upsert_service_tasks_batch` 에 작업자 자동 적재 훅. 글로벌 공휴일 관리.
- **2026-05-19** `add_branch_id_phase1~3` — (이후 Strategy 폐기로 관련 컬럼/뷰 일부 정리됨)
- **2026-05-20** `drop_employees_table` — `employees` + `upsert_employees_batch` 폐기. `personnel` + `/admin/worker` 가 대체. BRANCH 임포트도 제거(`/admin/branch` 로 관리).
- **2026-05-21** `lu_models_business_type_fk` — `lu_models.business_type_code → lu_business_types` FK + 임포트 추출 추가.
- **2026-05-22** `branches_country_code_fk` — `branches.country_code → lu_countries` FK(ON DELETE SET NULL). admin/branch 폼 Select 드롭다운화.
- **2026-05-22** `drop_strategy_infra` — Strategy/CIP 인프라 전량 폐기(테이블 15·MV 1·뷰 2·함수 7). 공유 인프라·CCB 유지. `refresh_all_materialized_views()` 재정의.
- **2026-05-22** `personnel_divisions` — `personnel_divisions(personnel_id, division_code)` 신규(N:M). `personnel.division` 컬럼 DROP. admin/worker 폼 MultiSelect 화.
- **2026-05-23** `voc_meetings` — `voc_meetings` + `voc_meeting_attachments` + `voc-attachments` Storage 버킷/정책. myVOC 미팅 관리 통합.
- **2026-05-23** `voc_equipment_cascade_rpcs` — `get_voc_*` 캐스케이드 드롭다운 RPC 추가.
</content>
</invoke>
