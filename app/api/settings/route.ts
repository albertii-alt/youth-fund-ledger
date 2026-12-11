import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { supabase } from '@/lib/supabaseClient';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireSession } from '@/lib/requireSession';

export async function GET() {
  const { data, error } = await supabase
    .from('settings')
    .select('cash_on_hand, gcash_balance, missing_amount')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest) {
  if (!await requireSession(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json() as {
    cash_on_hand?: number;
    gcash_balance?: number;
    missing_amount?: number;
  };

  const updates: Record<string, number> = {};

  for (const key of ['cash_on_hand', 'gcash_balance', 'missing_amount'] as const) {
    if (key in body) {
      const v = Number(body[key]);
      if (isNaN(v) || v < 0) {
        return NextResponse.json({ error: `${key} must be a non-negative number` }, { status: 400 });
      }
      updates[key] = v;
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('settings')
    .update(updates)
    .eq('id', 1)
    .select('cash_on_hand, gcash_balance, missing_amount')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
