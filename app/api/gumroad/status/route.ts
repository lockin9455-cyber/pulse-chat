import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'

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
    .select('plan_tier, trial_ends_at, subscription_ends_at')
    .eq('id', user.id)
    .maybeSingle()

  let planTier = profile?.plan_tier || 'trial'
  let subscriptionEndsAt = profile?.subscription_ends_at || null
  let isExpired = false

  if (
    (planTier === 'normal' || planTier === 'mega') &&
    subscriptionEndsAt &&
    new Date(subscriptionEndsAt).getTime() <= Date.now()
  ) {
    planTier = 'trial'
    subscriptionEndsAt = null
    isExpired = true

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey =
      process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

    if (supabaseUrl && serviceKey) {
      const admin = createAdminClient(supabaseUrl, serviceKey)
      await admin
        .from('profiles')
        .update({ plan_tier: 'trial', subscription_ends_at: null })
        .eq('id', user.id)
    }
  }

  return NextResponse.json({
    userId: user.id,
    planTier,
    trialEndsAt: profile?.trial_ends_at || null,
    subscriptionEndsAt,
    isExpired,
  })
}
