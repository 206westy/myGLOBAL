'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2, Search } from 'lucide-react';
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
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { useToast } from '@/hooks/use-toast';
import { deletePersonnel } from '../api';
import type { Personnel } from '../lib/types';

interface Props {
  rows: Personnel[];
  onEdit: (row: Personnel) => void;
}

export function PersonnelTable({ rows, onEdit }: Props) {
  const [query, setQuery] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const { toast } = useToast();
  const qc = useQueryClient();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [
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
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [rows, query]);

  // 검색어 변경 시 첫 페이지로 리셋
  useEffect(() => {
    setPageIndex(0);
  }, [query]);

  const paged = useMemo(
    () => filtered.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
    [filtered, pageIndex, pageSize],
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
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="사번, 이름, 회사, 브랜치, 국가, 직무로 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="rounded-xl border border-outline-variant/30 bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table className="w-auto min-w-full">
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap">사번</TableHead>
                <TableHead className="whitespace-nowrap">이름</TableHead>
                <TableHead className="whitespace-nowrap text-right">레벨</TableHead>
                <TableHead className="whitespace-nowrap">회사</TableHead>
                <TableHead className="whitespace-nowrap">국가</TableHead>
                <TableHead className="whitespace-nowrap">부서</TableHead>
                <TableHead className="whitespace-nowrap">Division</TableHead>
                <TableHead className="whitespace-nowrap">브랜치</TableHead>
                <TableHead className="whitespace-nowrap">직무</TableHead>
                <TableHead className="whitespace-nowrap">입사일</TableHead>
                <TableHead className="whitespace-nowrap">퇴사일</TableHead>
                <TableHead className="whitespace-nowrap">멀티모델 1</TableHead>
                <TableHead className="whitespace-nowrap">멀티모델 2</TableHead>
                <TableHead className="whitespace-nowrap">멀티모델 3</TableHead>
                <TableHead className="whitespace-nowrap">멀티모델 4</TableHead>
                <TableHead className="w-[100px] whitespace-nowrap text-right">액션</TableHead>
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
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap font-mono text-xs">{r.worker_id}</TableCell>
                    <TableCell className="whitespace-nowrap font-medium">{r.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.engineer_level ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.company ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.country_code ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.subsidiary ?? '-'}</TableCell>
                    <TableCell>
                      {r.divisions && r.divisions.length > 0 ? (
                        <div className="grid grid-cols-2 gap-1">
                          {r.divisions.map((d) => (
                            <span
                              key={d}
                              className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-center text-xs font-semibold text-primary"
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
                        <div className="grid grid-cols-2 gap-1">
                          {r.branches.map((b) => (
                            <span
                              key={b}
                              className="whitespace-nowrap rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-center text-xs font-semibold text-primary"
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
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => onEdit(r)}
                          aria-label="수정"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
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
                      </div>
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
