import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })
  }

  const apiKey = (process.env.FAMGATEWAY_API_KEY || '').trim()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!apiKey || !supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json(
      { error: 'Payment server environment variables are missing.' },
      { status: 500 }
    )
  }

  const body = await req.json()
  const tier: 'normal' | 'mega' = body?.tier === 'mega' ? 'mega' : 'normal'
  const amount = tier === 'mega' ? 149 : 79

  const fgRes = await fetch('https://famgateway.in/api/create-order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': apiKey,
    },
    body: JSON.stringify({
      amount,
      customer_name: user.email ? user.email.split('@')[0] : user.id.slice(0, 8),
      customer_email: user.email || undefined,
      redirect_url: 'https://pulse-chat-neon.vercel.app',
    }),
  })

  const fgJson = await fgRes.json().catch(() => null)
  const orderData = fgJson?.data || fgJson

  if (!fgRes.ok || !orderData?.order_id) {
    return NextResponse.json(
      {
        error:
          fgJson?.message ||
          fgJson?.error ||
          'Failed to create UPI order with FamGateway.',
      },
      { status: 502 }
    )
  }

  const orderId = String(orderData.order_id)
  const supabaseAdmin = createAdminClient(supabaseUrl, supabaseServiceKey)

  const { error: dbError } = await supabaseAdmin.from('payment_orders').insert({
    order_id: orderId,
    user_id: user.id,
    tier,
    amount,
    status: 'pending',
  })

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 })
  }

  return NextResponse.json({
    orderId,
    amount,
    tier,
    checkoutUrl: orderData.checkout_url || '',
    upiIntent: orderData.upi_intent || '',
    qrUrl: orderData.qr_url || '',
  })
}
