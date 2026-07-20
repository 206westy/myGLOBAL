import { NextResponse } from 'next/server';
import { listModelLookup } from '@/features/business-trips/server/business-trips';

export async function GET() {
  try {
    return NextResponse.json(await listModelLookup());
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to load model lookup';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
