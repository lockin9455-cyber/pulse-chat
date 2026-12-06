'use client'

import { useState } from 'react'

interface UpgradeModalProps {
  isOpen: boolean
  isExpired?: boolean
  currentTier?: string
  onClose: () => void
  onUpgraded?: (tier: 'normal' | 'mega', subscriptionEndsAt: string) => void
}

export default function UpgradeModal({
  isOpen,
  isExpired,
  currentTier,
  onClose,
}: UpgradeModalProps) {
  const [loadingTier, setLoadingTier] = useState<'normal' | 'mega' | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  const handleCheckout = async (tier: 'normal' | 'mega') => {
    setLoadingTier(tier)
    setError(null)

    try {
      const response = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      })

      const data = await response.json()

      if (!response.ok || !data.url) {
        throw new Error(data.error || 'Could not start Stripe Checkout.')
      }

      window.location.href = data.url
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setLoadingTier(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl">
        <button
          onClick={onClose}
          disabled={loadingTier !== null}
          className="absolute right-5 top-5 text-zinc-400 transition hover:text-white disabled:opacity-50"
          aria-label="Close modal"
        >
          ✕
        </button>

        <h2 className="text-2xl font-bold text-white">
          {isExpired ? 'Your 72-Hour Free Trial Has Ended' : 'Upgrade Your PulseChat Pass'}
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Keep your anonymous mask active beyond the 72-hour free trial.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {/* Normal Pass */}
          <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
            <div>
              <div className="flex items-baseline justify-between">
                <h3 className="text-lg font-semibold text-white">Normal Pass</h3>
                <div>
                  <span className="text-2xl font-bold text-white">₹49</span>
                  <span className="text-xs text-zinc-400">/mo</span>
                </div>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-zinc-300">
                <li>✓ Unlimited Group Vibe Lounges</li>
                <li>✓ Up to 5 new 1-on-1 matches per day</li>
                <li>✓ 100% anonymous alias protection</li>
              </ul>
            </div>

            <button
              onClick={() => handleCheckout('normal')}
              disabled={loadingTier !== null || currentTier === 'normal'}
              className="mt-6 w-full rounded-xl bg-zinc-800 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:opacity-50"
            >
              {loadingTier === 'normal'
                ? 'Redirecting to Stripe...'
                : currentTier === 'normal'
                ? 'Current Plan'
                : 'Continue with Normal'}
            </button>
          </div>

          {/* Mega Pass */}
          <div className="relative flex flex-col justify-between rounded-xl border border-purple-500/60 bg-purple-950/20 p-5">
            <span className="absolute -top-3 right-4 rounded-full bg-purple-600 px-3 py-0.5 text-[11px] font-bold tracking-wide text-white">
              MOST POPULAR
            </span>

            <div>
              <div className="flex items-baseline justify-between">
                <h3 className="text-lg font-semibold text-white">Mega Pass ⚡</h3>
                <div>
                  <span className="text-2xl font-bold text-white">₹149</span>
                  <span className="text-xs text-zinc-400">/mo</span>
                </div>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-zinc-300">
                <li>✓ Everything in Normal Pass</li>
                <li>✓ Unlimited 1-on-1 Vibe Matches</li>
                <li>✓ Priority matching in active lounges</li>
                <li>✓ Exclusive ⚡ Mega badge next to alias</li>
              </ul>
            </div>

            <button
              onClick={() => handleCheckout('mega')}
              disabled={loadingTier !== null || currentTier === 'mega'}
              className="mt-6 w-full rounded-xl bg-purple-600 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-500 disabled:opacity-50"
            >
              {loadingTier === 'mega'
                ? 'Redirecting to Stripe...'
                : currentTier === 'mega'
                ? 'Current Plan ⚡'
                : 'Upgrade to Mega ⚡'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}