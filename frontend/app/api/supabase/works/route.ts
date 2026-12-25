import { type NextRequest, NextResponse } from 'next/server';

import { readWorks } from '@/services/works';
import { parseWorkLimit } from '@/utils/workLimit';
export async function GET(req: NextRequest) {
  const limit = parseWorkLimit(req.nextUrl.searchParams.get('limit'));
  if (limit === null)
    return NextResponse.json(
      { error: 'Invalid limit parameter' },
      { status: 400 },
    );
  try {
    return NextResponse.json(await readWorks(limit));
  } catch {
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 },
    );
  }
}
