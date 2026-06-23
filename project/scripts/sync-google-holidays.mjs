#!/usr/bin/env node
// ============================================================
// Google Calendar 공휴일 → Supabase SQL 변환 스크립트
//
// 사용처: 외부망(Google 호출 가능) PC 에서 실행해 SQL 파일을 만든 후,
//        그 파일을 사내 Supabase 로 옮겨 psql/Supabase CLI 로 적재한다.
//
// 의존성: Node.js 18+ (전역 fetch 사용, 추가 패키지 없음)
//
// 사용:
//   GOOGLE_API_KEY=...  \
//   COUNTRIES=KR,US,JP  \
//   YEARS=2025-2027     \
//     node project/scripts/sync-google-holidays.mjs
//
// 옵션 (환경변수):
//   GOOGLE_API_KEY  필수. Google Cloud Console 에서 발급한 API key.
//                   "Calendar API" 가 enable 되어 있어야 함.
//   COUNTRIES       쉼표로 구분된 ISO 3166-1 alpha-2 코드. 기본: 매핑된 모든 국가.
//   YEARS           YYYY-YYYY 범위 또는 YYYY 단일. 기본: 올해 ± 1.
//   LANG            Google calendar id 의 언어 prefix 를 덮어쓰려면 사용. 기본 'en'.
//   OUT             출력 파일 경로. 기본: project/scripts/output/holidays-<timestamp>.sql
//   CONFIG          calendar id 매핑 json 경로. 기본:
//                   project/scripts/google-holiday-calendars.json
//   IMPORTED_BY     SQL 의 imported_by 컬럼에 들어갈 식별자. 기본: 'sync-script'
// ============================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
if (!GOOGLE_API_KEY) {
  console.error('ERROR: GOOGLE_API_KEY 환경변수가 필요합니다.');
  process.exit(1);
}

const CONFIG_PATH = process.env.CONFIG
  ?? path.join(__dirname, 'google-holiday-calendars.json');
const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
const CALENDARS = config.calendars ?? {};

const LANG = process.env.LANG || 'en';
const IMPORTED_BY = process.env.IMPORTED_BY || 'sync-script';

// 국가 결정
const requestedCountries = (process.env.COUNTRIES ?? '')
  .split(',')
  .map((s) => s.trim().toUpperCase())
  .filter(Boolean);
const COUNTRIES = requestedCountries.length > 0
  ? requestedCountries
  : Object.keys(CALENDARS);

if (COUNTRIES.length === 0) {
  console.error('ERROR: 대상 국가가 없습니다. COUNTRIES 환경변수나 config 를 확인하세요.');
  process.exit(1);
}

// 연도 범위 결정
const thisYear = new Date().getUTCFullYear();
const yearsEnv = process.env.YEARS;
let YEAR_FROM, YEAR_TO;
if (!yearsEnv) {
  YEAR_FROM = thisYear - 1;
  YEAR_TO = thisYear + 1;
} else if (/^\d{4}$/.test(yearsEnv)) {
  YEAR_FROM = YEAR_TO = Number(yearsEnv);
} else if (/^\d{4}-\d{4}$/.test(yearsEnv)) {
  const [a, b] = yearsEnv.split('-').map(Number);
  YEAR_FROM = Math.min(a, b);
  YEAR_TO = Math.max(a, b);
} else {
  console.error(`ERROR: YEARS 형식이 잘못됨 ('${yearsEnv}'). 'YYYY' 또는 'YYYY-YYYY'.`);
  process.exit(1);
}

// 출력 파일 경로
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const defaultOut = path.join(__dirname, 'output', `holidays-${stamp}.sql`);
const OUT = process.env.OUT || defaultOut;
fs.mkdirSync(path.dirname(OUT), { recursive: true });

// ─────────────────────────────────────────────────────────────
// 유틸
// ─────────────────────────────────────────────────────────────

function sqlEscape(s) {
  if (s === null || s === undefined) return 'NULL';
  return `'${String(s).replace(/'/g, "''")}'`;
}

function sqlJson(obj) {
  return `'${JSON.stringify(obj).replace(/'/g, "''")}'::jsonb`;
}

