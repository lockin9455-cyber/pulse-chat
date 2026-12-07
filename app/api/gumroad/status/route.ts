import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan_tier, subscription_ends_at')
    .eq('id', user.id)
    .maybeSingle()

  return NextResponse.json({
    userId: user.id,
    planTier: profile?.plan_tier || 'free',
    subscriptionEndsAt: profile?.subscription_ends_at || null,
  })
}
