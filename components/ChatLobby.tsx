'use client'

import { useEffect, useRef, useState } from 'react'

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import UpgradeModal from '@/components/UpgradeModal'

type Profile = {
  id: string
  alias: string
  vibe_tags: string[]
  plan_tier: string
  trial_ends_at: string
  subscription_ends_at?: string | null
}

type Room = {
  id: string
  name: string | null
  type: 'lounge' | 'dm'
  participant_ids: string[]
}

type Message = {
  id: string
  room_id: string
  sender_id: string
  content: string
  created_at: string
  sender_alias: string
}

export default function ChatLobby({
  profile: initialProfile,
  initialLounges,
  initialDms,
  initialAliasMap,
}: {
  profile: Profile
  initialLounges: Room[]
  initialDms: Room[]
  initialAliasMap: Record<string, string>
}) {
  const [profile, setProfile] = useState<Profile>(initialProfile)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
  const [lounges] = useState<Room[]>(initialLounges)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
  const [dms, setDms] = useState<Room[]>(initialDms)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
  const [activeRoom, setActiveRoom] = useState<Room | null>(initialLounges[0] || null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
  const [messages, setMessages] = useState<Message[]>([])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
  const [newMessage, setNewMessage] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
  const [aliasMap, setAliasMap] = useState<Record<string, string>>(initialAliasMap)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
  const [matching, setMatching] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
  const [sending, setSending] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
  const [showUpgrade, setShowUpgrade] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])
  const [hoursLeft, setHoursLeft] = useState<number | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('session_id')
    if (!sessionId) return

    window.history.replaceState({}, '', '/')

    fetch('/api/stripe/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          window.location.reload()
        }
      })
      .catch(console.error)
  }, [])

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const supabase = createClient()
  const router = useRouter()

  const isTrialExpired =
    profile.plan_tier === 'trial' && hoursLeft !== null && hoursLeft <= 0

  // Compute trial countdown safely in the browser after mount
  useEffect(() => {
    const msLeft = new Date(profile.trial_ends_at).getTime() - Date.now()
    const remaining = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60)))
    setHoursLeft(remaining)

    if (profile.plan_tier === 'trial' && remaining <= 0) {
      setShowUpgrade(true)
    }
  }, [profile.trial_ends_at, profile.plan_tier])

  const getRoomTitle = (room: Room) => {
    if (room.type === 'lounge') return room.name || 'Vibe Lounge'
    const otherId = room.participant_ids.find((id) => id !== profile.id)
    return otherId ? `@${aliasMap[otherId] || 'MysteryUser'}` : 'Private Match'
  }

  useEffect(() => {
    if (!activeRoom) return

    const loadMessages = async () => {
      const { data } = await supabase
        .from('messages')
        .select('id, room_id, sender_id, content, created_at, profiles(alias)')
        .eq('room_id', activeRoom.id)
        .order('created_at', { ascending: true })
        .limit(60)

      if (data) {
        const formatted: Message[] = data.map((m: Record<string, unknown>) => {
          const prof = m.profiles as { alias?: string } | { alias?: string }[] | null
          const alias = Array.isArray(prof)
            ? prof[0]?.alias
            : prof?.alias || aliasMap[m.sender_id as string] || 'Anon'
          return {
            id: m.id as string,
            room_id: m.room_id as string,
            sender_id: m.sender_id as string,
            content: m.content as string,
            created_at: m.created_at as string,
            sender_alias: alias || 'Anon',
          }
        })
        setMessages(formatted)
      }
    }

    loadMessages()

    const channel = supabase
      .channel(`room-${activeRoom.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `room_id=eq.${activeRoom.id}`,
        },
        async (payload) => {
          const incoming = payload.new as {
            id: string
            room_id: string
            sender_id: string
            content: string
            created_at: string
          }

          let senderAlias = aliasMap[incoming.sender_id]
          if (!senderAlias) {
            const { data: senderProf } = await supabase
              .from('profiles')
              .select('alias')
              .eq('id', incoming.sender_id)
              .single()
            senderAlias = senderProf?.alias || 'Anon'
            setAliasMap((prev) => ({ ...prev, [incoming.sender_id]: senderAlias }))
          }

          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev
            return [...prev, { ...incoming, sender_alias: senderAlias }]
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [activeRoom, supabase, aliasMap])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newMessage.trim() || !activeRoom || sending) return

    if (isTrialExpired) {
      setShowUpgrade(true)
      return
    }

    setSending(true)
    setStatusMsg(null)
    const content = newMessage.trim()
    setNewMessage('')

    const { error } = await supabase.from('messages').insert({
      room_id: activeRoom.id,
      sender_id: profile.id,
      content,
    })

    setSending(false)

    if (error) {
      setNewMessage(content)
      if (error.message.includes('row-level security')) {
        setShowUpgrade(true)
      } else {
        setStatusMsg(error.message)
      }
    }
  }

  const handleFindMatch = async () => {
    if (isTrialExpired) {
      setShowUpgrade(true)
      return
    }

    setMatching(true)
    setStatusMsg(null)

    const { data: candidates, error } = await supabase
      .from('profiles')
      .select('id, alias, vibe_tags')
      .neq('id', profile.id)
      .limit(30)

    if (error || !candidates || candidates.length === 0) {
      setStatusMsg(
        'No other users online yet—open an Incognito tab and sign up a 2nd user to test 1-on-1 matching!'
      )
      setMatching(false)
      return
    }

    const sharedVibeCandidates = candidates.filter((c) =>
      (c.vibe_tags || []).some((tag: string) => profile.vibe_tags.includes(tag))
    )
    const pool = sharedVibeCandidates.length > 0 ? sharedVibeCandidates : candidates
    const chosen = pool[Math.floor(Math.random() * pool.length)]

    setAliasMap((prev) => ({ ...prev, [chosen.id]: chosen.alias }))

    const existingDm = dms.find(
      (dm) => dm.participant_ids.includes(chosen.id) && dm.participant_ids.includes(profile.id)
    )

    if (existingDm) {
      setActiveRoom(existingDm)
      setMatching(false)
      return
    }

    const { data: createdRoom, error: roomError } = await supabase
      .from('rooms')
      .insert({
        type: 'dm',
        participant_ids: [profile.id, chosen.id],
      })
      .select('id, name, type, participant_ids')
      .single()

    setMatching(false)

    if (roomError || !createdRoom) {
      setStatusMsg(roomError?.message || 'Could not create private chat.')
      return
    }

    setDms((prev) => [createdRoom as Room, ...prev])
    setActiveRoom(createdRoom as Room)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <div className="h-screen bg-zinc-950 text-white flex flex-col md:flex-row overflow-hidden">
      <UpgradeModal
        isOpen={showUpgrade}
        isExpired={isTrialExpired}
        currentTier={profile.plan_tier}
        onClose={() => setShowUpgrade(false)}
        onUpgraded={(newTier, endsAt) => {
          setProfile((prev) => ({
            ...prev,
            plan_tier: newTier,
            subscription_ends_at: endsAt,
          }))
          setStatusMsg(`Welcome to ${newTier.toUpperCase()} Pass! Your access is active for 30 days.`)
        }}
      />

      {/* LEFT SIDEBAR */}
      <aside className="w-full md:w-80 bg-zinc-900 border-b md:border-b-0 md:border-r border-zinc-800 flex flex-col shrink-0">
        <div className="p-4 border-b border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-lg tracking-tight text-violet-400">PulseChat</span>
            <button
              onClick={() => setShowUpgrade(true)}
              className="text-[11px] px-2.5 py-0.5 rounded-full bg-violet-950 hover:bg-violet-900 border border-violet-700 text-violet-300 transition"
            >
              {profile.plan_tier === 'trial'
                ? hoursLeft === null
                  ? 'Trial • Upgrade'
                  : hoursLeft > 0
                  ? `Trial: ${hoursLeft}h • Upgrade`
                  : 'Trial Expired • Upgrade'
                : `${profile.plan_tier.toUpperCase()} ⚡`}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>
              Mask:{' '}
              <strong className="text-white">
                @{profile.alias} {profile.plan_tier === 'mega' ? '⚡' : ''}
              </strong>
            </span>
            <button
              onClick={() => router.push('/onboarding')}
              className="text-violet-400 hover:underline"
            >
              Edit
            </button>
          </div>
        </div>

        {/* 1-on-1 Match CTA */}
        <div className="p-3 border-b border-zinc-800">
          <button
            onClick={handleFindMatch}
            disabled={matching}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 font-medium text-xs shadow-lg transition disabled:opacity-50"
          >
            {matching ? 'Scanning Vibes...' : '⚡ Find 1-on-1 Vibe Match'}
          </button>
        </div>

        {/* Rooms List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-500 px-2 mb-1.5">
              Group Vibe Lounges
            </p>
            <div className="space-y-1">
              {lounges.map((room) => (
                <button
                  key={room.id}
                  onClick={() => setActiveRoom(room)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-sm transition ${
                    activeRoom?.id === room.id
                      ? 'bg-violet-600/20 border border-violet-500/40 text-white font-medium'
                      : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
                  }`}
                >
                  {room.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-500 px-2 mb-1.5">
              1-on-1 Private Matches ({dms.length})
            </p>
            {dms.length === 0 ? (
              <p className="text-xs text-zinc-600 px-2">
                Click the button above to match privately by vibe.
              </p>
            ) : (
              <div className="space-y-1">
                {dms.map((room) => (
                  <button
                    key={room.id}
                    onClick={() => setActiveRoom(room)}
                    className={`w-full text-left px-3 py-2 rounded-xl text-sm transition ${
                      activeRoom?.id === room.id
                        ? 'bg-fuchsia-600/20 border border-fuchsia-500/40 text-white font-medium'
                        : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
                    }`}
                  >
                    {getRoomTitle(room)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Logout Footer */}
        <div className="p-3 border-t border-zinc-800">
          <button
            onClick={handleLogout}
            className="w-full py-1.5 text-xs text-zinc-400 hover:text-rose-400 transition"
          >
            Log out
          </button>
        </div>
      </aside>

      {/* RIGHT CHAT AREA */}
      <main className="flex-1 flex flex-col min-h-0">
        <header className="h-14 px-5 border-b border-zinc-800 bg-zinc-900/50 flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-semibold text-sm">
              {activeRoom ? getRoomTitle(activeRoom) : 'Select a Room'}
            </h2>
            <p className="text-[11px] text-zinc-400">
              {activeRoom?.type === 'dm'
                ? 'Private 1-on-1 Anonymous Chat'
                : 'Live Public Vibe Lounge'}
            </p>
          </div>
        </header>

        {statusMsg && (
          <div className="mx-4 mt-3 px-4 py-2.5 rounded-xl bg-amber-950/60 border border-amber-700/60 text-amber-200 text-xs">
            {statusMsg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-zinc-500">
              No messages yet. Say hi anonymously!
            </div>
          ) : (
            messages.map((msg) => {
              const isMe = msg.sender_id === profile.id
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <span className="text-[11px] text-zinc-500 mb-1 px-1">
                    {isMe ? 'You' : `@${msg.sender_alias}`}
                  </span>
                  <div
                    className={`max-w-md px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                      isMe
                        ? 'bg-violet-600 text-white rounded-br-sm'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-bl-sm'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              )
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <form
          onSubmit={handleSend}
          className="p-3 border-t border-zinc-800 bg-zinc-900/40 flex gap-2 shrink-0"
        >
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder={
              isTrialExpired
                ? 'Trial expired — upgrade to send messages...'
                : 'Write an anonymous message...'
            }
            className="flex-1 px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-violet-500 focus:outline-none text-sm"
          />
          <button
            type="submit"
            disabled={sending || !newMessage.trim()}
            className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 font-medium text-sm transition disabled:opacity-40"
          >
            Send
          </button>
        </form>
      </main>
    </div>
  )
}