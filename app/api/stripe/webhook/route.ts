import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!stripeSecretKey || !webhookSecret || !supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json(
      { error: 'Missing Stripe or Supabase server environment variables.' },
      { status: 500 }
    )
  }

  const signature = req.headers.get('stripe-signature')
  if (!signature) {
    return NextResponse.json({ error: 'Missing stripe-signature header.' }, { status: 400 })
  }

  const stripe = new Stripe(stripeSecretKey)
  const rawBody = await req.text()

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid webhook signature'
    return NextResponse.json({ error: `Webhook Error: ${message}` }, { status: 400 })
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session

    if (session.payment_status === 'paid') {
      const userId =
        session.metadata?.userId ||
        session.metadata?.user_id ||
        session.client_reference_id

      const rawTier = session.metadata?.tier
      const tier: 'normal' | 'mega' =
        rawTier === 'mega' || rawTier === 'normal'
          ? rawTier
          : (session.amount_total ?? 0) >= 14900
          ? 'mega'
          : 'normal'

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
  }

  return NextResponse.json({ received: true })
}
