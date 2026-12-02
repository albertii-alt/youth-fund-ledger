import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireSession } from '@/lib/requireSession';

// GET /api/contributions/allocations?member_id=<uuid>&source_date=<YYYY-MM-DD>
// Returns all contribution rows that were allocated FROM the given source
// Sunday for the given member (any month). Powers the source-edit modal's
// allocation spread list. Treasurer-only.

export async function GET(req: NextRequest) {
  if (!await requireSession(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const memberId = searchParams.get('member_id');
  const sourceDate = searchParams.get('source_date');

  if (!memberId || !sourceDate || !/^\d{4}-\d{2}-\d{2}$/.test(sourceDate)) {
    return NextResponse.json({ error: 'member_id and source_date are required' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('contributions')
    .select('contribution_date, amount, note')
    .eq('member_id', memberId)
    .eq('allocated_from_date', sourceDate)
    .gt('amount', 0)
    .order('contribution_date');

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ allocations: data ?? [] });
}
