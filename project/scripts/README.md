# scripts

myGLOBAL 운영용 보조 스크립트.

## sync-google-holidays.mjs

Google Calendar 공휴일 → `holiday_google_imports` 테이블 적재용 SQL 생성.

**전제**: 사내 서버는 외부망 호출 불가. 이 스크립트는 **외부망 PC** 에서 실행해 SQL 파일을 만들고, 그 파일을 사내 Supabase 로 옮겨 적용한다.

### 1회 셋업

1. **Google Cloud API key** 발급
   - https://console.cloud.google.com → API 및 서비스 → 사용자 인증 정보 → API 키
   - 같은 화면에서 "Google Calendar API" enable
   - 키 클릭 → 애플리케이션 제한사항 (IP) + API 제한사항 ("Google Calendar API" 만) 설정 권장

2. **API key 저장 — `project/scripts/.env.local` 생성** (gitignored)
   ```env
   GOOGLE_API_KEY=AIzaSy_본인의_실제_키
   ```
   스크립트가 실행 시 자동으로 이 파일을 읽음. 코드에 키를 박지 않으니 commit 사고가 없음.

3. **Node.js 18+** 설치 (전역 `fetch` 사용, 추가 npm 의존성 없음)

### 실행

```bash
node project/scripts/sync-google-holidays.mjs
```

→ `project/scripts/output/holidays.sql` 생성 (이 폴더도 gitignored).

### 설정 변경

스크립트 상단의 **▼▼▼ 여기만 수정하면 됨 ▼▼▼** 블록만 건드리면 됨.

| 상수 | 기본값 | 설명 |
|---|---|---|
| `GOOGLE_API_KEY` | `.env.local` 에서 자동 로드 | 코드에 직접 박을 일 없음 |
| `COUNTRIES` | KR, JP, CN, TW, SG, US, DE, IE, PT | ISO 3166-1 alpha-2 배열. 필요한 만큼 추가/제거 |
| `YEAR_FROM` ~ `YEAR_TO` | 현재 연도 ~ 내년 | 매 실행 시 rolling. 과거 연도는 한 번 적재되면 보존됨 |
| `OUT_PATH` | `scripts/output/holidays.sql` | 매 실행 시 덮어씌움 |
| `IMPORTED_BY` | `sync-script` | SQL `imported_by` 컬럼 (감사용) |
| `CALENDARS` | 37개국 매핑 | 국가 코드 → Google holiday calendar id |
| `INCLUDE_TYPES` | `['public', 'bank']` | 적재할 holiday type. observance/optional/school 제외 |

### 출력 SQL 적용

USB / 사내 파일 공유 등으로 SQL 파일을 사내 Supabase 머신으로 옮긴 뒤:

**방법 A — Supabase Studio (가장 쉬움)**
1. Supabase Studio → SQL Editor 열기
2. 생성된 `.sql` 파일 내용 복붙 → Run

**방법 B — psql**
```bash
psql "$DATABASE_URL" -f scripts/output/holidays.sql
```

**방법 C — Supabase CLI**
```bash
npx supabase db execute -f scripts/output/holidays.sql
```

생성된 SQL 은 **DELETE then INSERT** 구조 (sync 범위 내). 같은 범위 재실행 시 stale 행(observance 등 잘못 들어갔던 데이터) 도 깔끔히 정리됨 → 멱등.

### 머지 우선순위

홀리데이 캘린더 UI 는 다음 순서로 적용한다 (높음 → 낮음):

1. 수동 오버라이드 (`holiday_overrides` — admin 이 추가/수정/삭제)
2. **Google 임포트 (`holiday_google_imports` — 이 스크립트가 적재)**

같은 날짜에 충돌하면 수동 오버라이드가 항상 이긴다.

### gitignore

다음은 자동으로 git 추적 안 됨:
- `scripts/.env.local` — API key 보관
- `scripts/output/` — 생성된 SQL
