import { NextResponse } from 'next/server';
import {
  patchBusinessTrip,
  removeBusinessTrip,
} from '@/features/business-trips/server/business-trips';
import type { BusinessTripInput } from '@/features/business-trips/lib/types';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const input = (await request.json()) as Partial<BusinessTripInput>;
    return NextResponse.json(await patchBusinessTrip(id, input));
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update trip';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    await removeBusinessTrip(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to delete trip';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
