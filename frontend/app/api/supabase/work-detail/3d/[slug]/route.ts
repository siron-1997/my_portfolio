import { type NextRequest, NextResponse } from 'next/server';

import { readDetail } from '@/services/works';

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.pathname.split('/').pop();
  if (!slug)
    return NextResponse.json({ error: 'Missing slug' }, { status: 400 });
  try {
    return NextResponse.json(await readDetail(slug));
  } catch {
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 },
    );
  }
}
