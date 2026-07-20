'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { deletePersonnel } from '../api';
import type { Personnel } from '../lib/types';

interface Props {
  rows: Personnel[];
  onEdit: (row: Personnel) => void;
}

// 정렬 가능한 컬럼 키 (배열/액션 컬럼은 제외)
type SortKey =
  | 'worker_id'
  | 'name'
  | 'engineer_level'
  | 'company'
  | 'country_code'
  | 'subsidiary'
  | 'job'
  | 'hire_date'
  | 'quit_date'
  | 'first_multi_model'
  | 'second_multi_model'
  | 'third_multi_model'
  | 'fourth_multi_model';

type SortDir = 'asc' | 'desc';
type SortState = { key: SortKey; dir: SortDir };

export function PersonnelTable({ rows, onEdit }: Props) {
  const [query, setQuery] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [sort, setSort] = useState<SortState>({ key: 'worker_id', dir: 'asc' });
  // false (default) = 현직자만 (quit_date null), true = 퇴직자만 (quit_date 있음)
  const [showRetired, setShowRetired] = useState(false);
  const { toast } = useToast();
  const qc = useQueryClient();

  const retiredCount = useMemo(
    () => rows.filter((r) => !!r.quit_date).length,
    [rows],
  );
  const activeCount = rows.length - retiredCount;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      // 재직 상태 필터
      const isRetired = !!r.quit_date;
      if (showRetired && !isRetired) return false;
      if (!showRetired && isRetired) return false;
      if (!q) return true;
      return [
        r.worker_id,
        r.name,
        r.company,
        r.branches?.join(' '),
        r.country_code,
        r.subsidiary,
        r.divisions?.join(' '),
        r.job,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [rows, query, showRetired]);

  // 검색어/정렬/필터 변경 시 첫 페이지로 리셋
  useEffect(() => {
    setPageIndex(0);
  }, [query, sort, showRetired]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      let cmp = 0;
      if (typeof av === 'number' && typeof bv === 'number') {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv));
      }
      return sort.dir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [filtered, sort]);

  const paged = useMemo(
    () => sorted.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
    [sorted, pageIndex, pageSize],
  );

  const del = useMutation({
    mutationFn: (id: number) => deletePersonnel(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['personnel'] });
      toast({ title: '삭제 완료' });
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '삭제 실패';
      toast({ title: '오류', description: msg, variant: 'destructive' });
    },
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[280px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="사번, 이름, 회사, 브랜치, 국가, 직무로 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button
          variant={showRetired ? 'default' : 'outline'}
          size="sm"
          onClick={() => setShowRetired((v) => !v)}
        >
          {showRetired ? '현직자 보기' : '퇴직자 보기'}
          <Badge variant="secondary" className="ml-2">
            {showRetired ? activeCount : retiredCount}
          </Badge>
        </Button>
      </div>

      <div className="rounded-xl border border-outline-variant/30 bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table className="w-auto min-w-full">
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="worker_id" sort={sort} setSort={setSort}>사번</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="name" sort={sort} setSort={setSort}>이름</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap text-right">
                  <SortHeader sortKey="engineer_level" sort={sort} setSort={setSort} align="right">레벨</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="company" sort={sort} setSort={setSort}>회사</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="country_code" sort={sort} setSort={setSort}>국가</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="subsidiary" sort={sort} setSort={setSort}>부서</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">Division</TableHead>
                <TableHead className="whitespace-nowrap">브랜치</TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="job" sort={sort} setSort={setSort}>직무</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="hire_date" sort={sort} setSort={setSort}>입사일</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="quit_date" sort={sort} setSort={setSort}>퇴사일</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="first_multi_model" sort={sort} setSort={setSort}>멀티모델 1</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="second_multi_model" sort={sort} setSort={setSort}>멀티모델 2</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="third_multi_model" sort={sort} setSort={setSort}>멀티모델 3</SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="fourth_multi_model" sort={sort} setSort={setSort}>멀티모델 4</SortHeader>
                </TableHead>
                <TableHead className="w-[60px] whitespace-nowrap text-right">액션</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={16} className="h-24 text-center text-sm text-muted-foreground">
                    {rows.length === 0 ? '등록된 인원이 없습니다.' : '검색 결과 없음'}
                  </TableCell>
                </TableRow>
              ) : (
                paged.map((r) => (
                  <TableRow
                    key={r.id}
                    className={cn(
                      'cursor-pointer',
                      // 퇴사일이 있으면 회색 처리 (퇴직자 표시)
                      r.quit_date &&
                        'bg-muted/40 text-muted-foreground line-through decoration-muted-foreground/40 hover:bg-muted/60',
                    )}
                    onClick={() => onEdit(r)}
                  >
                    <TableCell className="whitespace-nowrap font-mono text-xs">{r.worker_id}</TableCell>
                    <TableCell className="whitespace-nowrap font-medium">{r.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.engineer_level ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.company ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.country_code ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.subsidiary ?? '-'}</TableCell>
                    <TableCell>
                      {r.divisions && r.divisions.length > 0 ? (
                        <div className="flex gap-1 whitespace-nowrap">
                          {r.divisions.map((d) => (
                            <span
                              key={d}
                              className="inline-flex min-h-[22px] items-center justify-center rounded border border-primary/30 bg-primary/10 px-1.5 py-1 text-center text-xs font-semibold leading-none text-primary"
                            >
                              {d}
                            </span>
                          ))}
                        </div>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell>
                      {r.branches && r.branches.length > 0 ? (
                        <div className="flex gap-1 whitespace-nowrap">
                          {r.branches.map((b) => (
                            <span
                              key={b}
                              className="inline-flex min-h-[22px] items-center justify-center whitespace-nowrap rounded border border-primary/30 bg-primary/10 px-1.5 py-1 text-center text-xs font-semibold leading-none text-primary"
                            >
                              {b}
                            </span>
                          ))}
                        </div>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{r.job ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs tabular-nums">{r.hire_date ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs tabular-nums">{r.quit_date ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{r.first_multi_model ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{r.second_multi_model ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{r.third_multi_model ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{r.fourth_multi_model ?? '-'}</TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => {
                          if (confirm(`사번 ${r.worker_id} (${r.name}) 을(를) 삭제하시겠습니까?`)) {
                            del.mutate(r.id);
                          }
                        }}
                        disabled={del.isPending}
                        aria-label="삭제"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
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
  );
}

function SortHeader({
  sortKey,
  sort,
  setSort,
  align = 'left',
  children,
}: {
  sortKey: SortKey;
  sort: SortState;
  setSort: (s: SortState) => void;
  align?: 'left' | 'right';
  children: React.ReactNode;
}) {
  const active = sort.key === sortKey;
  const Icon = !active ? ChevronsUpDown : sort.dir === 'asc' ? ChevronUp : ChevronDown;
  const handleClick = () => {
    if (active) {
      setSort({ key: sortKey, dir: sort.dir === 'asc' ? 'desc' : 'asc' });
    } else {
      setSort({ key: sortKey, dir: 'asc' });
    }
  };
  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex w-full items-center gap-1 transition-colors hover:text-foreground ${
        align === 'right' ? 'justify-end' : 'justify-start'
      } ${active ? 'text-foreground' : ''}`}
    >
      <span>{children}</span>
      <Icon className={`h-3 w-3 ${active ? 'opacity-80' : 'opacity-40'}`} />
    </button>
  );
}
