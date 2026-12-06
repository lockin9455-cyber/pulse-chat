import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  const apiKey = (process.env.FAMGATEWAY_API_KEY || '').trim()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!apiKey || !supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }

  const rawBody = await req.text()
  const signature = (req.headers.get('x-famgateway-signature') || '').trim()

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 401 })
  }

  const expectedSignature = crypto
    .createHmac('sha256', apiKey)
    .update(rawBody)
    .digest('hex')

  const sigBuf = Buffer.from(signature, 'utf8')
  const expBuf = Buffer.from(expectedSignature, 'utf8')

  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expBuf)
  ) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const eventData =
    payload?.data && typeof payload.data === 'object'
      ? (payload.data as Record<string, unknown>)
      : payload

  const status = String(eventData?.status || payload?.status || '').toLowerCase()
  const eventName = String(
    payload?.event || req.headers.get('x-famgateway-event') || ''
  ).toLowerCase()
  const orderId = String(eventData?.order_id || payload?.order_id || '').trim()
  const utr = String(eventData?.utr || payload?.utr || '').trim()

  if (!orderId) {
    return NextResponse.json({ error: 'Missing order_id' }, { status: 400 })
  }

  if (
    status !== 'success' &&
    status !== 'paid' &&
    eventName !== 'payment.success'
  ) {
    return NextResponse.json({ received: true, ignored: true })
  }

  const supabaseAdmin = createAdminClient(supabaseUrl, supabaseServiceKey)

  const { data: order } = await supabaseAdmin
    .from('payment_orders')
    .select('order_id, user_id, tier, status')
    .eq('order_id', orderId)
    .maybeSingle()

  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  if (order.status === 'paid') {
    return NextResponse.json({ received: true, alreadyProcessed: true })
  }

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
    .eq('id', order.user_id)

  return NextResponse.json({ received: true, unlocked: true })
}
