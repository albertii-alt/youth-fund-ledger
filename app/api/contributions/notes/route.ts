import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireSession } from '@/lib/requireSession';
import { sundaysInMonth, toDateString } from '@/lib/dates';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!await requireSession(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const year = parseInt(searchParams.get('year') ?? '');
  const month = parseInt(searchParams.get('month') ?? '');

  if (isNaN(year) || isNaN(month)) {
    return NextResponse.json({ error: 'year and month are required' }, { status: 400 });
  }

  const sundays = sundaysInMonth(year, month).map(toDateString);
  if (sundays.length === 0) {
    return NextResponse.json({ notes: [] });
  }

  const { data, error } = await supabaseAdmin
    .from('contributions')
    .select('member_id, contribution_date, note')
    .in('contribution_date', sundays)
    .not('note', 'is', null)
    .neq('note', '');

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ notes: data });
}
