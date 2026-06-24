'use client';

import { Plane } from 'lucide-react';

export default function WorkspaceBusinessTripsPage() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500 text-white shadow-sm">
        <Plane className="h-7 w-7" />
      </div>
      <h1 className="font-headline text-2xl font-bold text-foreground">Business Trips</h1>
      <p className="text-sm text-muted-foreground">
        Business Trip Management — coming soon.
      </p>
    </div>
  );
}
