import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
  const keySecret = process.env.RAZORPAY_KEY_SECRET
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!keyId || !keySecret || !supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json({ error: 'Server payment configuration missing.' }, { status: 500 })
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json()

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return NextResponse.json({ error: 'Missing Razorpay verification fields.' }, { status: 400 })
  }

  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex')

  if (expectedSignature !== razorpay_signature) {
    return NextResponse.json({ error: 'Invalid payment signature.' }, { status: 400 })
  }

  const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64')
  const orderRes = await fetch(`https://api.razorpay.com/v1/orders/${razorpay_order_id}`, {
    headers: { Authorization: `Basic ${basicAuth}` },
  })
  const order = await orderRes.json()

  const orderUserId = order?.notes?.userId || user.id
  const tier: 'normal' | 'mega' =
    order?.notes?.tier === 'mega' || (order?.amount ?? 0) >= 14900 ? 'mega' : 'normal'

  const subscriptionEndsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
  const supabaseAdmin = createSupabaseAdmin(supabaseUrl, supabaseServiceKey)

  const { error } = await supabaseAdmin
    .from('profiles')
    .update({
      plan_tier: tier,
      subscription_ends_at: subscriptionEndsAt,
    })
    .eq('id', orderUserId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({
    success: true,
    tier,
    subscriptionEndsAt,
  })
}
