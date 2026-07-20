'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building, Save, Search, Trash2, Check } from 'lucide-react';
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
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  deleteCompanyNormalization,
  fetchCompanyRows,
  saveCompanyNormalization,
} from '../api';
import type { CompanyRow } from '../lib/types';

export function CompanyPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [query, setQuery] = useState('');
  const [onlyUnmapped, setOnlyUnmapped] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  // raw_name → 인풋 임시값 (dirty 추적)
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const { data, isLoading, error } = useQuery({
    queryKey: ['company-rows'],
    queryFn: fetchCompanyRows,
  });

  const rows = useMemo(() => data ?? [], [data]);

  const unmappedCount = useMemo(
    () => rows.filter((r) => !r.normalized_name).length,
    [rows],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyUnmapped && r.normalized_name) return false;
      if (!q) return true;
      return (
        r.raw_name.toLowerCase().includes(q) ||
        (r.normalized_name ?? '').toLowerCase().includes(q)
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
    mutationFn: (input: { raw_name: string; normalized_name: string }) =>
      saveCompanyNormalization(input),
    onSuccess: (result, vars) => {
      qc.invalidateQueries({ queryKey: ['company-rows'] });
      // 기존 personnel.company 갱신이 함께 일어났으므로 인원 페이지/자동완성 캐시도 무효화
      qc.invalidateQueries({ queryKey: ['personnel'] });
      qc.invalidateQueries({ queryKey: ['lu_personnel'] });
      setDrafts((d) => {
        const next = { ...d };
        delete next[vars.raw_name];
        return next;
      });
      const updated = result.personnel_updated;
      toast({
        title: '저장 완료',
        description:
          updated > 0
            ? `${vars.raw_name} → ${vars.normalized_name} · 인원 ${updated}명 자동 갱신`
            : vars.raw_name,
      });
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
    mutationFn: (rawName: string) => deleteCompanyNormalization(rawName),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company-rows'] });
      toast({ title: '매핑 삭제 완료' });
    },
    onError: (e: unknown) => {
      toast({
        title: '오류',
        description: e instanceof Error ? e.message : '삭제 실패',
        variant: 'destructive',
      });
    },
  });

  const valueFor = (r: CompanyRow): string =>
    drafts[r.raw_name] ?? r.normalized_name ?? '';

  const isDirty = (r: CompanyRow): boolean => {
    const v = drafts[r.raw_name];
    if (v === undefined) return false;
    return v.trim() !== (r.normalized_name ?? '');
  };

  return (
    <div className="space-y-6 p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Building className="h-5 w-5 text-primary" />
            <h1 className="font-headline text-2xl font-bold tracking-tight">
              Company 정규화
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            lu_personnel 의 원본 회사명에 정규화 이름을 매핑합니다. 예시:
            <code className="mx-1 rounded bg-muted px-1.5 py-0.5 text-xs">
              주식회사 에스에이엠 → SAM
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
                placeholder="원본명/정규화명으로 검색"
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
              미정규화만 보기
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
                    <TableHead>원본 회사명 (lu_personnel.company)</TableHead>
                    <TableHead className="w-[260px]">정규화 이름</TableHead>
                    <TableHead className="w-[80px] text-right">인원</TableHead>
                    <TableHead className="w-[140px] text-right">액션</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-24 text-center text-sm text-muted-foreground">
                        {rows.length === 0
                          ? 'lu_personnel 에 등록된 회사가 없습니다.'
                          : '결과 없음'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    paged.map((r) => {
                      const dirty = isDirty(r);
                      const mapped = !!r.normalized_name;
                      const orphan = r.count === 0;
                      return (
                        <TableRow
                          key={r.raw_name}
                          className={cn(orphan && 'bg-amber-50/40 dark:bg-amber-950/10')}
                        >
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className={cn('font-medium', orphan && 'text-amber-900 dark:text-amber-200')}>
                                {r.raw_name}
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
                                setDrafts((d) => ({ ...d, [r.raw_name]: e.target.value }))
                              }
                              placeholder="예: SAM"
                              className={cn(dirty && 'border-amber-400 focus-visible:ring-amber-400')}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && dirty) {
                                  const v = valueFor(r).trim();
                                  if (v.length > 0) {
                                    saveMutation.mutate({
                                      raw_name: r.raw_name,
                                      normalized_name: v,
                                    });
                                  }
                                }
                              }}
                            />
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <span className={cn(r.count === 0 && 'text-muted-foreground')}>
                              {r.count}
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
                                    raw_name: r.raw_name,
                                    normalized_name: v,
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
                                  onClick={() => {
                                    if (
                                      confirm(
                                        `${r.raw_name}\n매핑 (${r.normalized_name}) 을 삭제하시겠습니까?`,
                                      )
                                    ) {
                                      deleteMutation.mutate(r.raw_name);
                                    }
                                  }}
                                  disabled={deleteMutation.isPending}
                                  aria-label="매핑 삭제"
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
    </div>
  );
}
