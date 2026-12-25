import { NextResponse } from 'next/server';

import { readCategories } from '@/services/works';

export async function GET() {
  try {
    return NextResponse.json(await readCategories());
  } catch {
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 },
    );
  }
}
