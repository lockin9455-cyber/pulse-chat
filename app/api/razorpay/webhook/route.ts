import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { createClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!webhookSecret || !supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json({ error: 'Missing server webhook variables.' }, { status: 500 })
  }

  const signature = req.headers.get('x-razorpay-signature')
  if (!signature) {
    return NextResponse.json({ error: 'Missing x-razorpay-signature.' }, { status: 400 })
  }

  const rawBody = await req.text()
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex')

  if (expected !== signature) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 })
  }

  const event = JSON.parse(rawBody)

  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    const paymentEntity = event.payload?.payment?.entity
    const orderEntity = event.payload?.order?.entity
    const notes = paymentEntity?.notes || orderEntity?.notes || {}
    const userId = notes.userId
    const amount = paymentEntity?.amount ?? orderEntity?.amount ?? 0
    const tier: 'normal' | 'mega' =
      notes.tier === 'mega' || amount >= 14900 ? 'mega' : 'normal'

    if (userId) {
      const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)
      const subscriptionEndsAt = new Date(
        Date.now() + 30 * 24 * 60 * 60 * 1000
      ).toISOString()

      const { error } = await supabaseAdmin
        .from('profiles')
        .update({
          plan_tier: tier,
          subscription_ends_at: subscriptionEndsAt,
        })
        .eq('id', userId)

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
    }
  }

  return NextResponse.json({ received: true })
}