async function fetchEventsForCalendar(calendarId, year) {
  // Google Calendar Events API: 공개 휴일 캘린더는 API key 만으로 접근 가능.
  const url = new URL(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
  );
  url.searchParams.set('key', GOOGLE_API_KEY);
  url.searchParams.set('timeMin', `${year}-01-01T00:00:00Z`);
  url.searchParams.set('timeMax', `${year}-12-31T23:59:59Z`);
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('maxResults', '2500');
  url.searchParams.set('orderBy', 'startTime');

  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Google API ${res.status}: ${body.slice(0, 200)}`);
  }
  const json = await res.json();
  return json.items ?? [];
}

// Google 이벤트에서 holiday_google_imports 행으로 변환
function eventToRow(country, ev) {
  const date = ev.start?.date;            // 종일 이벤트는 start.date 사용
  if (!date) return null;
  const name = ev.summary || '(no name)';
  // Google 은 type 분류가 없음. description 에 '공휴일' 'Public holiday' 등 표기가 있으나
  // 일관되지 않아 기본은 'public' 으로 적재한다.
  const type = 'public';
  return {
    country_code: country,
    date,
    name,
    type,
    raw: { id: ev.id, summary: ev.summary, description: ev.description ?? null },
  };
}

// ─────────────────────────────────────────────────────────────
// 메인 실행
// ─────────────────────────────────────────────────────────────

console.error(`[sync-google-holidays] countries=${COUNTRIES.join(',')} years=${YEAR_FROM}-${YEAR_TO}`);
console.error(`[sync-google-holidays] output → ${OUT}`);

const rows = [];
const errors = [];

for (const country of COUNTRIES) {
  let calendarId = CALENDARS[country];
  if (!calendarId) {
    errors.push({ country, error: 'no calendar id in config' });
    console.error(`  ${country}: SKIP — config 에 calendar id 없음`);
    continue;
  }
  if (LANG !== 'en') {
    calendarId = calendarId.replace(/^en\./, `${LANG}.`);
  }

  for (let year = YEAR_FROM; year <= YEAR_TO; year += 1) {
    try {
      const events = await fetchEventsForCalendar(calendarId, year);
      let added = 0;
      for (const ev of events) {
        const row = eventToRow(country, ev);
        if (row) {
          rows.push(row);
          added += 1;
        }
      }
      console.error(`  ${country} ${year}: ${added} events`);
    } catch (e) {
      errors.push({ country, year, error: e.message });
      console.error(`  ${country} ${year}: ERROR — ${e.message}`);
    }
  }
}

// 중복 제거 (country, date) 유일성 보장 — 같은 키는 마지막 값 유지
const dedup = new Map();
for (const r of rows) {
  dedup.set(`${r.country_code}:${r.date}`, r);
}
const unique = Array.from(dedup.values()).sort(
  (a, b) =>
    a.country_code.localeCompare(b.country_code) || a.date.localeCompare(b.date),
);

// ─────────────────────────────────────────────────────────────
// SQL 생성
// ─────────────────────────────────────────────────────────────

const sqlLines = [];
sqlLines.push('-- ============================================================');
sqlLines.push('-- Generated by sync-google-holidays.mjs');
sqlLines.push(`-- Generated at: ${new Date().toISOString()}`);
sqlLines.push(`-- Countries: ${COUNTRIES.join(', ')}`);
sqlLines.push(`-- Years: ${YEAR_FROM}-${YEAR_TO}`);
sqlLines.push(`-- Rows: ${unique.length}`);
sqlLines.push('-- ============================================================');
sqlLines.push('');
sqlLines.push('begin;');
sqlLines.push('');

if (unique.length > 0) {
  // 한 번에 INSERT … ON CONFLICT 로 upsert (1000 행 단위로 청크)
  const CHUNK = 1000;
  for (let i = 0; i < unique.length; i += CHUNK) {
    const chunk = unique.slice(i, i + CHUNK);
    sqlLines.push(
      'insert into holiday_google_imports (country_code, date, name, type, raw, imported_by) values',
    );
    chunk.forEach((r, idx) => {
      const trailing = idx === chunk.length - 1 ? '' : ',';
      sqlLines.push(
        `  (${sqlEscape(r.country_code)}, ${sqlEscape(r.date)}, ${sqlEscape(r.name)}, ${sqlEscape(r.type)}, ${sqlJson(r.raw)}, ${sqlEscape(IMPORTED_BY)})${trailing}`,
      );
    });
    sqlLines.push('on conflict (country_code, date) do update set');
    sqlLines.push('  name = excluded.name,');
    sqlLines.push('  type = excluded.type,');
    sqlLines.push('  raw = excluded.raw,');
    sqlLines.push('  imported_at = now(),');
    sqlLines.push('  imported_by = excluded.imported_by;');
    sqlLines.push('');
  }
}

sqlLines.push('commit;');
sqlLines.push('');

if (errors.length > 0) {
  sqlLines.push('-- ⚠ Errors encountered (not in SQL above):');
  for (const e of errors) {
    sqlLines.push(`--   ${e.country}${e.year ? ` ${e.year}` : ''}: ${e.error}`);
  }
}

fs.writeFileSync(OUT, sqlLines.join('\n'), 'utf8');

console.error('');
console.error(`✓ Done. ${unique.length} rows → ${OUT}`);
if (errors.length > 0) {
  console.error(`⚠ ${errors.length} errors. 자세한 내용은 SQL 파일 하단 참고.`);
}
console.error('');
console.error('적용:');
console.error('  사내 Supabase 로 옮긴 뒤');
console.error('    psql "$DATABASE_URL" -f <이 sql 파일>');
console.error('  또는 Supabase CLI 로');
console.error('    npx supabase db execute -f <이 sql 파일>');
