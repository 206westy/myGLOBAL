#!/usr/bin/env node
// ============================================================
// Google Calendar 공휴일 → Supabase SQL 변환 스크립트
//
// 사용법:
//   node project/scripts/sync-google-holidays.mjs
//
// 모든 설정은 아래 CONFIG 블록에서 수정.
// 외부망 PC 에서 실행 → OUT_PATH 에 SQL 파일 생성
//   → 그 파일을 사내 Supabase 에 적용 (psql / Supabase Studio / supabase CLI)
//
// 생성되는 SQL 은 DELETE then INSERT 구조라 같은 범위를 재실행해도
// 멱등하게 갱신됨 (stale observance 등도 깔끔히 정리).
// ============================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// scripts/.env.local 자동 로드 (있을 때만).
// 운영자 노트북에서 API key 를 보관할 곳. git ignored.
// 형식: GOOGLE_API_KEY=AIza...
(function loadLocalEnv() {
  try {
    const envPath = path.join(__dirname, '.env.local');
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!m) continue;
      const [, key, valRaw] = m;
      let val = valRaw;
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    // .env.local 없으면 무시 — env 로 직접 넘기는 시나리오도 허용
  }
})();

// ============================================================
// ▼▼▼ 여기만 수정하면 됨 ▼▼▼
// ============================================================

// Google Cloud Console 에서 발급한 API key.
// 운영자 노트북: project/scripts/.env.local 에 `GOOGLE_API_KEY=AIza...` 한 줄.
// 그 파일은 .gitignore 됨 → 절대 commit 되지 않음.
// 환경변수로 직접 넘겨도 됨 (env > .env.local 우선).
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY || '';

// 받을 국가 목록 (ISO 3166-1 alpha-2). 필요한 만큼 추가/제거.
// CALENDARS 매핑에 없는 코드를 넣으면 해당 국가는 SKIP 됨.
const COUNTRIES = [
  'KR',  // South Korea
  'JP',  // Japan
  'CN',  // China
  'TW',  // Taiwan
  'SG',  // Singapore
  'US',  // United States
  'DE',  // Germany
  'IE',  // Ireland
  'PT',  // Portugal
];

// 연도 범위 — 매 실행 시 현재 연도 ~ 내년까지 갱신.
// 과거 연도는 한 번 적재되면 그대로 보존됨 (DELETE 가 이 범위만 지움).
const YEAR_FROM = new Date().getUTCFullYear();
const YEAR_TO = new Date().getUTCFullYear() + 1;

// 출력 SQL 파일 경로 (상대경로는 이 스크립트 위치 기준)
// 매번 실행할 때마다 덮어씌워짐. 히스토리 남기려면 파일명에 날짜 직접 추가.
const OUT_PATH = path.join(__dirname, 'output', 'holidays.sql');

// SQL 의 imported_by 컬럼 값 (감사 로그용)
const IMPORTED_BY = 'sync-script';

