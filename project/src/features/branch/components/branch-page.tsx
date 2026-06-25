'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fetchBranches } from '../api';
import { BranchTable } from './branch-table';
import { BranchFormDialog } from './branch-form-dialog';
import type { Branch } from '../lib/types';

export function BranchPage() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['branches'],
    queryFn: fetchBranches,
  });

  const openCreate = () => {
    setEditing(null);
    setOpen(true);
  };

  const openEdit = (row: Branch) => {
    setEditing(row);
    setOpen(true);
  };

  return (
    <div className="space-y-6 p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            <h1 className="font-headline text-2xl font-bold tracking-tight">Branch/Rision 관리</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Customer line ↔ Office / Rision 매핑 관리. SAP 임포트로 자동 생성된 항목의 Office 또는 Rision 이 비어있으면 채워주세요.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" />
          항목 추가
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
        <BranchTable rows={data ?? []} onEdit={openEdit} />
      )}

      <BranchFormDialog open={open} onOpenChange={setOpen} initial={editing} />
    </div>
  );
}
