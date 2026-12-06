import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const PLANS: Record<string, { amountPaise: number; label: string }> = {
  normal: { amountPaise: 7900, label: 'PulseChat Normal Pass (30 Days)' },
  mega: { amountPaise: 14900, label: 'PulseChat Mega Pass (30 Days)' },
}

export async function POST(req: NextRequest) {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
  const keySecret = process.env.RAZORPAY_KEY_SECRET

  if (!keyId || !keySecret) {
    return NextResponse.json(
      { error: 'Razorpay API keys are not configured on the server.' },
      { status: 500 }
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json()
  const tier = body?.tier === 'mega' ? 'mega' : 'normal'
  const plan = PLANS[tier]

  const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64')

  const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: plan.amountPaise,
      currency: 'INR',
      receipt: `pc_${user.id.slice(0, 8)}_${Date.now()}`,
      notes: {
        userId: user.id,
        tier,
      },
    }),
  })

  const orderData = await rzpRes.json()

  if (!rzpRes.ok) {
    return NextResponse.json(
      { error: orderData?.error?.description || 'Failed to create Razorpay order.' },
      { status: 500 }
    )
  }

  return NextResponse.json({
    orderId: orderData.id,
    amount: orderData.amount,
    currency: orderData.currency,
    keyId,
    description: plan.label,
    userEmail: user.email || '',
  })
}
