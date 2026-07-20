'use client';

import { Suspense } from 'react';
import { MeetingList } from '@/features/myvoc/components/meetings/meeting-list';

export default function WorkspaceMyVocMeetingsPage() {
  return (
    <Suspense>
      <MeetingList />
    </Suspense>
  );
}
