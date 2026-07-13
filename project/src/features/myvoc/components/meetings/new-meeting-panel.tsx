'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import {
  useEquipmentCountries,
  useEquipmentBusinessTypes,
  useEquipmentCustomers,
  useEquipmentCustomerLines,
} from '../../hooks/use-equipment-cascade';
import { createMeeting, createAttachment } from '../../api';
import { MEETINGS_KEY } from '../../hooks/use-meetings';
import { MEETING_TYPES } from '../../constants/meeting-options';
import { AttachmentField, type AttachmentFieldHandle } from './attachment-field';
import type { VocMeetingCreate } from '../../lib/types';
import { ALLOWED_ACCEPT, validateFile, formatBytes, ATTACH_BUCKET } from '../../lib/attachments';
import { supabase } from '@/lib/supabase/client';
import { Upload, X, FileText } from 'lucide-react';

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label className="mb-1 block text-xs font-medium text-muted-foreground">
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
      </Label>
      {children}
    </div>
  );
}

interface PendingFile {
  file: File;
}

const BLANK: VocMeetingCreate = {
  title: '',
  meeting_date: '',
  business_type_code: '',
  customer_code: '',
  customer_line_code: '',
  country_code: '',
  meeting_type: '',
  location: '',
  created_by: '',
  customer_contact: '',
  purpose: '',
  memo: '',
};

