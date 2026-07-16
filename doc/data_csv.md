# 데이터 소스 (SAP CSV / 임포트) 레퍼런스

myATHENA3 의 데이터 적재 소스 정리. SAP `mySERVICE` 에서 추출한 CSV 를 `/admin/import` 화면에서 업로드하면 `POST /api/import` 가 파싱·변환·업서트한다. 일부 마스터는 SAP 가 아닌 관리자 UI 로 직접 관리한다.

- 코드 매핑(헤더 ↔ 컬럼)·룩업 추출 규칙: `project/src/features/import/lib/tcode-config.ts`
- 임포트 실행 로직: `project/src/app/api/import/route.ts` (SSE, 청크 2,000행)
- 스키마 전체: [`db-schema.md`](./db-schema.md)
- 원본 CSV 위치(로컬): `C:\Users\224070\Desktop\myATHENA3\Database\SAP\`

## SAP 임포트 대상 (8 T-code)

임포트 순서(`TCODE_IMPORT_ORDER`)대로. **룩업이 먼저 채워져야** 코어 테이블 FK 가 맞으므로 순서 중요.

| # | CSV 파일 | T-code key | 설명 | 대상 테이블 | 업데이트 주기 |
|---|----------|-----------|------|-------------|---------------|
| 1 | `ZCSR0010.csv` | `ZCSR0010` | 설비 마스터 — 설비 전체 현황 | `equipment` | 매월 **전체** 추출 |
| 2 | `ZCSR0070D_INSTALL.csv` | `ZCSR0070D_INSTALL` | 셋업/설치 오더 | `service_orders` | 매월 **전체**. PSK·PSKH 따로 추출 후 머지 |
| 3 | `ZCSR0070D_MAINT.csv` | `ZCSR0070D` | 정비(메인트) 오더 | `service_orders` | 과거 **1개월** |
| 4 | `ZCSR0140D.csv` | `ZCSR0140D` | 작업 이력 — 태스크별 작업자 로그 | `service_tasks` | 최신 월 |
| 5 | `ZCSR0100.csv` | `ZCSR0100` | 오더 내 파트 교체/사용 이력 | `part_usage` | 과거 **3개월** |
| 6 | `ZCSR0150.csv` | `ZCSR0150` | 설비 월별 가동 정보 | `equipment_monthly_metrics` | 매월 **전체** |
| 8 | `ZSDR0040D.csv` | `ZSDR0040D` | 국내 FCST (롤링) | `sales_forecast_domestic` | 매달 |

### 주의 포인트

- **②③ 둘 다 `service_orders` 로 적재**된다. 셋업오더(`ZCSR0070D_INSTALL`)와 정비오더(`ZCSR0070D_MAINT`)는 CSV 헤더 구성이 달라 별도 T-code 설정을 쓰지만 같은 테이블·같은 `upsert_service_orders_batch` RPC 로 `order_no` 업서트된다.
- **③ 커스텀 파생 컬럼 삭제(2026-07-15, 정책 변경)**: `ZCSR0070D_MAINT.csv` 헤더가 이제 **`Plant` 에서 끝난다**. 이전에 `Plant` 뒤에 있던 13개(`Rework`·`Year`·`Month`·`Title Sort`·`True/False`·`Module`·`Chamber`·`Position`·`Part Name`·`Work type`·`Rework Check`·`Create`·`Approval`)는 SAP 쪽에서 `Order Title` 파싱·우선순위 판정으로 만들던 **커스텀 값**이라 D0(raw 팩트) 성격이 아니어서 임포트 대상에서 제외했고, DB 컬럼도 함께 제거했다(마이그레이션 `20260715000001~3`). 필요해지면 D1 룩업/D2/MV 로 재구축한다.
  - `Create`/`Approval` 은 원래부터 `csvHeaderMap` 에 없어 임포트되지 않았다. **`Create At`/`Approval Date`(= `created_at`/`approval_date`)는 새 CSV 에도 그대로 있으므로 유지**된다 — 이름이 비슷하니 혼동 주의.
  - 임포트 파이프라인엔 **헤더 검증이 없다**. 매핑이 CSV 가 아니라 T-code 설정 기준으로 돌기 때문에, 설정에 남아 있는 헤더가 CSV 에 없으면 에러 없이 **조용히 NULL 로 적재**된다. 그래서 CSV 스펙이 바뀌면 `tcode-config.ts` 를 반드시 같이 고쳐야 한다.
- **⑥ `ZCSR0150` 은 unpivot 임포트**다. CSV 의 월별 컬럼(`202401`, `202402`, … 6자리)을 행으로 펼쳐 `(sap_equip_no, year_month, division)` 단위로 적재한다.
- **⑥ `ZCSR0150` 은 유일한 "전체 교체(스냅샷)" T-code**다(2026-07-16~). CSV 가 **그 시점의 전부**로 취급되어, 업서트 후 **CSV 에 없는 설비의 행을 삭제**한다(`sync_equipment_monthly_metrics` RPC). 반드시 **매번 최신 "전체" 추출로 교체**해야 하며, 일부만 추출한 파일을 올리면 나머지 설비 데이터가 지워진다. 임포트 화면에 `전체 교체` 뱃지와 경고를 띄운다.
  - **삭제 범위는 CSV 에 포함된 월로만 한정**한다. "CSV 에 없으면 전부 삭제" 로 만들면 추출이 롤링 윈도우로 바뀌는 순간(예: `202401` 이 빠지고 `202607` 이 들어옴) 과거 이력이 통째로 날아간다.
  - **에러가 1건이라도 나면 동기화를 건너뛴다.** 부분 적재 상태에서 삭제하면 멀쩡한 데이터가 지워진다.
  - 배경: 업서트가 INSERT/UPDATE 만 하고 DELETE 를 안 해서, SAP 에서 빠진 설비 **33대·4,950행**이 유령으로 쌓여 있었다(2026-07-16 실측, `20260716000001` 에서 일회성 제거). 이 33대는 `ZCSR0010` 설비마스터에도 없어 SAP 에서 정리된 설비로 판단했다.
- **룩업 자동 추출**: ①②③④⑤ 임포트 시 CSV 안의 코드/이름 컬럼에서 `lu_*` 룩업(국가·고객·모델·사업유형·작업센터·코스트/액트/워런티/우선순위·결함/원인·자재그룹 등)을 추출해 함께 업서트한다. ⑥⑦⑧ 은 룩업 추출 없음.
- **스키마 분리(2026-06-29)**: D0 팩트는 `raw` 스키마, `lu_*` 룩업은 `lookup` 스키마에 있다. 둘 다 **역할에겐 읽기 전용**이고, 임포트의 업서트 RPC(`SECURITY DEFINER`)만 쓰기·변경한다. 즉 "임포트로는 쓰기/변경, 클라이언트는 읽기만"이 DB 권한으로 강제된다. 상세는 [`db-schema.md`](./db-schema.md)의 물리 스키마 분리 표 참고.
- **모델코드 정규화(중복 방지 키)**: SAP T-code 별로 같은 모델을 다른 제로패딩으로 내보낸다(설비마스터 `033` vs 서비스오더 `33`). 임포트는 파싱 직후 `model_code` 로 매핑되는 모든 컬럼 + `lu_models` 추출의 `Model` 컬럼에서 **앞자리 0을 제거**(`stripLeadingZeros`)해 한 코드로 통일한 뒤 적재한다. DB 측에서도 `upsert_lookup_models_batch` 가 `normalize_model_code()` 로 한 번 더 정규화하므로 `033` 이 직접 들어와도 `33` 과 병합된다. 따라서 `lu_models` 의 사실상 식별 단위는 **정규화된 `code`(= 모델당 1행)** 이다.
- 모든 임포트 끝에 머티리얼라이즈드 뷰(`mv_equipment_monthly_summary`, `mv_maint_rework_monthly`, `mv_maint_rework_equipment`)를 자동 refresh 하고 `import_logs` 에 결과를 남긴다.

### 데이터 초기화 (reset)

`/admin/import` 의 **"데이터 초기화"** 버튼 → `POST /api/import/reset` → `reset_import_data()` RPC.

- **비움**: D0 팩트 6개(`equipment`·`service_orders`·`service_tasks`·`part_usage`·`equipment_monthly_metrics`·`sales_forecast_domestic`) + `import_logs`. (= 임포트가 채우는 데이터 전부)
- **보존**: D1 룩업(`lu_*`) 전부 + D2 커스텀(personnel/branches/voc/model_series/company_normalizations/ccb).
- MV 2개는 truncate 가 아니라 refresh 로 빈 D0 와 동기화(파생 캐시).
- 룩업은 D0 가 비어도 그대로 남고, **다음 임포트 때 바뀐 명칭만** `ON CONFLICT DO UPDATE` 로 자동 갱신된다. 룩업을 안 지우는 이유는 차원 보존 + D2 의 FK 참조(personnel_divisions=RESTRICT, branches/voc=SET NULL) 손상 방지.
- 용도: 임포트 로직을 반복 임포트/초기화하며 최적화·검증할 때 깨끗한 D0 상태로 되돌리기.

## 관리자 UI 로 관리 (SAP 임포트 아님)

| 소스 | 대상 테이블 | 관리 화면 | 비고 |
|------|-------------|-----------|------|
| `branch.csv` (참고용) | `branches` | `/admin/branch` | 브랜치가 수시로 추가되므로 UI 에서 CRUD. `country_code` 는 `lu_countries` Select. |
| `ZCSR0210.csv` (참고용) | `personnel` + `personnel_divisions` | `/admin/worker` | 인력 정보 UI CRUD. 부서(division)는 `lu_business_types` 다중 선택. (구) `employees` 임포트·`ZCSR0210` 자동 적재는 폐기됨. |

## 지식베이스 (별도 임포트)

| 소스 | 형식 | 대상 테이블 | 엔드포인트 |
|------|------|-------------|-----------|
| CCB 문서 | **JSONL** | `ccb_documents` | `/admin/ccb-import` → `POST /api/admin/import-ccb` (청크 200) |

- `ccb_no` + `title` 필수. `upsert_ccb_documents_batch` 로 업서트.
- 임베딩(`embedding vector(1024)`)은 임포트 시 NULL 로 두고, 이후 임베딩 배치(`/api/admin/embed-ccb`, `OPENAI_API_KEY` 필요)에서 채운 뒤 `search_ccb_by_embedding` 으로 유사도 검색.

## 미도입 / 향후 소스 (TODO)

| 항목 | 메모 |
|------|------|
| part return | 파트 반품 데이터 — 소스/스키마 미정 |
| GCB | 미정 |

> 위 두 항목은 원본 요구 메모에만 존재. 도입 시 T-code 설정(`tcode-config.ts`) + 대상 테이블/마이그레이션 추가 필요.
</content>
