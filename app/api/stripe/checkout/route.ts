import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json(
        { error: 'Missing STRIPE_SECRET_KEY in .env.local — add it and restart npm run dev.' },
        { status: 500 }
      )
    }

    const { tier } = await request.json()

    if (tier !== 'normal' && tier !== 'mega') {
      return NextResponse.json({ error: 'Invalid subscription tier.' }, { status: 400 })
    }

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
    const origin = request.headers.get('origin') || 'http://localhost:3000'
    const amountInPaise = tier === 'mega' ? 14900 : 4900

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          price_data: {
            currency: 'inr',
            product_data: {
              name: tier === 'mega' ? 'PulseChat Mega Pass ⚡' : 'PulseChat Normal Pass',
              description: '30-day anonymous chat & 1-on-1 vibe matching access',
            },
            unit_amount: amountInPaise,
          },
          quantity: 1,
        },
      ],
      metadata: {
        userId: user.id,
        tier,
      },
      success_url: `${origin}/?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/`,
    })

    return NextResponse.json({ url: session.url })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not create Stripe session.' },
      { status: 500 }
    )
  }
}