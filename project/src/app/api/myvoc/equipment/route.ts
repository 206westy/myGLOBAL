import { NextResponse } from 'next/server';
import {
  listEquipmentCountries,
  listEquipmentBusinessTypes,
  listEquipmentCustomers,
  listEquipmentCustomerLines,
} from '@/features/myvoc/server/lookups';

// BFF: equipment cascade 단일 진입점.
// ?level=countries | business_types(&country) | customers(&country&bt) | customer_lines(&country&bt&customer)

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const level = sp.get('level');
  const country = sp.get('country') ?? '';
  const bt = sp.get('bt') ?? '';
  const customer = sp.get('customer') ?? '';

  try {
    switch (level) {
      case 'countries':
        return NextResponse.json(await listEquipmentCountries());
      case 'business_types':
        return NextResponse.json(await listEquipmentBusinessTypes(country));
      case 'customers':
        return NextResponse.json(await listEquipmentCustomers(country, bt));
      case 'customer_lines':
        return NextResponse.json(
          await listEquipmentCustomerLines(country, bt, customer),
        );
      default:
        return NextResponse.json(
          { error: `알 수 없는 level: ${level}` },
          { status: 400 },
        );
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'cascade 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
