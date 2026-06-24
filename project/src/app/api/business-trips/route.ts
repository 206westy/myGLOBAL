import { NextResponse } from 'next/server';
import { insertBusinessTrip } from '@/features/business-trips/server/business-trips';
import type { BusinessTripInput } from '@/features/business-trips/lib/types';

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as BusinessTripInput;
    return NextResponse.json(await insertBusinessTrip(input), { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to add trip';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