// 국가 코드 → Google Calendar holiday calendar ID 매핑
// 필요한 국가는 여기에 추가. 더 많은 calendar id 예시는 google-holiday-calendars.json 참고.
const CALENDARS = {
  KR: 'en.south_korea#holiday@group.v.calendar.google.com',
  JP: 'en.japanese#holiday@group.v.calendar.google.com',
  CN: 'en.china#holiday@group.v.calendar.google.com',
  US: 'en.usa#holiday@group.v.calendar.google.com',
  GB: 'en.uk#holiday@group.v.calendar.google.com',
  DE: 'en.german#holiday@group.v.calendar.google.com',
  FR: 'en.french#holiday@group.v.calendar.google.com',
  IT: 'en.italian#holiday@group.v.calendar.google.com',
  ES: 'en.spain#holiday@group.v.calendar.google.com',
  PT: 'en.portuguese#holiday@group.v.calendar.google.com',
  RU: 'en.russian#holiday@group.v.calendar.google.com',
  IN: 'en.indian#holiday@group.v.calendar.google.com',
  BR: 'en.brazilian#holiday@group.v.calendar.google.com',
  MX: 'en.mexican#holiday@group.v.calendar.google.com',
  CA: 'en.canadian#holiday@group.v.calendar.google.com',
  AU: 'en.australian#holiday@group.v.calendar.google.com',
  NZ: 'en.new_zealand#holiday@group.v.calendar.google.com',
  SG: 'en.singapore#holiday@group.v.calendar.google.com',
  MY: 'en.malaysia#holiday@group.v.calendar.google.com',
  TH: 'en.th#holiday@group.v.calendar.google.com',
  VN: 'en.vietnamese#holiday@group.v.calendar.google.com',
  ID: 'en.indonesian#holiday@group.v.calendar.google.com',
  PH: 'en.philippines#holiday@group.v.calendar.google.com',
  TW: 'en.taiwan#holiday@group.v.calendar.google.com',
  HK: 'en.hong_kong#holiday@group.v.calendar.google.com',
  AE: 'en.ae#holiday@group.v.calendar.google.com',
  SA: 'en.saudiarabian#holiday@group.v.calendar.google.com',
  ZA: 'en.sa#holiday@group.v.calendar.google.com',
  TR: 'en.turkish#holiday@group.v.calendar.google.com',
  NL: 'en.dutch#holiday@group.v.calendar.google.com',
  BE: 'en.be#holiday@group.v.calendar.google.com',
  SE: 'en.swedish#holiday@group.v.calendar.google.com',
  NO: 'en.norwegian#holiday@group.v.calendar.google.com',
  DK: 'en.danish#holiday@group.v.calendar.google.com',
  FI: 'en.finnish#holiday@group.v.calendar.google.com',
  PL: 'en.polish#holiday@group.v.calendar.google.com',
  IE: 'en.irish#holiday@group.v.calendar.google.com',
  AT: 'en.austrian#holiday@group.v.calendar.google.com',
  CH: 'en.ch#holiday@group.v.calendar.google.com',
};

// 적재할 holiday 타입.
// Google Calendar 의 description 을 파싱해서 매핑함.
// 기본은 실제 쉬는 날만 — 'public' / 'bank' 만 가져오고
// observance(기념일), optional, school 등은 제외.
const INCLUDE_TYPES = ['public', 'bank'];

// ============================================================
// ▲▲▲ 설정 끝 ▲▲▲   이하 구현부 — 수정 불필요
// ============================================================

if (!GOOGLE_API_KEY) {
  console.error('ERROR: GOOGLE_API_KEY 가 비어있습니다.');
  console.error('  - 스크립트 상단의 GOOGLE_API_KEY 상수에 직접 박거나');
  console.error('  - 환경변수 GOOGLE_API_KEY 로 전달하세요.');
  process.exit(1);
}

