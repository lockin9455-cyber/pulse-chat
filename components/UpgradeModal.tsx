'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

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
  const [userId, setUserId] = useState<string | null>(null)
  const [detectedGuest, setDetectedGuest] = useState(currentTier === 'guest')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [claimingTrial, setClaimingTrial] = useState(false)
  const [trialNotice, setTrialNotice] = useState<string | null>(null)
  const [waitingTier, setWaitingTier] = useState<'normal' | 'mega' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const supabase = createClient()
  const normalUrl = process.env.NEXT_PUBLIC_GUMROAD_NORMAL_URL || ''
  const megaUrl = process.env.NEXT_PUBLIC_GUMROAD_MEGA_URL || ''
  const isGuest = currentTier === 'guest' || detectedGuest

  useEffect(() => {
    if (!isOpen) return

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setUserId(user.id)
        setDetectedGuest(Boolean(user.is_anonymous))
      }
    })

    fetch('/api/gumroad/status')
      .then((r) => r.json())
      .then((d) => {
        if (d?.userId) setUserId(d.userId)
      })
      .catch(() => {})
  }, [isOpen, supabase])

  useEffect(() => {
    if (!isOpen || !waitingTier) return

    const timer = setInterval(async () => {
      try {
        const res = await fetch('/api/gumroad/status')
        const data = await res.json()
        if (
          data?.planTier &&
          data.planTier !== 'free' &&
          (data.planTier === waitingTier || data.planTier === 'mega') &&
          data.subscriptionEndsAt
        ) {
          clearInterval(timer)
          setWaitingTier(null)
          onUpgraded(data.planTier, data.subscriptionEndsAt)
          onClose()
        }
      } catch {
        // Retry on next interval
      }
    }, 3000)

    return () => clearInterval(timer)
  }, [isOpen, waitingTier, onUpgraded, onClose])

  if (!isOpen) return null

  const handleClaimTrial = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setTrialNotice(null)
    setClaimingTrial(true)

    const { data, error: updateError } = await supabase.auth.updateUser({
      email: email.trim(),
      password,
    })

    if (updateError) {
      setError(updateError.message)
      setClaimingTrial(false)
      return
    }

    await supabase.auth.refreshSession()
    const {
      data: { user: refreshedUser },
    } = await supabase.auth.getUser()

    setClaimingTrial(false)

    if (refreshedUser && !refreshedUser.is_anonymous) {
      window.location.reload()
      return
    }

    setTrialNotice(
      data.user?.new_email
        ? `Verification link sent to ${data.user.new_email}. Click it to unlock your 72-hour free trial and keep your chats!`
        : 'Account saved! Check your email inbox to confirm your address, then refresh.'
    )
  }

  const handleBuy = (tier: 'normal' | 'mega') => {
    setError(null)
    const baseUrl = tier === 'mega' ? megaUrl : normalUrl

    if (!baseUrl) {
      setError('Gumroad product URL is not configured in Vercel yet.')
      return
    }
    if (!userId) {
      setError('Loading your account session—please click again in a moment.')
      return
    }

    const separator = baseUrl.includes('?') ? '&' : '?'
    const checkoutUrl = `${baseUrl}${separator}user_id=${encodeURIComponent(
      userId
    )}&tier=${tier}`

    setWaitingTier(tier)
    window.open(checkoutUrl, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-400">
              {isGuest
                ? 'Guest Preview Limit'
                : isExpired
                ? 'Access Expired'
                : 'Upgrade Your Vibe'}
            </span>
            <h2 className="text-2xl font-bold text-white mt-0.5">
              {isGuest
                ? 'Unlock Your 72-Hour Free Trial'
                : isExpired
                ? 'Renew Your PulseChat Pass'
                : 'Unlock Full PulseChat Access'}
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              {isGuest
                ? 'Save your guest session with an email & password for 3 days free — or jump straight to a pass below'
                : 'Instant activation • Pay via UPI, Debit/Credit Card, or PayPal'}
            </p>
          </div>
          {!isExpired && (
            <button
              onClick={() => {
                setWaitingTier(null)
                setError(null)
                setTrialNotice(null)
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

        {trialNotice && (
          <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200">
            {trialNotice}
          </div>
        )}

        {/* GUEST TO 72-HOUR FREE TRIAL CONVERSION FORM */}
        {isGuest && (
          <form
            onSubmit={handleClaimTrial}
            className="rounded-2xl border border-violet-500/50 bg-violet-950/20 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                Claim 72-Hour Free Trial ($0)
              </h3>
              <span className="rounded-full bg-violet-600/30 border border-violet-500/40 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200">
                FREE 3 DAYS
              </span>
            </div>
            <p className="text-xs text-zinc-300">
              Keep your current chats and get up to 5 new 1-on-1 matches/day + unlimited Group Lounges for 72 hours.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (never shown publicly)"
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-violet-500 focus:outline-none text-xs text-white"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create password (min 6 chars)"
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-violet-500 focus:outline-none text-xs text-white"
              />
            </div>
            <button
              type="submit"
              disabled={claimingTrial}
              className="w-full py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition disabled:opacity-50"
            >
              {claimingTrial ? 'Activating 72-Hour Trial...' : 'Create Free Account & Keep Chatting'}
            </button>
          </form>
        )}

        {waitingTier && (
          <div className="rounded-xl border border-violet-500/50 bg-violet-950/40 px-4 py-3 text-xs text-violet-200 flex items-center justify-between gap-3">
            <span>
              Waiting for Gumroad payment confirmation... This window unlocks automatically once completed.
            </span>
            <button
              type="button"
              onClick={() => setWaitingTier(null)}
              className="text-zinc-400 hover:text-white underline shrink-0"
            >
              Cancel
            </button>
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
                $2 <span className="text-xs font-normal text-zinc-400">/ month</span>
              </div>
              <ul className="space-y-2 text-xs text-zinc-300">
                <li>✓ Unlimited Group Vibe Lounge chat</li>
                <li>✓ Up to 5 new 1-on-1 matches per day</li>
                <li>✓ Random vibe matching</li>
              </ul>
            </div>

            <button
              onClick={() => handleBuy('normal')}
              className="w-full py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition"
            >
              Get Normal Pass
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
                $4 <span className="text-xs font-normal text-zinc-400">/ month</span>
              </div>
              <ul className="space-y-2 text-xs text-zinc-200">
                <li>⚡ Unlimited 1-on-1 private matches</li>
                <li>⚡ Gender & age-range match filters</li>
                <li>⚡ Priority queue + ⚡ Mega badge</li>
                <li>⚡ Unlimited Group Vibe Lounge chat</li>
              </ul>
            </div>

            <button
              onClick={() => handleBuy('mega')}
              disabled={currentTier === 'mega'}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-xs font-semibold text-white shadow-lg transition disabled:opacity-50"
            >
              Get Mega Pass ⚡
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}