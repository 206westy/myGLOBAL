'use client';

import { Trash2, Paperclip } from 'lucide-react';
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

  return (
    <ul className="space-y-1.5">
      {attachments.map((a) => (
        <li
          key={a.id}
          className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm"
        >
          <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <a
            href={publicUrl(supabaseUrl, a.file_path)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 flex-1 truncate text-primary hover:underline"
          >
            {a.file_name}
          </a>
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
