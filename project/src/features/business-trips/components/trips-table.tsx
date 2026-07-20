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
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { useToast } from '@/hooks/use-toast';
import { deleteBusinessTrip } from '../api';
import type { BusinessTrip } from '../lib/types';

interface Props {
  rows: BusinessTrip[];
  onEdit: (row: BusinessTrip) => void;
}

// 정렬 가능한 컬럼 키
type SortKey =
  | 'name_snapshot'
  | 'source_country_code'
  | 'target_country_code'
  | 'start_date'
  | 'level'
  | 'company'
  | 'group_code'
  | 'gsr_no';

type SortDir = 'asc' | 'desc';
type SortState = { key: SortKey; dir: SortDir };

export function TripsTable({ rows, onEdit }: Props) {
  const [query, setQuery] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [sort, setSort] = useState<SortState>({ key: 'start_date', dir: 'desc' });
  const [confirmTarget, setConfirmTarget] = useState<BusinessTrip | null>(null);
  const { toast } = useToast();
  const qc = useQueryClient();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [
        r.name_snapshot,
        r.source_country_code,
        r.target_country_code,
        r.company,
        r.group_code,
        r.model_name?.join(' '),
        r.gsr_no,
        r.source_branch?.join(' '),
        r.target_branch?.join(' '),
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [rows, query]);

  useEffect(() => {
    setPageIndex(0);
  }, [query, sort]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      // null 은 항상 뒤로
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
    mutationFn: (id: string) => deleteBusinessTrip(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['business-trips'] });
      toast({ title: 'Trip deleted' });
      setConfirmTarget(null);
    },
    onError: (e: unknown) => {
      toast({
        title: 'Error',
        description: e instanceof Error ? e.message : 'Delete failed',
        variant: 'destructive',
      });
    },
  });

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by name, country, branch, company, model, GSR..."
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
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="name_snapshot" sort={sort} setSort={setSort}>
                    Name
                  </SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="source_country_code" sort={sort} setSort={setSort}>
                    Source
                  </SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="target_country_code" sort={sort} setSort={setSort}>
                    Target
                  </SortHeader>
                </TableHead>
                <TableHead className="w-[110px] whitespace-nowrap">
                  <SortHeader sortKey="start_date" sort={sort} setSort={setSort}>
                    Period
                  </SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap text-right">
                  <SortHeader sortKey="level" sort={sort} setSort={setSort} align="right">
                    Level
                  </SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="company" sort={sort} setSort={setSort}>
                    Company
                  </SortHeader>
                </TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="group_code" sort={sort} setSort={setSort}>
                    Group
                  </SortHeader>
                </TableHead>
                <TableHead className="min-w-[180px] whitespace-nowrap">Model</TableHead>
                <TableHead className="whitespace-nowrap">
                  <SortHeader sortKey="gsr_no" sort={sort} setSort={setSort}>
                    GSR
                  </SortHeader>
                </TableHead>
                <TableHead className="w-[60px] whitespace-nowrap text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={10}
                    className="h-24 text-center text-sm text-muted-foreground"
                  >
                    {rows.length === 0 ? 'No trips yet.' : 'No matches.'}
                  </TableCell>
                </TableRow>
              ) : (
                paged.map((r) => (
                  <TableRow
                    key={r.id}
                    className="cursor-pointer"
                    onClick={() => onEdit(r)}
                  >
                    <TableCell className="whitespace-nowrap font-medium">
                      {r.name_snapshot}
                    </TableCell>
                    <TableCell>
                      <SiteCell country={r.source_country_code} branches={r.source_branch} />
                    </TableCell>
                    <TableCell>
                      <SiteCell country={r.target_country_code} branches={r.target_branch} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs tabular-nums">
                      <div className="flex flex-col leading-tight">
                        <span>{r.start_date}</span>
                        <span className="text-muted-foreground">~ {r.end_date}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.level ?? '-'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{r.company ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.group_code ?? '-'}</TableCell>
                    <TableCell>
                      {r.model_name && r.model_name.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {r.model_name.map((m) => (
                            <span
                              key={m}
                              className="whitespace-nowrap rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary"
                            >
                              {m}
                            </span>
                          ))}
                        </div>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{r.gsr_no ?? '-'}</TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => setConfirmTarget(r)}
                        disabled={del.isPending}
                        aria-label="Delete"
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

      <ConfirmDialog
        open={!!confirmTarget}
        onOpenChange={(o) => {
          if (!o) setConfirmTarget(null);
        }}
        title="Delete trip?"
        description={
          confirmTarget
            ? `${confirmTarget.name_snapshot}\n${confirmTarget.start_date} ~ ${confirmTarget.end_date}\n\nThis cannot be undone.`
            : undefined
        }
        confirmLabel="Delete"
        variant="destructive"
        pending={del.isPending}
        onConfirm={() => {
          if (confirmTarget) del.mutate(confirmTarget.id);
        }}
      />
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

function SiteCell({
  country,
  branches,
}: {
  country: string | null;
  branches: string[];
}) {
  if (!country && (!branches || branches.length === 0)) {
    return <span className="text-muted-foreground">-</span>;
  }
  return (
    <div className="flex flex-col gap-1">
      {country && (
        <span className="text-xs font-bold tabular-nums tracking-wide text-foreground">
          {country}
        </span>
      )}
      {branches && branches.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {branches.map((b) => (
            <span
              key={b}
              className="whitespace-nowrap rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary"
            >
              {b}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
