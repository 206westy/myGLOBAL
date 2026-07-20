'use client';

import {
  useState,
  useRef,
  useImperativeHandle,
  forwardRef,
  useEffect,
} from 'react';
import { Upload, X, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase/client';
import { createAttachment } from '../../api';
import {
  ATTACH_BUCKET,
  ALLOWED_ACCEPT,
  validateFile,
  formatBytes,
} from '../../lib/attachments';
import type { VocAttachment } from '../../lib/types';
import { AttachmentList } from './attachment-list';

export interface AttachmentFieldHandle {
  /** 저장된 meetingId로 pending 파일을 업로드+DB 등록 */
  flush: (meetingId: string) => Promise<void>;
}

interface Props {
  stage: 'pre' | 'result';
  meetingId: string | null;
  existing: VocAttachment[];
}

interface PendingFile {
  file: File;
}

const AttachmentField = forwardRef<AttachmentFieldHandle, Props>(
  ({ stage, meetingId, existing }, ref) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [pending, setPending] = useState<PendingFile[]>([]);
    const [dragOver, setDragOver] = useState(false);
    const [error, setError] = useState('');

    // meetingId가 생기면 즉시 flush (수정 모드)
    useEffect(() => {
      if (meetingId && pending.length) flush(meetingId);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [meetingId]);

    useImperativeHandle(ref, () => ({ flush }));

    async function flush(id: string) {
      if (!pending.length) return;
      for (const { file } of pending) {
        const rawExt = file.name.split('.').pop() ?? '';
        const safeExt = rawExt.replace(/[^a-zA-Z0-9]/g, '');
        const path = `${id}/${stage}/${crypto.randomUUID()}${safeExt ? '.' + safeExt : ''}`;
        const { error: upErr } = await supabase.storage
          .from(ATTACH_BUCKET)
          .upload(path, file, {
            contentType: file.type || 'application/octet-stream',
          });
        if (upErr) {
          setError(`${file.name}: ${upErr.message}`);
          continue;
        }
        await createAttachment(id, {
          stage,
          file_name: file.name,
          file_path: path,
          file_size: file.size,
          mime_type: file.type,
        });
      }
      setPending([]);
    }

    function handleFiles(files: File[]) {
      const errors: string[] = [];
      const valid: PendingFile[] = [];
      for (const f of files) {
        const err = validateFile(f);
        if (err) { errors.push(err); continue; }
        valid.push({ file: f });
      }
      if (errors.length) setError(errors.join(' / '));
      else setError('');
      setPending((p) => [...p, ...valid]);
    }

    return (
      <div className="space-y-3">
        <p className="text-sm font-medium text-foreground">
          {stage === 'pre' ? '사전 자료' : '결과 자료'}
        </p>

        {/* 기존 첨부 */}
        {existing.length > 0 && (
          <AttachmentList attachments={existing} />
        )}

        {/* 드롭 존 */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(Array.from(e.dataTransfer.files));
          }}
          className={[
            'flex flex-col items-center gap-2 rounded-xl border-2 border-dashed py-6 px-4 text-center transition-colors',
            dragOver
              ? 'border-primary bg-primary/5'
              : 'border-outline-variant/30 hover:border-primary/50 hover:bg-surface-container-low',
          ].join(' ')}
        >
          <Upload className="h-5 w-5 text-muted-foreground" />
          <div>
            <p className="text-xs text-foreground">파일을 여기에 끌어다 놓거나</p>
            <p className="text-xs text-muted-foreground">PDF · DOCX · XLSX · PPTX · PNG · JPG (최대 20MB)</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            파일 선택
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ALLOWED_ACCEPT}
            className="hidden"
            onChange={(e) => {
              handleFiles(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}
          />
        </div>

        {error && (
          <p className="text-xs text-destructive bg-destructive/10 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        {/* 대기 중인 파일 목록 */}
        {pending.length > 0 && (
          <ul className="space-y-1.5">
            {pending.map(({ file }, i) => (
              <li
                key={i}
                className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm"
              >
                <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="flex-1 truncate">{file.name}</span>
                <span className="text-xs text-muted-foreground shrink-0">
                  {formatBytes(file.size)}
                </span>
                <button
                  type="button"
                  onClick={() => setPending((p) => p.filter((_, j) => j !== i))}
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  },
);
AttachmentField.displayName = 'AttachmentField';

export { AttachmentField };
