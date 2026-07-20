'use client';

import { Trash2, Paperclip, Download, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { deleteAttachment } from '../../api';
import { formatBytes, publicUrl } from '../../lib/attachments';
import { MEETINGS_KEY } from '../../hooks/use-meetings';
import type { VocAttachment } from '../../lib/types';

interface Props {
  attachments: VocAttachment[];
  readonly?: boolean;
}

export function AttachmentList({ attachments, readonly }: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();

  const del = useMutation({
    mutationFn: ({ id, path }: { id: string; path: string }) =>
      deleteAttachment(id, path),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: MEETINGS_KEY });
      toast({ title: '첨부 파일이 삭제되었습니다.' });
    },
    onError: (e: Error) =>
      toast({ title: '오류', description: e.message, variant: 'destructive' }),
  });

  if (!attachments.length) return null;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';

  async function handleDownload(a: VocAttachment) {
    try {
      const res = await fetch(publicUrl(supabaseUrl, a.file_path));
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objUrl;
      link.download = a.file_name;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(objUrl), 100);
    } catch {
      toast({ title: '다운로드 오류', description: '파일을 가져올 수 없습니다.', variant: 'destructive' });
    }
  }

  return (
    <ul className="space-y-1.5">
      {attachments.map((a) => (
        <li
          key={a.id}
          className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm"
        >
          <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <button
            className="min-w-0 flex-1 truncate text-left text-primary hover:underline text-sm"
            onClick={() => handleDownload(a)}
          >
            {a.file_name}
          </button>
          <a
            href={publicUrl(supabaseUrl, a.file_path)}
            target="_blank"
            rel="noopener noreferrer"
            title="새 탭에서 미리보기"
            className="shrink-0 text-muted-foreground hover:text-primary"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 shrink-0 text-muted-foreground hover:text-primary"
            title="다운로드"
            onClick={() => handleDownload(a)}
          >
            <Download className="h-3.5 w-3.5" />
          </Button>
          {a.file_size && (
            <span className="shrink-0 text-xs text-muted-foreground">
              {formatBytes(a.file_size)}
            </span>
          )}
          {!readonly && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 shrink-0 text-destructive hover:text-destructive"
              disabled={del.isPending}
              onClick={() => del.mutate({ id: a.id, path: a.file_path })}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
