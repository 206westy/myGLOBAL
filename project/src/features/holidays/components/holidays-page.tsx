'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarRange, Plus, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import {
  deleteHolidayCountry,
  fetchHolidayCountries,
  updateHolidayCountry,
} from '../api';
import type { HolidayCountry } from '../lib/types';
import { HolidayCountryFormDialog } from './holiday-country-form-dialog';
import { HolidayCalendar } from './holiday-calendar';

export function HolidaysPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<HolidayCountry | null>(null);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['holiday-countries'],
    queryFn: fetchHolidayCountries,
  });

  const countries = useMemo(() => data ?? [], [data]);
  const enabledCountries = useMemo(() => countries.filter((c) => c.enabled), [countries]);

  useEffect(() => {
    if (!selectedCode && enabledCountries.length > 0) {
      setSelectedCode(enabledCountries[0].country_code);
    }
    if (
      selectedCode &&
      enabledCountries.length > 0 &&
      !enabledCountries.some((c) => c.country_code === selectedCode)
    ) {
      setSelectedCode(enabledCountries[0].country_code);
    }
  }, [enabledCountries, selectedCode]);

  const toggleMutation = useMutation({
    mutationFn: (c: HolidayCountry) =>
      updateHolidayCountry(c.country_code, { enabled: !c.enabled }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['holiday-countries'] });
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
    mutationFn: (code: string) => deleteHolidayCountry(code),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['holiday-countries'] });
      toast({ title: '삭제 완료' });
    },
    onError: (e: unknown) => {
      toast({
        title: '오류',
        description: e instanceof Error ? e.message : '삭제 실패',
        variant: 'destructive',
      });
    },
  });

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (c: HolidayCountry) => {
    setEditing(c);
    setDialogOpen(true);
  };

  const selected = countries.find((c) => c.country_code === selectedCode) ?? null;

  return (
    <div className="space-y-6 p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CalendarRange className="h-5 w-5 text-primary" />
            <h1 className="font-headline text-2xl font-bold tracking-tight">
              글로벌 공휴일 관리
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Google Calendar 임포트 + 수동 오버라이드. 외부망 PC 에서 sync 스크립트로
            SQL 을 생성해 Supabase 에 적용하면 캘린더에 나타납니다.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" />
          국가 추가
        </Button>
      </header>

      {isLoading ? (
        <div className="rounded-xl border border-outline-variant/30 bg-card p-12 text-center text-sm text-muted-foreground">
          불러오는 중...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          {error instanceof Error ? error.message : '국가 목록 조회 실패'}
        </div>
      ) : countries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant/40 bg-card p-12 text-center text-sm text-muted-foreground">
          등록된 국가가 없습니다. 우측 상단 &quot;국가 추가&quot; 버튼으로 시작하세요.
        </div>
      ) : (
        <>
          <section className="rounded-xl border border-outline-variant/30 bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[100px]">코드</TableHead>
                  <TableHead>표시명</TableHead>
                  <TableHead className="w-[100px]">상태</TableHead>
                  <TableHead>비고</TableHead>
                  <TableHead className="w-[140px] text-right">액션</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {countries.map((c) => (
                  <TableRow
                    key={c.country_code}
                    className={
                      selectedCode === c.country_code && c.enabled
                        ? 'bg-primary/5'
                        : undefined
                    }
                    onClick={() => {
                      if (c.enabled) setSelectedCode(c.country_code);
                    }}
                    style={{ cursor: c.enabled ? 'pointer' : 'default' }}
                  >
                    <TableCell className="font-mono text-xs">{c.country_code}</TableCell>
                    <TableCell className="font-medium">{c.display_name}</TableCell>
                    <TableCell>
                      <Badge
                        variant={c.enabled ? 'default' : 'secondary'}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleMutation.mutate(c);
                        }}
                      >
                        {c.enabled ? '활성' : '비활성'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {c.note ?? '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(c);
                          }}
                          aria-label="수정"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (
                              confirm(
                                `${c.display_name} (${c.country_code})\n국가와 연관된 모든 오버라이드가 함께 삭제됩니다. 진행하시겠습니까?`,
                              )
                            ) {
                              deleteMutation.mutate(c.country_code);
                            }
                          }}
                          disabled={deleteMutation.isPending}
                          aria-label="삭제"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>

          {selected && selected.enabled ? (
            <HolidayCalendar
              countryCode={selected.country_code}
              countryName={selected.display_name}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-outline-variant/40 bg-card p-10 text-center text-sm text-muted-foreground">
              활성화된 국가를 선택하면 캘린더가 표시됩니다.
            </div>
          )}
        </>
      )}

      <HolidayCountryFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing}
        existingCodes={countries.map((c) => c.country_code)}
      />
    </div>
  );
}
