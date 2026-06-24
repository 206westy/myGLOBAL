'use client';

import { useState } from 'react';
import { Plane, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AddTripDialog } from '@/features/business-trips/components/add-trip-dialog';

export default function WorkspaceBusinessTripsPage() {
  const [open, setOpen] = useState(false);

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
        <Button onClick={() => setOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add Trip
        </Button>
      </header>

      <div className="rounded-xl border border-dashed border-outline-variant/40 bg-card p-12 text-center text-sm text-muted-foreground">
        List, calendar and other views will be added later. Use the &quot;Add Trip&quot;
        button at the top right to enter data.
      </div>

      <AddTripDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
