-- ============================================================
-- VOC Meetings Migration
-- myVOC 고객 미팅 관리 기능을 myGLOBAL 로 통합
-- ============================================================

-- 1. voc_meetings 테이블
create table if not exists voc_meetings (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null,
  meeting_date        date not null,
  -- lu_ 룩업 연결 (nullable FK, ON DELETE SET NULL — 룩업에 없는 코드 허용)
  business_type_code  text references lu_business_types(code) on delete set null on update cascade,
  customer_code       text references lu_customers(code)       on delete set null on update cascade,
  customer_line_code  text references lu_customer_lines(code)  on delete set null on update cascade,
  country_code        text references lu_countries(code)       on delete set null on update cascade,
  -- 자유 텍스트 필드
  meeting_type        text,
  location            text,
  created_by          text,
  customer_contact    text,
  purpose             text,
  result              text,
  action_items        text,
  memo                text,
  next_meeting_date   date,
  -- 상태: myVOC 혼용값 보존
  status              text not null default '예정'
                        check (status in ('예정', '완료', 'Completed', 'Follow-up', 'Cancelled')),
  -- 후속 미팅 시리즈 그룹 키 (자기참조 FK 미설정 — 유연성 확보)
  series_id           uuid,
  created_at          timestamptz default now(),
  updated_at          timestamptz default now()
);

-- 2. 인덱스
create index if not exists idx_voc_meetings_status            on voc_meetings(status);
create index if not exists idx_voc_meetings_meeting_date      on voc_meetings(meeting_date);
create index if not exists idx_voc_meetings_business_type     on voc_meetings(business_type_code);
create index if not exists idx_voc_meetings_customer_code     on voc_meetings(customer_code);
create index if not exists idx_voc_meetings_series_id         on voc_meetings(series_id);

-- 3. updated_at 트리거 (공용 update_updated_at() 재사용)
create trigger trg_voc_meetings_updated
  before update on voc_meetings
  for each row execute function update_updated_at();

-- 4. voc_meeting_attachments 테이블
create table if not exists voc_meeting_attachments (
  id          uuid primary key default gen_random_uuid(),
  meeting_id  uuid not null references voc_meetings(id) on delete cascade,
  stage       text not null check (stage in ('pre', 'result')),
  file_name   text not null,
  file_path   text not null,
  file_size   bigint,
  mime_type   text,
  uploaded_at timestamptz default now()
);

create index if not exists idx_voc_meeting_attachments_meeting_id on voc_meeting_attachments(meeting_id);

-- 5. RLS 비활성화 (myGLOBAL 앱 레이어 통제 패턴 일치)
alter table voc_meetings            disable row level security;
alter table voc_meeting_attachments disable row level security;

-- 6. Storage 버킷 생성 (존재하면 무시)
insert into storage.buckets (id, name, public)
values ('voc-attachments', 'voc-attachments', true)
on conflict (id) do nothing;

-- 7. Storage 정책: anon 업로드/조회/삭제 허용
do $$
begin
  -- 조회 (SELECT)
  if not exists (
    select 1 from pg_policies
    where tablename = 'objects' and schemaname = 'storage'
    and policyname = 'voc-attachments public read'
  ) then
    create policy "voc-attachments public read"
    on storage.objects for select
    using (bucket_id = 'voc-attachments');
  end if;

  -- 업로드 (INSERT)
  if not exists (
    select 1 from pg_policies
    where tablename = 'objects' and schemaname = 'storage'
    and policyname = 'voc-attachments anon upload'
  ) then
    create policy "voc-attachments anon upload"
    on storage.objects for insert
    with check (bucket_id = 'voc-attachments');
  end if;

  -- 삭제 (DELETE)
  if not exists (
    select 1 from pg_policies
    where tablename = 'objects' and schemaname = 'storage'
    and policyname = 'voc-attachments anon delete'
  ) then
    create policy "voc-attachments anon delete"
    on storage.objects for delete
    using (bucket_id = 'voc-attachments');
  end if;
end $$;
