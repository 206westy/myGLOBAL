'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, Save, Search, Trash2, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  deleteModelSeries,
  fetchModelRows,
  saveModelSeries,
} from '../api';
import type { ModelRow } from '../lib/types';

export function ModelPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [query, setQuery] = useState('');
  const [onlyUnmapped, setOnlyUnmapped] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  // model_name → 인풋 임시값 (dirty 추적)
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  // 삭제 confirm 대상
  const [confirmTarget, setConfirmTarget] = useState<ModelRow | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['model-rows'],
    queryFn: fetchModelRows,
  });

  const rows = useMemo(() => data ?? [], [data]);

  const unmappedCount = useMemo(
    () => rows.filter((r) => !r.series).length,
    [rows],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyUnmapped && r.series) return false;
      if (!q) return true;
      return (
        r.model_name.toLowerCase().includes(q) ||
        (r.series ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, query, onlyUnmapped]);

  useEffect(() => {
    setPageIndex(0);
  }, [query, onlyUnmapped]);

  const paged = useMemo(
    () => filtered.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
    [filtered, pageIndex, pageSize],
  );

  const saveMutation = useMutation({
    mutationFn: (input: { model_name: string; series: string }) =>
      saveModelSeries(input),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['model-rows'] });
      setDrafts((d) => {
        const next = { ...d };
        delete next[vars.model_name];
        return next;
      });
      toast({ title: '저장 완료', description: `${vars.model_name} → ${vars.series}` });
    },
    onError: (e: unknown) => {
      toast({
        title: '오류',
        description: e instanceof Error ? e.message : '저장 실패',
        variant: 'destructive',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (modelName: string) => deleteModelSeries(modelName),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['model-rows'] });
      toast({ title: '시리즈 매핑 삭제 완료' });
      setConfirmTarget(null);
    },
    onError: (e: unknown) => {
      toast({
        title: '오류',
        description: e instanceof Error ? e.message : '삭제 실패',
        variant: 'destructive',
      });
    },
  });

  const valueFor = (r: ModelRow): string =>
    drafts[r.model_name] ?? r.series ?? '';

  const isDirty = (r: ModelRow): boolean => {
    const v = drafts[r.model_name];
    if (v === undefined) return false;
    return v.trim() !== (r.series ?? '');
  };

  return (
    <div className="space-y-6 p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Boxes className="h-5 w-5 text-primary" />
            <h1 className="font-headline text-2xl font-bold tracking-tight">
              Model 관리
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            lu_models 의 모델명에 시리즈를 매핑합니다. 예시:
            <code className="mx-1 rounded bg-muted px-1.5 py-0.5 text-xs">
              FANTAS → F100
            </code>
          </p>
        </div>
      </header>

      {isLoading ? (
        <div className="rounded-xl border border-outline-variant/30 bg-card p-12 text-center text-sm text-muted-foreground">
          불러오는 중...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          {error instanceof Error ? error.message : '데이터를 불러오지 못했습니다'}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[280px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="모델명/시리즈로 검색"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button
              variant={onlyUnmapped ? 'default' : 'outline'}
              size="sm"
              onClick={() => setOnlyUnmapped((v) => !v)}
            >
              미매핑만 보기
              <Badge variant="secondary" className="ml-2">
                {unmappedCount}
              </Badge>
            </Button>
          </div>

          <div className="rounded-xl border border-outline-variant/30 bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">모델명 (lu_models.name)</TableHead>
                    <TableHead className="w-[240px] whitespace-nowrap">Series</TableHead>
                    <TableHead className="w-[80px] whitespace-nowrap text-right">Code 수</TableHead>
                    <TableHead className="w-[120px] whitespace-nowrap text-right">액션</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="h-24 text-center text-sm text-muted-foreground"
                      >
                        {rows.length === 0
                          ? 'lu_models 에 등록된 모델이 없습니다.'
                          : '결과 없음'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    paged.map((r) => {
                      const dirty = isDirty(r);
                      const mapped = !!r.series;
                      const orphan = r.code_count === 0;
                      return (
                        <TableRow
                          key={r.model_name}
                          className={cn(orphan && 'bg-amber-50/40 dark:bg-amber-950/10')}
                        >
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className={cn('font-medium', orphan && 'text-amber-900 dark:text-amber-200')}>
                                {r.model_name}
                              </span>
                              {mapped && !dirty && (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              )}
                              {orphan && (
                                <Badge variant="outline" className="text-[10px]">
                                  orphan
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Input
                              value={valueFor(r)}
                              onChange={(e) =>
                                setDrafts((d) => ({ ...d, [r.model_name]: e.target.value }))
                              }
                              placeholder="예: F100"
                              className={cn(dirty && 'border-amber-400 focus-visible:ring-amber-400')}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && dirty) {
                                  const v = valueFor(r).trim();
                                  if (v.length > 0) {
                                    saveMutation.mutate({
                                      model_name: r.model_name,
                                      series: v,
                                    });
                                  }
                                }
                              }}
                            />
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <span className={cn(r.code_count === 0 && 'text-muted-foreground')}>
                              {r.code_count}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant={dirty ? 'default' : 'ghost'}
                                size="sm"
                                disabled={
                                  !dirty ||
                                  valueFor(r).trim().length === 0 ||
                                  saveMutation.isPending
                                }
                                onClick={() => {
                                  const v = valueFor(r).trim();
                                  if (v.length === 0) return;
                                  saveMutation.mutate({
                                    model_name: r.model_name,
                                    series: v,
                                  });
                                }}
                                aria-label="저장"
                              >
                                <Save className="h-3.5 w-3.5" />
                              </Button>
                              {mapped && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:text-destructive"
                                  onClick={() => setConfirmTarget(r)}
                                  disabled={deleteMutation.isPending}
                                  aria-label="시리즈 매핑 삭제"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {filtered.length > 0 && (
              <div className="border-t border-outline-variant/30">
                <DataTablePagination
                  pageIndex={pageIndex}
                  pageSize={pageSize}
                  totalRows={filtered.length}
                  onPageChange={setPageIndex}
                  onPageSizeChange={setPageSize}
                />
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmTarget}
        onOpenChange={(o) => {
          if (!o) setConfirmTarget(null);
        }}
        title="시리즈 매핑 삭제?"
        description={
          confirmTarget
            ? `${confirmTarget.model_name} → ${confirmTarget.series}\n\n매핑을 삭제하시겠습니까?`
            : undefined
        }
        confirmLabel="Delete"
        variant="destructive"
        pending={deleteMutation.isPending}
        onConfirm={() => {
          if (confirmTarget) deleteMutation.mutate(confirmTarget.model_name);
        }}
      />
    </div>
  );
}
