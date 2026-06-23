# scripts

myGLOBAL 운영용 보조 스크립트.

## sync-google-holidays.mjs

Google Calendar 공휴일 → `holiday_google_imports` 테이블 적재용 SQL 생성.

**전제**: 사내 서버는 외부망 호출 불가. 이 스크립트는 **외부망 PC** 에서 실행해 SQL 파일을 만들고, 그 파일을 사내 Supabase 로 옮겨 적용한다.

### 준비

1. **Google Cloud API key** 발급
   - https://console.cloud.google.com → API & Services → Credentials → Create credentials → API key
   - 같은 화면에서 "Calendar API" enable
   - API key 에 application restriction 설정 권장 (HTTP referrer 또는 IP)

2. **Node.js 18+** 설치 (전역 `fetch` 사용)

### 실행

```bash
# 기본: 매핑된 모든 국가, 올해 ±1년
GOOGLE_API_KEY=AIza... node project/scripts/sync-google-holidays.mjs

# 특정 국가만, 특정 연도 범위
GOOGLE_API_KEY=AIza... \
  COUNTRIES=KR,US,JP \
  YEARS=2025-2027 \
  node project/scripts/sync-google-holidays.mjs
```

### 환경 변수

| 이름 | 설명 | 기본값 |
|---|---|---|
| `GOOGLE_API_KEY` | **필수**. Google Cloud API key | — |
| `COUNTRIES` | 쉼표로 구분된 ISO 3166-1 alpha-2 코드 | config 의 모든 국가 |
| `YEARS` | `YYYY` 또는 `YYYY-YYYY` | 올해 ±1 |
| `LANG` | calendar id 의 언어 prefix (`en`/`ko`/`ja`...) | `en` |
| `OUT` | 출력 SQL 파일 경로 | `project/scripts/output/holidays-<timestamp>.sql` |
| `CONFIG` | 매핑 json 경로 | `project/scripts/google-holiday-calendars.json` |
| `IMPORTED_BY` | SQL `imported_by` 컬럼 값 (감사용) | `sync-script` |

### 출력 SQL 적용

USB / 사내 파일 공유 등으로 SQL 파일을 사내 Supabase 머신으로 옮긴 뒤:

```bash
# psql 직접
psql "$DATABASE_URL" -f holidays-2026-06-23.sql

# 또는 Supabase CLI
npx supabase db execute -f holidays-2026-06-23.sql
```

SQL 은 `INSERT … ON CONFLICT (country_code, date) DO UPDATE` 형태라 같은 파일을 여러 번 적용해도 안전 (멱등).

### 국가 매핑 추가

[`google-holiday-calendars.json`](google-holiday-calendars.json) 의 `calendars` 객체에 키-값을 추가:

```json
"NG": "en.nigerian#holiday@group.v.calendar.google.com"
```

calendar id 는 https://calendar.google.com 에서 "다른 캘린더 추가 → 관심분야별 → 지역별 공휴일" 로 확인 가능.

### 머지 우선순위

홀리데이 캘린더 UI 는 다음 순서로 적용한다 (높음 → 낮음):

1. 수동 오버라이드 (`holiday_overrides` — admin 이 추가/수정/삭제)
2. **Google 임포트 (`holiday_google_imports` — 이 스크립트가 적재)**
3. date-holidays 라이브러리 베이스라인

같은 날짜에 충돌하면 위쪽이 이긴다. Google 임포트는 라이브러리를 덮어쓰고, admin 의 수동 오버라이드는 모두를 덮어쓴다.
