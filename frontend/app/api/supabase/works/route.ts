import { type NextRequest, NextResponse } from 'next/server';

import { readWorks } from '@/services/works';
import { parseWorkPage } from '@/utils/workLimit';
export async function GET(req: NextRequest) {
  const page = parseWorkPage(req.nextUrl.searchParams);
  if (!page)
    return NextResponse.json({ error: 'Invalid pagination' }, { status: 400 });
  try {
    return NextResponse.json(await readWorks(page.limit, page.before));
  } catch {
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 },
    );
  }
}
