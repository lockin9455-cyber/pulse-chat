'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

const VIBE_OPTIONS = [
  '🌙 Late Night Talks',
  '🎓 Campus Life',
  '🎧 Indie & Lo-Fi',
  '💻 Tech & Startups',
  '🔥 Unpopular Opinions',
  '📚 Exam Stress',
]

const GENDER_OPTIONS = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'non-binary', label: 'Non-binary' },
  { value: 'other', label: 'Prefer not to say' },
]

export default function OnboardingPage() {
  const [alias, setAlias] = useState('')
  const [age, setAge] = useState('')
  const [gender, setGender] = useState('')
  const [selectedVibes, setSelectedVibes] = useState<string[]>(['🌙 Late Night Talks'])
  const [hasExistingProfile, setHasExistingProfile] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)

  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    const loadExistingProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      const { data: prof } = await supabase
        .from('profiles')
        .select('id, alias, age, gender, vibe_tags')
        .eq('id', user.id)
        .maybeSingle()

      if (prof) {
        setHasExistingProfile(true)
        if (prof.alias) setAlias(prof.alias)
        if (prof.age) setAge(String(prof.age))
        if (prof.gender) setGender(prof.gender)
        if (Array.isArray(prof.vibe_tags) && prof.vibe_tags.length > 0) {
          setSelectedVibes(prof.vibe_tags)
        }
      } else {
        setAlias(`Anon_${user.id.slice(0, 6)}`)
      }

      setInitialLoading(false)
    }

    loadExistingProfile()
  }, [supabase, router])

  const toggleVibe = (vibe: string) => {
    setSelectedVibes((prev) =>
      prev.includes(vibe) ? prev.filter((v) => v !== vibe) : [...prev, vibe].slice(0, 3)
    )
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const cleanAlias = alias.trim().replace(/^@+/, '')
    const numericAge = Number(age)

    if (cleanAlias.length < 3 || cleanAlias.length > 20) {
      setError('Alias must be between 3 and 20 characters.')
      return
    }

    if (!Number.isInteger(numericAge) || numericAge < 18) {
      setError('You must be at least 18 years old to use PulseChat.')
      return
    }

    if (numericAge > 99) {
      setError('Please enter a valid age between 18 and 99.')
      return
    }

    if (!gender) {
      setError('Please select your gender to continue.')
      return
    }

    if (selectedVibes.length === 0) {
      setError('Select at least 1 vibe tag.')
      return
    }

    setLoading(true)

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setLoading(false)
      router.push('/login')
      return
    }

    const payload = {
      alias: cleanAlias,
      age: numericAge,
      gender,
      vibe_tags: selectedVibes,
    }

    const { error: saveError } = hasExistingProfile
      ? await supabase.from('profiles').update(payload).eq('id', user.id)
      : await supabase.from('profiles').insert({ id: user.id, ...payload })

    setLoading(false)

    if (saveError) {
      setError(saveError.message)
      return
    }

    router.push('/')
    router.refresh()
  }

  if (initialLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-400 flex items-center justify-center text-sm">
        Loading your mask...
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 space-y-5 shadow-2xl"
      >
        <div>
          <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-violet-400 mb-1">
            18+ Anonymous Community
          </span>
          <h1 className="text-2xl font-bold">Set Up Your PulseChat Mask</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Your real email stays hidden. Age and gender help match you safely.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-700/60 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs text-zinc-400 mb-1.5">Anonymous Alias</label>
          <div className="flex items-center rounded-xl border border-zinc-800 bg-zinc-950 px-3">
            <span className="text-zinc-500 text-sm">@</span>
            <input
              type="text"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="NightOwl_99"
              required
              className="w-full bg-transparent px-2 py-2.5 text-sm focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Age (18+ Required)</label>
            <input
              type="number"
              min={18}
              max={99}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="18"
              required
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Gender</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              required
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
            >
              <option value="" disabled>
                Select...
              </option>
              {GENDER_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs text-zinc-400 mb-2">
            Pick up to 3 Vibes ({selectedVibes.length}/3)
          </label>
          <div className="flex flex-wrap gap-2">
            {VIBE_OPTIONS.map((vibe) => {
              const active = selectedVibes.includes(vibe)
              return (
                <button
                  key={vibe}
                  type="button"
                  onClick={() => toggleVibe(vibe)}
                  className={`rounded-full px-3 py-1.5 text-xs transition border ${
                    active
                      ? 'border-violet-500 bg-violet-600/25 text-white font-medium'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  {vibe}
                </button>
              )
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 py-3 text-sm font-semibold shadow-lg transition disabled:opacity-50"
        >
          {loading ? 'Saving Mask...' : 'Enter PulseChat →'}
        </button>
      </form>
    </div>
  )
}
