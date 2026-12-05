'use client'

import { useState } from 'react'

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
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  const handleSelectPlan = async (tier: 'normal' | 'mega') => {
    setLoadingTier(tier)
    setError(null)

    try {
      const res = await fetch('/api/upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      })

      const text = await res.text()
      let data: { error?: string; plan_tier?: string; subscription_ends_at?: string } = {}
      try {
        data = JSON.parse(text)
      } catch {
        throw new Error(`Server returned status ${res.status}. Check that app/api/upgrade/route.ts exists.`)
      }

      if (!res.ok) {
        throw new Error(data.error || 'Upgrade failed.')
      }

      onUpgraded(data.plan_tier!, data.subscription_ends_at!)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setLoadingTier(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">
              {isExpired ? 'Your 3-Day Free Trial Has Ended' : 'Upgrade Your PulseChat Pass'}
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              {isExpired
                ? 'Choose a plan below to unlock instant messaging and 1-on-1 vibe matching again.'
                : 'Keep your anonymous mask active beyond the 72-hour free trial.'}
            </p>
          </div>
          {!isExpired && (
            <button
              onClick={onClose}
              className="text-zinc-400 hover:text-white text-sm px-2 py-1"
            >
              ✕
            </button>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-800 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* NORMAL TIER */}
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-zinc-200">Normal Pass</span>
                <span className="text-lg font-bold text-white">
                  ₹49<span className="text-xs font-normal text-zinc-400">/mo</span>
                </span>
              </div>
              <ul className="space-y-2 text-xs text-zinc-400">
                <li>✓ Unlimited Group Vibe Lounges</li>
                <li>✓ Up to 5 new 1-on-1 matches per day</li>
                <li>✓ 100% anonymous alias protection</li>
              </ul>
            </div>

            <button
              onClick={() => handleSelectPlan('normal')}
              disabled={loadingTier !== null || currentTier === 'normal'}
              className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-medium transition disabled:opacity-50"
            >
              {currentTier === 'normal'
                ? 'Current Plan'
                : loadingTier === 'normal'
                ? 'Activating...'
                : 'Activate Normal (Test Mode)'}
            </button>
          </div>

          {/* MEGA TIER */}
          <div className="bg-gradient-to-b from-violet-950/40 to-zinc-950 border border-violet-500/60 rounded-2xl p-5 flex flex-col justify-between space-y-5 relative">
            <span className="absolute -top-2.5 right-4 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 text-[10px] font-semibold uppercase tracking-wider">
              Most Popular
            </span>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-violet-300">Mega Pass ⚡</span>
                <span className="text-lg font-bold text-white">
                  ₹149<span className="text-xs font-normal text-zinc-400">/mo</span>
                </span>
              </div>
              <ul className="space-y-2 text-xs text-zinc-300">
                <li>✓ Everything in Normal Pass</li>
                <li>✓ Unlimited 1-on-1 Vibe Matches</li>
                <li>✓ Priority matching in active lounges</li>
                <li>✓ Exclusive ⚡ Mega badge next to alias</li>
              </ul>
            </div>

            <button
              onClick={() => handleSelectPlan('mega')}
              disabled={loadingTier !== null || currentTier === 'mega'}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-xs font-medium shadow-lg transition disabled:opacity-50"
            >
              {currentTier === 'mega'
                ? 'Current Plan'
                : loadingTier === 'mega'
                ? 'Activating...'
                : 'Activate Mega (Test Mode)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}