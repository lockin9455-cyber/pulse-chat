'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

const VIBES = [
  '🌙 Late Night Talks',
  '🎧 Indie & Lo-Fi',
  '💻 Tech & Startups',
  '📚 Exam Stress',
  '🎬 Movies & Anime',
  '☕ Coffee & Deep Convos',
]

export default function OnboardingPage() {
  const [alias, setAlias] = useState('')
  const [selectedVibes, setSelectedVibes] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const loadProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      const { data: profile } = await supabase
        .from('profiles')
        .select('alias, vibe_tags')
        .eq('id', user.id)
        .single()

      if (profile) {
        setAlias(profile.alias)
        setSelectedVibes(profile.vibe_tags || [])
      }
    }
    loadProfile()
  }, [router, supabase])

  const toggleVibe = (vibe: string) => {
    if (selectedVibes.includes(vibe)) {
      setSelectedVibes(selectedVibes.filter((v) => v !== vibe))
    } else if (selectedVibes.length < 3) {
      setSelectedVibes([...selectedVibes, vibe])
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const cleanAlias = alias.trim().replace(/[^a-zA-Z0-9_]/g, '')
    if (cleanAlias.length < 3) {
      setError('Alias must be at least 3 letters/numbers (no spaces).')
      setSaving(false)
      return
    }

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ alias: cleanAlias, vibe_tags: selectedVibes })
      .eq('id', user.id)

    setSaving(false)

    if (updateError) {
      setError(
        updateError.code === '23505'
          ? 'That alias is already taken—try another!'
          : updateError.message
      )
      return
    }

    router.push('/')
    router.refresh()
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-bold">Choose Your Mask</h1>
          <p className="text-xs text-zinc-400">
            No real names, no photos. Pick an alias and up to 3 vibes.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Anonymous Alias</label>
            <input
              type="text"
              required
              maxLength={20}
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="e.g. MidnightRider"
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-violet-500 focus:outline-none text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-2">
              Pick Your Vibes ({selectedVibes.length}/3)
            </label>
            <div className="flex flex-wrap gap-2">
              {VIBES.map((vibe) => {
                const active = selectedVibes.includes(vibe)
                return (
                  <button
                    key={vibe}
                    type="button"
                    onClick={() => toggleVibe(vibe)}
                    className={`px-3 py-1.5 rounded-full text-xs border transition ${
                      active
                        ? 'bg-violet-600 border-violet-500 text-white'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    {vibe}
                  </button>
                )
              })}
            </div>
          </div>

          {error && (
            <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-900 rounded-lg p-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 font-medium text-sm transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Enter Vibe Lounges →'}
          </button>
        </form>
      </div>
    </div>
  )
}