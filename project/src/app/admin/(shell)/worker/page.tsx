'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fetchPersonnel } from './api';
import { PersonnelTable } from './personnel-table';
import { PersonnelFormDialog } from './personnel-form-dialog';
import type { Personnel } from './types';

export default function AdminWorkerPage() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Personnel | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['personnel'],
    queryFn: fetchPersonnel,
  });

  const openCreate = () => {
    setEditing(null);
    setOpen(true);
  };

  const openEdit = (row: Personnel) => {
    setEditing(row);
    setOpen(true);
  };

  return (
    <div className="space-y-6 p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            <h1 className="font-headline text-2xl font-bold tracking-tight">Worker 관리</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            엔지니어/기술자 마스터 데이터를 등록·수정·삭제합니다. 데이터는 personnel 테이블에 저장됩니다.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" />
          인원 추가
        </Button>
      </header>

      {isLoading ? (
        <div className="rounded-xl border border-outline-variant/30 bg-card p-12 text-center text-sm text-muted-foreground">
          불러오는 중...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          데이터를 불러오지 못했습니다: {error instanceof Error ? error.message : '알 수 없는 오류'}
        </div>
      ) : (
        <PersonnelTable rows={data ?? []} onEdit={openEdit} />
      )}

      <PersonnelFormDialog open={open} onOpenChange={setOpen} initial={editing} />
    </div>
  );
}
