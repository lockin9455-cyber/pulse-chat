'use client'

import { useState } from 'react'

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void
    }
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

export default function UpgradeModal({
  isOpen,
  isExpired,
  currentTier,
  onClose,
  onUpgraded,
}: {
  isOpen: boolean
  isExpired: boolean
  currentTier: string
  onClose: () => void
  onUpgraded: (newTier: string, endsAt: string) => void
}) {
  const [loadingKey, setLoadingKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const showStripe = process.env.NEXT_PUBLIC_ENABLE_STRIPE === 'true'

  if (!isOpen) return null

  const handleRazorpayCheckout = async (tier: 'normal' | 'mega') => {
    setError(null)
    setLoadingKey(`rzp-${tier}`)

    const loaded = await loadRazorpayScript()
    if (!loaded || !window.Razorpay) {
      setError('Could not load Razorpay checkout. Check your internet connection.')
      setLoadingKey(null)
      return
    }

    try {
      const orderRes = await fetch('/api/razorpay/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      })
      const orderData = await orderRes.json()

      if (!orderRes.ok) {
        setError(orderData.error || 'Failed to start UPI/Card payment.')
        setLoadingKey(null)
        return
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'PulseChat',
        description: orderData.description,
        order_id: orderData.orderId,
        prefill: {
          email: orderData.userEmail,
        },
        theme: {
          color: '#7c3aed',
        },
        modal: {
          ondismiss: () => setLoadingKey(null),
        },
        handler: async (response: {
          razorpay_order_id: string
          razorpay_payment_id: string
          razorpay_signature: string
        }) => {
          const verifyRes = await fetch('/api/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(response),
          })
          const verifyData = await verifyRes.json()
          setLoadingKey(null)

          if (!verifyRes.ok || !verifyData.success) {
            setError(verifyData.error || 'Payment verification failed.')
            return
          }

          onUpgraded(verifyData.tier, verifyData.subscriptionEndsAt)
          onClose()
        },
      })

      rzp.open()
    } catch {
      setError('Something went wrong starting Razorpay checkout.')
      setLoadingKey(null)
    }
  }

  const handleStripeCheckout = async (tier: 'normal' | 'mega') => {
    setError(null)
    setLoadingKey(`stripe-${tier}`)

    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      })
      const data = await res.json()

      if (!res.ok || !data.url) {
        setError(data.error || 'Could not start Stripe checkout.')
        setLoadingKey(null)
        return
      }

      window.location.href = data.url
    } catch {
      setError('Failed to connect to Stripe.')
      setLoadingKey(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-400">
              {isExpired ? 'Access Expired' : 'Upgrade Your Vibe'}
            </span>
            <h2 className="text-2xl font-bold text-white mt-0.5">
              {isExpired ? 'Renew Your PulseChat Pass' : 'Unlock Full PulseChat Access'}
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Instant activation for 30 days • Pay via UPI (GPay, PhonePe, Paytm) or Card
            </p>
          </div>
          {!isExpired && (
            <button
              onClick={onClose}
              className="rounded-lg px-2.5 py-1 text-zinc-400 hover:bg-zinc-900 hover:text-white"
            >
              ✕
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-700/60 bg-rose-950/60 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* NORMAL PASS */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">Normal Pass</h3>
                <span className="text-xs text-zinc-400">30 Days</span>
              </div>
              <div className="text-3xl font-extrabold text-white">
                ₹79 <span className="text-xs font-normal text-zinc-400">/ month</span>
              </div>
              <ul className="space-y-2 text-xs text-zinc-300">
                <li>✓ Unlimited Group Vibe Lounge chat</li>
                <li>✓ Up to 5 new 1-on-1 matches per day</li>
                <li>✓ Random vibe matching</li>
              </ul>
            </div>

            <div className="space-y-2 pt-2">
              <button
                onClick={() => handleRazorpayCheckout('normal')}
                disabled={Boolean(loadingKey)}
                className="w-full py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition disabled:opacity-50"
              >
                {loadingKey === 'rzp-normal' ? 'Opening UPI...' : 'Pay ₹79 with UPI / Card'}
              </button>
              {showStripe && (
                <button
                  onClick={() => handleStripeCheckout('normal')}
                  disabled={Boolean(loadingKey)}
                  className="w-full py-2 px-4 rounded-xl border border-zinc-700 bg-zinc-950 hover:bg-zinc-900 text-[11px] text-zinc-300 transition disabled:opacity-50"
                >
                  {loadingKey === 'stripe-normal' ? 'Redirecting...' : 'Pay with Card (Stripe)'}
                </button>
              )}
            </div>
          </div>

          {/* MEGA PASS */}
          <div className="rounded-2xl border border-fuchsia-500/60 bg-gradient-to-b from-fuchsia-950/30 to-zinc-900/80 p-5 flex flex-col justify-between space-y-4 relative">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white flex items-center gap-1.5">
                  Mega Pass <span>⚡</span>
                </h3>
                <span className="rounded-full bg-fuchsia-600/30 border border-fuchsia-500/50 px-2.5 py-0.5 text-[10px] font-semibold text-fuchsia-200">
                  MOST POPULAR
                </span>
              </div>
              <div className="text-3xl font-extrabold text-white">
                ₹149 <span className="text-xs font-normal text-zinc-400">/ month</span>
              </div>
              <ul className="space-y-2 text-xs text-zinc-200">
                <li>⚡ Unlimited 1-on-1 private matches</li>
                <li>⚡ Gender & age-range match filters</li>
                <li>⚡ Priority queue + ⚡ Mega badge</li>
                <li>⚡ Unlimited Group Vibe Lounge chat</li>
              </ul>
            </div>

            <div className="space-y-2 pt-2">
              <button
                onClick={() => handleRazorpayCheckout('mega')}
                disabled={Boolean(loadingKey) || currentTier === 'mega'}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-xs font-semibold text-white shadow-lg transition disabled:opacity-50"
              >
                {loadingKey === 'rzp-mega' ? 'Opening UPI...' : 'Pay ₹149 with UPI / Card ⚡'}
              </button>
              {showStripe && (
                <button
                  onClick={() => handleStripeCheckout('mega')}
                  disabled={Boolean(loadingKey) || currentTier === 'mega'}
                  className="w-full py-2 px-4 rounded-xl border border-zinc-700 bg-zinc-950 hover:bg-zinc-900 text-[11px] text-zinc-300 transition disabled:opacity-50"
                >
                  {loadingKey === 'stripe-mega' ? 'Redirecting...' : 'Pay with Card (Stripe)'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
