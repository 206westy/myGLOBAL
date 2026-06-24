'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plane, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fetchBusinessTrips } from '@/features/business-trips/api';
import { TripFormDialog } from '@/features/business-trips/components/trip-form-dialog';
import { TripsTable } from '@/features/business-trips/components/trips-table';
import type { BusinessTrip } from '@/features/business-trips/lib/types';

export default function WorkspaceBusinessTripsPage() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BusinessTrip | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['business-trips'],
    queryFn: fetchBusinessTrips,
  });

  const openCreate = () => {
    setEditing(null);
    setOpen(true);
  };

  const openEdit = (row: BusinessTrip) => {
    setEditing(row);
    setOpen(true);
  };

  return (
    <div className="space-y-6 p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Plane className="h-5 w-5 text-sky-500" />
            <h1 className="font-headline text-2xl font-bold tracking-tight">
              Business Trips
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Business Trip Management. Linked to the personnel master.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add Trip
        </Button>
      </header>

      {isLoading ? (
        <div className="rounded-xl border border-outline-variant/30 bg-card p-12 text-center text-sm text-muted-foreground">
          Loading...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          {error instanceof Error ? error.message : 'Failed to load trips'}
        </div>
      ) : (
        <TripsTable rows={data ?? []} onEdit={openEdit} />
      )}

      <TripFormDialog open={open} onOpenChange={setOpen} initial={editing} />
    </div>
  );
}
