import Link from 'next/link'

export default function LegalPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 p-6 md:p-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <h1 className="text-2xl font-bold text-violet-400">PulseChat — Policies & Pricing</h1>
          <Link
            href="/login"
            className="text-xs px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-violet-500 text-zinc-300"
          >
            ← Back to App
          </Link>
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">1. Service & Pricing</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            PulseChat is an 18+ anonymous community and real-time chat platform. New accounts receive a
            72-hour free trial. Paid 30-day passes are available at <strong>₹79/month (Normal Pass)</strong> and{' '}
            <strong>₹149/month (Mega Pass)</strong> with instant digital activation upon payment.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">2. Terms & Community Safety</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Users must be at least 18 years of age to register. Harassment, hate speech, spam, scams, and
            illegal content are strictly prohibited. PulseChat enforces automated keyword filtering alongside
            user reporting and instant blocking to maintain a safe community environment, and violating
            accounts are permanently suspended upon review.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">3. Privacy Policy</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            We collect your email address for authentication, along with your chosen anonymous alias, age
            verification, gender, and vibe preferences. Your email address is never displayed publicly to other
            users. Payments are processed securely via our payment partners; PulseChat never stores card or UPI
            credentials.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">4. Cancellation & Refund Policy</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Passes are one-time 30-day digital access purchases with no automatic recurring deductions. Because
            access is provisioned immediately upon payment, completed passes are non-refundable except in cases
            of duplicate charges or verified technical failure where access was not activated within 24 hours.
          </p>
        </section>

        <section className="space-y-2 border-t border-zinc-800 pt-4">
          <h2 className="text-lg font-semibold text-white">5. Contact & Support</h2>
          <p className="text-sm text-zinc-400">
            For billing or safety support, contact us at{' '}
            <span className="text-violet-400 font-medium">support@pulse-chat-neon.vercel.app</span>.
          </p>
        </section>
      </div>
    </div>
  )
}