if (COUNTRIES.length === 0) {
  console.error('ERROR: COUNTRIES 배열이 비어있습니다.');
  process.exit(1);
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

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

// Google Calendar 의 description 필드를 보고 holiday type 결정.
// 일반적인 값:
//   "Public holiday"  / "National holiday" / "Federal holiday"  → public
//   "Bank holiday"                                              → bank
//   "School holiday"                                            → school
//   "Observance"                                                → observance
//   "Optional holiday"                                          → optional
//   (description 없음 / 매칭 안 됨)                              → observance (안전쪽)
function parseHolidayType(description) {
  if (!description) return 'observance';
  const d = description.toLowerCase();
  if (d.includes('public holiday') || d.includes('national holiday') || d.includes('federal holiday')) return 'public';
  if (d.includes('bank holiday')) return 'bank';
  if (d.includes('school holiday')) return 'school';
  if (d.includes('observance')) return 'observance';
  if (d.includes('optional')) return 'optional';
  return 'observance';
}

function eventToRow(country, ev) {
  const date = ev.start?.date;            // 종일 이벤트
  if (!date) return null;
  const type = parseHolidayType(ev.description);
  if (!INCLUDE_TYPES.includes(type)) return null;   // 필터: 쉬는 날만
  return {
    country_code: country,
    date,
    name: ev.summary || '(no name)',
    type,
    raw: { id: ev.id, summary: ev.summary, description: ev.description ?? null },
  };
}

// ─────────────────────────────────────────────────────────────
// 메인
// ─────────────────────────────────────────────────────────────

console.error(`[sync-google-holidays]`);
console.error(`  countries : ${COUNTRIES.join(', ')}`);
console.error(`  years     : ${YEAR_FROM} – ${YEAR_TO}`);
console.error(`  output    : ${OUT_PATH}`);
console.error('');

const rows = [];
const errors = [];

for (const country of COUNTRIES) {
  const calendarId = CALENDARS[country];
  if (!calendarId) {
    errors.push({ country, error: 'CALENDARS 매핑에 없음' });
    console.error(`  ${country}: SKIP — CALENDARS 매핑에 없음`);
    continue;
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

// (country, date) 중복 제거 — 같은 키는 마지막 값 유지
const dedup = new Map();
for (const r of rows) {
  dedup.set(`${r.country_code}:${r.date}`, r);
}
const unique = Array.from(dedup.values()).sort(
  (a, b) =>
    a.country_code.localeCompare(b.country_code) || a.date.localeCompare(b.date),
);

// ─────────────────────────────────────────────────────────────
// SQL 생성 — DELETE then INSERT (해당 범위에서 멱등)
// ─────────────────────────────────────────────────────────────

const lines = [];
lines.push('-- ============================================================');
lines.push('-- Generated by sync-google-holidays.mjs');
lines.push(`-- Generated at: ${new Date().toISOString()}`);
lines.push(`-- Countries: ${COUNTRIES.join(', ')}`);
lines.push(`-- Years: ${YEAR_FROM}-${YEAR_TO}`);
lines.push(`-- Rows: ${unique.length}`);
lines.push('-- ============================================================');
lines.push('');
lines.push('begin;');
lines.push('');
// 1) 이 sync 범위 내의 기존 데이터를 모두 삭제 (clean slate).
//    이전 sync 에서 들어왔던 observance 행 등 stale 데이터도 함께 정리됨.
lines.push('-- 1) clean slate for current sync scope');
const countriesSql = COUNTRIES.map((c) => sqlEscape(c)).join(', ');
lines.push(
  `delete from holiday_google_imports where country_code in (${countriesSql}) and date between '${YEAR_FROM}-01-01' and '${YEAR_TO}-12-31';`,
);
lines.push('');

if (unique.length > 0) {
  // 2) 새 데이터 삽입
  lines.push('-- 2) insert fresh rows');
  const CHUNK = 1000;
  for (let i = 0; i < unique.length; i += CHUNK) {
    const chunk = unique.slice(i, i + CHUNK);
    lines.push(
      'insert into holiday_google_imports (country_code, date, name, type, raw, imported_by) values',
    );
    chunk.forEach((r, idx) => {
      const trailing = idx === chunk.length - 1 ? ';' : ',';
      lines.push(
        `  (${sqlEscape(r.country_code)}, ${sqlEscape(r.date)}, ${sqlEscape(r.name)}, ${sqlEscape(r.type)}, ${sqlJson(r.raw)}, ${sqlEscape(IMPORTED_BY)})${trailing}`,
      );
    });
    lines.push('');
  }
}

lines.push('commit;');
lines.push('');

if (errors.length > 0) {
  lines.push('-- ⚠ Errors:');
  for (const e of errors) {
    lines.push(`--   ${e.country}${e.year ? ` ${e.year}` : ''}: ${e.error}`);
  }
}

fs.writeFileSync(OUT_PATH, lines.join('\n'), 'utf8');

console.error('');
console.error(`✓ Done. ${unique.length} rows → ${OUT_PATH}`);
if (errors.length > 0) {
  console.error(`⚠ ${errors.length} errors. SQL 파일 하단 주석 참고.`);
}
console.error('');
console.error('적용:');
console.error('  Supabase Studio → SQL Editor 에서 위 파일 내용 복붙 → Run');
console.error('  또는: psql "$DATABASE_URL" -f ' + OUT_PATH);
