import { NextResponse } from 'next/server';
import {
  insertBusinessTrip,
  listBusinessTrips,
} from '@/features/business-trips/server/business-trips';
import type { BusinessTripInput } from '@/features/business-trips/lib/types';

export async function GET() {
  try {
    return NextResponse.json(await listBusinessTrips());
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to list trips';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as BusinessTripInput;
    return NextResponse.json(await insertBusinessTrip(input), { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to add trip';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
