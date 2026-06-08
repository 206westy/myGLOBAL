import { NextResponse } from 'next/server';
import {
  listBusinessTypes,
  listCustomers,
  listCustomerLines,
} from '@/features/myvoc/server/lookups';

// BFF: 룩업 단일 진입점. ?kind=business_types|customers|customer_lines

export async function GET(request: Request) {
  const kind = new URL(request.url).searchParams.get('kind');
  try {
    switch (kind) {
      case 'business_types':
        return NextResponse.json(await listBusinessTypes());
      case 'customers':
        return NextResponse.json(await listCustomers());
      case 'customer_lines':
        return NextResponse.json(await listCustomerLines());
      default:
        return NextResponse.json(
          { error: `알 수 없는 kind: ${kind}` },
          { status: 400 },
        );
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : '룩업 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
