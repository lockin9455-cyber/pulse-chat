import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'

export async function GET(req: NextRequest) {
  const orderId = (req.nextUrl.searchParams.get('orderId') || '').trim()
  if (!orderId) {
    return NextResponse.json({ error: 'Missing orderId' }, { status: 400 })
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const apiKey = (process.env.FAMGATEWAY_API_KEY || '').trim()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!apiKey || !supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }

  const supabaseAdmin = createAdminClient(supabaseUrl, supabaseServiceKey)

  const { data: order } = await supabaseAdmin
    .from('payment_orders')
    .select('order_id, user_id, tier, status')
    .eq('order_id', orderId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  if (order.status === 'paid') {
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('plan_tier, subscription_ends_at')
      .eq('id', user.id)
      .maybeSingle()

    return NextResponse.json({
      status: 'paid',
      tier: profile?.plan_tier || order.tier,
      subscriptionEndsAt:
        profile?.subscription_ends_at ||
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    })
  }

  const verifyUrl = `https://famgateway.in/api/verify-order.php?api_key=${encodeURIComponent(
    apiKey
  )}&order_id=${encodeURIComponent(orderId)}`

  const fgRes = await fetch(verifyUrl, { cache: 'no-store' })
  const fgJson = await fgRes.json().catch(() => null)
  const remoteStatus = String(
    fgJson?.status || fgJson?.data?.status || ''
  ).toLowerCase()

  if (remoteStatus === 'success' || remoteStatus === 'paid') {
    const utr = String(fgJson?.data?.utr || fgJson?.utr || '').trim()
    const subscriptionEndsAt = new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000
    ).toISOString()

    await supabaseAdmin
      .from('payment_orders')
      .update({
        status: 'paid',
        utr: utr || null,
        paid_at: new Date().toISOString(),
      })
      .eq('order_id', orderId)

    await supabaseAdmin
      .from('profiles')
      .update({
        plan_tier: order.tier,
        subscription_ends_at: subscriptionEndsAt,
      })
      .eq('id', user.id)

    return NextResponse.json({
      status: 'paid',
      tier: order.tier,
      subscriptionEndsAt,
    })
  }

  if (remoteStatus === 'expired') {
    await supabaseAdmin
      .from('payment_orders')
      .update({ status: 'expired' })
      .eq('order_id', orderId)

    return NextResponse.json({ status: 'expired' })
  }

  return NextResponse.json({ status: 'pending' })
}
