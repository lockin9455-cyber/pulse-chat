import { NextRequest, NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  const expectedSellerId = (process.env.GUMROAD_SELLER_ID || '').trim()

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }

  const rawBody = await req.text()
  const params = new URLSearchParams(rawBody)

  const sellerId = (params.get('seller_id') || '').trim()
  console.log('GUMROAD_SELLER_ID:', sellerId)

  if (expectedSellerId && sellerId && sellerId !== expectedSellerId) {
    return NextResponse.json({ error: 'Invalid seller_id' }, { status: 403 })
  }

  const resourceName = params.get('resource_name') || 'sale'
  if (resourceName !== 'sale') {
    return NextResponse.json({ ok: true, ignored: resourceName }, { status: 200 })
  }

  let urlParamsObj: Record<string, string> = {}
  const rawUrlParams = params.get('url_params')
  if (rawUrlParams) {
    try {
      urlParamsObj = JSON.parse(rawUrlParams)
    } catch {
      // Ignore when url_params is sent as bracketed form keys
    }
  }

  const saleId = (params.get('sale_id') || '').trim()
  const userId = (
    params.get('url_params[user_id]') ||
    urlParamsObj.user_id ||
    ''
  ).trim()
  const rawTier = (
    params.get('url_params[tier]') ||
    urlParamsObj.tier ||
    ''
  )
    .trim()
    .toLowerCase()

  // Return 200 OK when Gumroad sends a test ping without a user_id
  if (!saleId || !userId) {
    return NextResponse.json(
      { ok: true, testPing: true, message: 'Webhook endpoint reachable' },
      { status: 200 }
    )
  }

  const tier: 'normal' | 'mega' = rawTier === 'mega' ? 'mega' : 'normal'
  const priceCents = Number(params.get('price') || 0)

  const supabaseAdmin = createAdminClient(supabaseUrl, supabaseServiceKey)
  const orderId = `GR_${saleId}`

  const { data: existing } = await supabaseAdmin
    .from('payment_orders')
    .select('order_id')
    .eq('order_id', orderId)
    .maybeSingle()

  if (existing) {
    return NextResponse.json({ ok: true, duplicate: true }, { status: 200 })
  }

  const subscriptionEndsAt = new Date(
    Date.now() + 30 * 24 * 60 * 60 * 1000
  ).toISOString()

  await supabaseAdmin.from('payment_orders').insert({
    order_id: orderId,
    user_id: userId,
    tier,
    amount: Math.round(priceCents / 100) || (tier === 'mega' ? 4 : 2),
    status: 'paid',
    utr: saleId,
    paid_at: new Date().toISOString(),
  })

  const { error: profileErr } = await supabaseAdmin
    .from('profiles')
    .update({
      plan_tier: tier,
      subscription_ends_at: subscriptionEndsAt,
    })
    .eq('id', userId)

  if (profileErr) {
    return NextResponse.json({ error: profileErr.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, unlocked: true, tier }, { status: 200 })
}
