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
import { Badge } from '@/components/ui/badge';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { useToast } from '@/hooks/use-toast';
import { deleteBranch } from '../api';
import type { Branch } from '../lib/types';

interface Props {
  rows: Branch[];
  onEdit: (row: Branch) => void;
}

export function BranchTable({ rows, onEdit }: Props) {
  const [query, setQuery] = useState('');
  const [onlyUnmapped, setOnlyUnmapped] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const { toast } = useToast();
  const qc = useQueryClient();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyUnmapped && r.office) return false;
      if (!q) return true;
      return [r.customer_line_name, r.office, r.rision, r.country_code]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [rows, query, onlyUnmapped]);

  // 필터 변경 시 첫 페이지로 리셋
  useEffect(() => {
    setPageIndex(0);
  }, [query, onlyUnmapped]);

  const paged = useMemo(
    () => filtered.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
    [filtered, pageIndex, pageSize],
  );

  const unmappedCount = useMemo(() => rows.filter((r) => !r.office).length, [rows]);

  const del = useMutation({
    mutationFn: (id: string) => deleteBranch(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['branches'] });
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
            placeholder="Name, Branch, Rision, Country 로 검색"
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
                <TableHead>Customer Line Name</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Rision</TableHead>
                <TableHead>Country</TableHead>
                <TableHead className="w-[100px] text-right">액션</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-sm text-muted-foreground">
                    {rows.length === 0 ? '등록된 항목이 없습니다.' : '결과 없음'}
                  </TableCell>
                </TableRow>
              ) : (
                paged.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.customer_line_name}</TableCell>
                    <TableCell>
                      {r.office ?? (
                        <span className="text-xs text-muted-foreground italic">미매핑</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {r.rision ?? (
                        <span className="text-xs text-muted-foreground italic">-</span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{r.country_code ?? '-'}</TableCell>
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
                            if (
                              confirm(
                                `${r.customer_line_name} 을(를) 삭제하시겠습니까?\n\n주의: 이 브랜치를 참조하던 인원/CIP 의 branch_id 가 null 로 설정됩니다.`,
                              )
                            ) {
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
