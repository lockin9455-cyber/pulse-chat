'use client'

import { useEffect, useState } from 'react'

type ActiveOrder = {
  orderId: string
  amount: number
  tier: 'normal' | 'mega'
  checkoutUrl: string
  upiIntent: string
  qrUrl: string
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
  const [loadingTier, setLoadingTier] = useState<'normal' | 'mega' | null>(null)
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen || !activeOrder) return

    let cancelled = false
    let attempts = 0

    // Poll every 4 seconds (up to 5 minutes) respecting FamGateway rate guidelines
    const interval = setInterval(async () => {
      attempts += 1
      if (attempts > 75) {
        clearInterval(interval)
        if (!cancelled) {
          setActiveOrder(null)
          setError('Payment session expired after 5 minutes. Please generate a fresh QR.')
        }
        return
      }

      try {
        const res = await fetch(
          `/api/famgateway/status?orderId=${encodeURIComponent(activeOrder.orderId)}`
        )
        const data = await res.json()

        if (cancelled) return

        if (data.status === 'paid') {
          clearInterval(interval)
          setActiveOrder(null)
          onUpgraded(data.tier, data.subscriptionEndsAt)
          onClose()
        } else if (data.status === 'expired') {
          clearInterval(interval)
          setActiveOrder(null)
          setError('Payment session expired. Click a plan to try again.')
        }
      } catch {
        // Ignore transient network hiccups while polling
      }
    }, 4000)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [isOpen, activeOrder, onUpgraded, onClose])

  if (!isOpen) return null

  const handleStartCheckout = async (tier: 'normal' | 'mega') => {
    if (loadingTier) return
    setError(null)
    setLoadingTier(tier)

    try {
      const res = await fetch('/api/famgateway/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      })
      const data = await res.json()
      setLoadingTier(null)

      if (!res.ok || !data.orderId) {
        setError(data.error || 'Could not start UPI checkout.')
        return
      }

      setActiveOrder(data)
    } catch {
      setLoadingTier(null)
      setError('Network error while starting payment.')
    }
  }

  const qrImageSrc = activeOrder
    ? activeOrder.qrUrl ||
      (activeOrder.upiIntent
        ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
            activeOrder.upiIntent
          )}`
        : '')
    : ''

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-400">
              {isExpired ? 'Access Expired' : 'Upgrade Your Vibe'}
            </span>
            <h2 className="text-2xl font-bold text-white mt-0.5">
              {activeOrder
                ? `Scan & Pay ₹${activeOrder.amount}`
                : isExpired
                ? 'Renew Your PulseChat Pass'
                : 'Unlock Full PulseChat Access'}
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Instant automated activation • Pay with GPay, PhonePe, Paytm, or FamApp
            </p>
          </div>
          {!isExpired && (
            <button
              onClick={() => {
                setActiveOrder(null)
                setError(null)
                onClose()
              }}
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

        {!activeOrder ? (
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

              <button
                onClick={() => handleStartCheckout('normal')}
                disabled={loadingTier !== null}
                className="w-full py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition disabled:opacity-50"
              >
                {loadingTier === 'normal' ? 'Generating QR...' : 'Pay ₹79 via UPI'}
              </button>
            </div>

            {/* MEGA PASS */}
            <div className="rounded-2xl border border-fuchsia-500/60 bg-gradient-to-b from-fuchsia-950/30 to-zinc-900/80 p-5 flex flex-col justify-between space-y-4">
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

              <button
                onClick={() => handleStartCheckout('mega')}
                disabled={loadingTier !== null || currentTier === 'mega'}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-xs font-semibold text-white shadow-lg transition disabled:opacity-50"
              >
                {loadingTier === 'mega' ? 'Generating QR...' : 'Pay ₹149 via UPI ⚡'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setActiveOrder(null)
                  setError(null)
                }}
                className="text-xs text-zinc-400 hover:text-white"
              >
                ← Change Plan
              </button>
              <span className="text-[11px] font-mono text-zinc-400">
                Order: {activeOrder.orderId}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
              <div className="flex flex-col items-center justify-center space-y-2">
                {qrImageSrc && (
                  <div className="rounded-xl bg-white p-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrImageSrc}
                      alt={`Scan to pay ₹${activeOrder.amount}`}
                      width={192}
                      height={192}
                      className="h-48 w-48"
                    />
                  </div>
                )}
                <span className="text-[11px] text-zinc-400">
                  Scan with any UPI app (valid for 5 mins)
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-xs text-zinc-400">Exact Payable Amount</p>
                  <p className="text-3xl font-extrabold text-white">
                    ₹{activeOrder.amount}
                  </p>
                </div>

                {activeOrder.upiIntent && (
                  <a
                    href={activeOrder.upiIntent}
                    className="block w-full text-center py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition"
                  >
                    Tap to Open UPI App (Mobile)
                  </a>
                )}

                {activeOrder.checkoutUrl && (
                  <a
                    href={activeOrder.checkoutUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block w-full text-center py-2 px-4 rounded-xl border border-zinc-700 hover:bg-zinc-800 text-xs font-medium text-zinc-200 transition"
                  >
                    Open Hosted Payment Page ↗
                  </a>
                )}

                <div className="flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-950/30 px-3 py-2.5 text-xs text-violet-200">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                  <span>
                    Waiting for payment... Pass unlocks automatically within 3–5 seconds of payment.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
