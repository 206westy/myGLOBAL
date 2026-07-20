import { NextResponse } from 'next/server';
import { listPersonnelForPicker } from '@/features/business-trips/server/business-trips';

export async function GET() {
  try {
    return NextResponse.json(await listPersonnelForPicker());
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to load personnel picker';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