export function NewMeetingPanel() {
  const router = useRouter();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [form, setForm] = useState<VocMeetingCreate>(BLANK);
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fileError, setFileError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─── Equipment cascade 훅 ────────────────────────────────────────────
  const { data: countries = [], isLoading: countriesLoading } = useEquipmentCountries();

  const { data: businessTypes = [], isLoading: btLoading } =
    useEquipmentBusinessTypes(form.country_code || null);

  const { data: customers = [], isLoading: custLoading } =
    useEquipmentCustomers(form.country_code || null, form.business_type_code || null);

  const { data: customerLines = [], isLoading: lineLoading } =
    useEquipmentCustomerLines(
      form.country_code || null,
      form.business_type_code || null,
      form.customer_code || null,
    );

  // ─── cascade 초기화 핸들러 ───────────────────────────────────────────
  function handleCountryChange(v: string) {
    setForm((f) => ({ ...f, country_code: v, business_type_code: '', customer_code: '', customer_line_code: '' }));
  }

  function handleBTChange(v: string) {
    setForm((f) => ({ ...f, business_type_code: v, customer_code: '', customer_line_code: '' }));
  }

  function handleCustomerChange(v: string) {
    setForm((f) => ({ ...f, customer_code: v, customer_line_code: '' }));
  }

  const set = (k: keyof VocMeetingCreate, v: string | null) =>
    setForm((f) => ({ ...f, [k]: v }));

  // ─── 클립보드 이미지 붙여넣기 ────────────────────────────────────────
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const tag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      const imageItem = Array.from(e.clipboardData?.items ?? []).find(
        (item) => item.kind === 'file' && item.type.startsWith('image/'),
      );
      if (!imageItem) return;
      e.preventDefault();
      const blob = imageItem.getAsFile();
      if (!blob) return;
      const ext = imageItem.type === 'image/png' ? 'png' : 'jpg';
      handleFiles([new File([blob], `clipboard-${Date.now()}.${ext}`, { type: imageItem.type })]);
    }
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleFiles(files: File[]) {
    const errors: string[] = [];
    const valid: PendingFile[] = [];
    for (const f of files) {
      const err = validateFile(f);
      if (err) { errors.push(err); continue; }
      valid.push({ file: f });
    }
    if (errors.length) setFileError(errors.join(' / '));
    else setFileError('');
    setPending((p) => [...p, ...valid]);
  }

  async function submit() {
    const missing: string[] = [];
    if (!form.country_code)        missing.push('국가');
    if (!form.business_type_code)  missing.push('Business Type');
    if (!form.customer_code)       missing.push('고객사');
    if (!form.meeting_date)        missing.push('미팅 날짜');
    if (!form.title)               missing.push('미팅 제목');
    if (!form.purpose)             missing.push('미팅 목적');
    if (!form.meeting_type)        missing.push('미팅 종류');
    if (missing.length) {
      toast({ title: '필수 항목을 입력해주세요', description: missing.join(', '), variant: 'destructive' });
      return;
    }

    setLoading(true);
    setError('');
    try {
      const saved = await createMeeting(form);

      for (const { file } of pending) {
        const rawExt = file.name.split('.').pop() ?? '';
        const safeExt = rawExt.replace(/[^a-zA-Z0-9]/g, '');
        const path = `${saved.id}/pre/${crypto.randomUUID()}${safeExt ? '.' + safeExt : ''}`;
        const { error: upErr } = await supabase.storage.from(ATTACH_BUCKET).upload(path, file, {
          contentType: file.type || 'application/octet-stream',
        });
        if (upErr) throw new Error(`${file.name}: ${upErr.message}`);
        await createAttachment(saved.id, {
          stage: 'pre',
          file_name: file.name,
          file_path: path,
          file_size: file.size,
          mime_type: file.type,
        });
      }

      qc.invalidateQueries({ queryKey: MEETINGS_KEY });
      toast({ title: '미팅이 등록되었습니다.' });
      router.push('/workspace/myvoc/meetings');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '저장 실패');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <header>
        <h1 className="font-headline text-2xl font-bold text-foreground">New Meeting</h1>
        <p className="text-sm text-muted-foreground mt-0.5">고객 미팅 예정 정보와 관련 자료를 등록합니다</p>
      </header>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 사전 자료 */}
        <section className="rounded-2xl border border-outline-variant/30 bg-card p-6 shadow-sm flex flex-col gap-5">
          <h3 className="text-sm font-semibold text-foreground">Meeting Materials</h3>

          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFiles(Array.from(e.dataTransfer.files));
            }}
            className={[
              'flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-2xl py-12 px-6 text-center transition-colors cursor-default',
              dragOver
                ? 'border-primary bg-primary/5'
                : 'border-outline-variant/30 hover:border-primary/50 hover:bg-surface-container-low',
            ].join(' ')}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Upload className="h-6 w-6 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">파일을 여기에 끌어다 놓거나</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                PDF · DOCX · XLSX · PPTX · PNG · JPG (최대 20MB)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
                파일 선택
              </Button>
              <span className="text-xs text-muted-foreground">또는 Ctrl+V 붙여넣기</span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ALLOWED_ACCEPT}
              className="hidden"
              onChange={(e) => { handleFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }}
            />
          </div>

          {fileError && (
            <p className="text-xs text-destructive bg-destructive/10 rounded-lg px-3 py-2">{fileError}</p>
          )}

          {pending.length > 0 ? (
            <ul className="space-y-2">
              {pending.map(({ file }, i) => (
                <li key={i} className="flex items-center gap-3 bg-surface-container-low rounded-xl px-4 py-3">
                  <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                    <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPending((p) => p.filter((_, j) => j !== i))}
                    className="text-muted-foreground hover:text-destructive shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-center text-muted-foreground">첨부된 파일이 없습니다</p>
          )}
        </section>

        {/* 미팅 정보 */}
        <section className="rounded-2xl border border-outline-variant/30 bg-card p-6 shadow-sm space-y-5">
          <h3 className="text-sm font-semibold text-foreground">Meeting Information</h3>

          <div className="grid grid-cols-2 gap-4">

            {/* 1. 국가 (cascade 최상위) */}
            <Field label="국가" required>
              <Select
                value={form.country_code ?? ''}
                onValueChange={handleCountryChange}
                disabled={countriesLoading}
              >
                <SelectTrigger>
                  <SelectValue placeholder={countriesLoading ? '로딩 중...' : '국가 선택'} />
                </SelectTrigger>
                <SelectContent>
                  {countries.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.name_ko ?? c.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {/* 2. Business Type */}
            <Field label="Business Type" required>
              <Select
                value={form.business_type_code ?? ''}
                onValueChange={handleBTChange}
                disabled={!form.country_code || btLoading}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      !form.country_code ? '국가를 먼저 선택하세요'
                      : btLoading ? '로딩 중...'
                      : '선택'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {businessTypes.map((bt) => (
                    <SelectItem key={bt.code} value={bt.code}>{bt.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {/* 3. 고객사 */}
            <Field label="고객사" required>
              <Select
                value={form.customer_code ?? ''}
                onValueChange={handleCustomerChange}
                disabled={!form.business_type_code || custLoading}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      !form.business_type_code ? 'Business Type을 먼저 선택하세요'
                      : custLoading ? '로딩 중...'
                      : '선택'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((c) => (
                    <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {/* 4. Customer Line */}
            <Field label="Customer Line">
              <Select
                value={form.customer_line_code ?? ''}
                onValueChange={(v) => set('customer_line_code', v === '__none__' ? null : v)}
                disabled={!form.customer_code || lineLoading}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      !form.customer_code ? '고객사를 먼저 선택하세요'
                      : lineLoading ? '로딩 중...'
                      : '선택 (선택 사항)'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">선택 안함</SelectItem>
                  {customerLines.map((l) => (
                    <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {/* 미팅 날짜 */}
            <Field label="미팅 날짜" required>
              <Input
                type="date"
                value={form.meeting_date}
                onChange={(e) => set('meeting_date', e.target.value)}
              />
            </Field>

            {/* 미팅 종류 */}
            <Field label="미팅 종류" required>
              <Select
                value={form.meeting_type ?? ''}
                onValueChange={(v) => set('meeting_type', v)}
              >
                <SelectTrigger><SelectValue placeholder="선택" /></SelectTrigger>
                <SelectContent>
                  {MEETING_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {/* 미팅 제목 */}
            <div className="col-span-2">
              <Field label="미팅 제목" required>
                <Input
                  value={form.title}
                  onChange={(e) => set('title', e.target.value)}
                  placeholder="미팅 제목을 입력하세요"
                />
              </Field>
            </div>

            {/* 미팅 목적 */}
            <div className="col-span-2">
              <Field label="미팅 목적" required>
                <Textarea
                  rows={3}
                  value={form.purpose ?? ''}
                  onChange={(e) => set('purpose', e.target.value)}
                  placeholder="미팅 목적을 입력하세요"
                />
              </Field>
            </div>

            {/* 장소 */}
            <div className="col-span-2">
              <Field label="장소">
                <Input
                  value={form.location ?? ''}
                  onChange={(e) => set('location', e.target.value)}
                  placeholder="PSK 동탄"
                />
              </Field>
            </div>

            {/* 담당자 / 고객 담당자 */}
            <Field label="담당자">
              <Input
                value={form.created_by ?? ''}
                onChange={(e) => set('created_by', e.target.value)}
                placeholder="PSK 담당자명"
              />
            </Field>

            <Field label="고객 담당자">
              <Input
                value={form.customer_contact ?? ''}
                onChange={(e) => set('customer_contact', e.target.value)}
                placeholder="고객사 담당자명"
              />
            </Field>

            {/* 메모 */}
            <div className="col-span-2">
              <Field label="메모">
                <Textarea
                  rows={2}
                  value={form.memo ?? ''}
                  onChange={(e) => set('memo', e.target.value)}
                  placeholder="기타 메모"
                />
              </Field>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-outline-variant/20">
            <Button variant="outline" onClick={() => router.back()}>취소</Button>
            <Button onClick={submit} disabled={loading}>
              {loading ? '저장 중...' : '미팅 등록'}
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
