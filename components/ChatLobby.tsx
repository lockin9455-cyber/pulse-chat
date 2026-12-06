'use client'

import { useEffect, useRef, useState } from 'react'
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
  sender_tier?: string
}

type OnlineUser = {
  user_id: string
  alias: string
  plan_tier?: string
  active_room_id?: string | null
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
  const [lounges] = useState<Room[]>(initialLounges)
  const [dms, setDms] = useState<Room[]>(initialDms)
  const [activeRoom, setActiveRoom] = useState<Room | null>(initialLounges[0] || null)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [aliasMap, setAliasMap] = useState<Record<string, string>>(initialAliasMap)
  const [matching, setMatching] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [showUpgrade, setShowUpgrade] = useState(false)
  const [hoursLeft, setHoursLeft] = useState<number | null>(null)
  const [onlineUsers, setOnlineUsers] = useState<Record<string, OnlineUser>>({})

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const presenceChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const activeRoomIdRef = useRef<string | null>(initialLounges[0]?.id || null)
  const supabase = createClient()
  const router = useRouter()

  activeRoomIdRef.current = activeRoom?.id || null

  const isTrialExpired =
    profile.plan_tier === 'trial' && hoursLeft !== null && hoursLeft <= 0

  // 1. Track live users globally via Supabase Realtime Presence
  useEffect(() => {
    const channel = supabase.channel('pulsechat-live-presence', {
      config: { presence: { key: profile.id } },
    })

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<OnlineUser>()
        const activeMap: Record<string, OnlineUser> = {}

        Object.entries(state).forEach(([userId, presences]) => {
          if (presences && presences.length > 0) {
            activeMap[userId] = presences[0]
          }
        })

        setOnlineUsers(activeMap)
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: profile.id,
            alias: profile.alias,
            plan_tier: profile.plan_tier,
            active_room_id: activeRoomIdRef.current,
          })
        }
      })

    presenceChannelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
      presenceChannelRef.current = null
    }
  }, [supabase, profile.id, profile.alias, profile.plan_tier])

  // Update active room in presence payload when switching rooms
  useEffect(() => {
    if (!presenceChannelRef.current) return
    presenceChannelRef.current.track({
      user_id: profile.id,
      alias: profile.alias,
      plan_tier: profile.plan_tier,
      active_room_id: activeRoom?.id || null,
    })
  }, [activeRoom?.id, profile.id, profile.alias, profile.plan_tier])

  // 2. Verify Stripe Checkout return session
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

  // 3. Compute trial countdown safely in the browser after mount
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
    return otherId
      ? `@${aliasMap[otherId] || onlineUsers[otherId]?.alias || 'MysteryUser'}`
      : 'Private Match'
  }

  const isDmPartnerOnline = (room: Room) => {
    if (room.type !== 'dm') return false
    const otherId = room.participant_ids.find((id) => id !== profile.id)
    return otherId ? Boolean(onlineUsers[otherId]) : false
  }

  // 4. Load room messages and subscribe to Realtime inserts
  useEffect(() => {
    if (!activeRoom) return

    const loadMessages = async () => {
      const { data } = await supabase
        .from('messages')
        .select('id, room_id, sender_id, content, created_at, profiles(alias, plan_tier)')
        .eq('room_id', activeRoom.id)
        .order('created_at', { ascending: true })
        .limit(60)

      if (data) {
        const formatted: Message[] = data.map((m: Record<string, unknown>) => {
          const prof = m.profiles as
            | { alias?: string; plan_tier?: string }
            | { alias?: string; plan_tier?: string }[]
            | null
          const profileObj = Array.isArray(prof) ? prof[0] : prof
          const alias = profileObj?.alias || aliasMap[m.sender_id as string] || 'Anon'
          return {
            id: m.id as string,
            room_id: m.room_id as string,
            sender_id: m.sender_id as string,
            content: m.content as string,
            created_at: m.created_at as string,
            sender_alias: alias,
            sender_tier: profileObj?.plan_tier || 'trial',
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

          const { data: senderProf } = await supabase
            .from('profiles')
            .select('alias, plan_tier')
            .eq('id', incoming.sender_id)
            .single()

          const senderAlias = senderProf?.alias || aliasMap[incoming.sender_id] || 'Anon'
          const senderTier =
            senderProf?.plan_tier ||
            (incoming.sender_id === profile.id ? profile.plan_tier : 'trial')

          setAliasMap((prev) => ({ ...prev, [incoming.sender_id]: senderAlias }))

          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev
            return [...prev, { ...incoming, sender_alias: senderAlias, sender_tier: senderTier }]
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [activeRoom, supabase, aliasMap, profile.id, profile.plan_tier])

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

  const openOrCreateDm = async (target: { id: string; alias: string }) => {
    if (isTrialExpired) {
      setShowUpgrade(true)
      return
    }

    setAliasMap((prev) => ({ ...prev, [target.id]: target.alias }))

    const existingLocalDm = dms.find(
      (dm) => dm.participant_ids.includes(target.id) && dm.participant_ids.includes(profile.id)
    )
    if (existingLocalDm) {
      setActiveRoom(existingLocalDm)
      return
    }

    setMatching(true)
    setStatusMsg(null)

    const { data: existingDbRooms } = await supabase
      .from('rooms')
      .select('id, name, type, participant_ids')
      .eq('type', 'dm')
      .contains('participant_ids', [profile.id, target.id])
      .limit(1)

    if (existingDbRooms && existingDbRooms.length > 0) {
      const found = existingDbRooms[0] as Room
      setDms((prev) => (prev.some((r) => r.id === found.id) ? prev : [found, ...prev]))
      setActiveRoom(found)
      setMatching(false)
      return
    }

    const { data: createdRoom, error: roomError } = await supabase
      .from('rooms')
      .insert({
        type: 'dm',
        participant_ids: [profile.id, target.id],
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

    const liveCandidates = candidates.filter((c) => Boolean(onlineUsers[c.id]))
    const activePool = liveCandidates.length > 0 ? liveCandidates : candidates

    const sharedVibeCandidates = activePool.filter((c) =>
      (c.vibe_tags || []).some((tag: string) => profile.vibe_tags.includes(tag))
    )
    const pool = sharedVibeCandidates.length > 0 ? sharedVibeCandidates : activePool
    const chosen = pool[Math.floor(Math.random() * pool.length)]

    setMatching(false)
    await openOrCreateDm({ id: chosen.id, alias: chosen.alias })
  }

  const handleLogout = async () => {
    if (presenceChannelRef.current) {
      await supabase.removeChannel(presenceChannelRef.current)
    }
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const allLiveUsers: OnlineUser[] = Object.values({
    [profile.id]: {
      user_id: profile.id,
      alias: profile.alias,
      plan_tier: profile.plan_tier,
      active_room_id: activeRoom?.id || null,
    },
    ...onlineUsers,
  })

  // Deduplicate DMs per partner in sidebar
  const uniqueDms = dms.filter((room, index, arr) => {
    const otherId = room.participant_ids.find((id) => id !== profile.id) || room.id
    return (
      arr.findIndex(
        (r) => (r.participant_ids.find((id) => id !== profile.id) || r.id) === otherId
      ) === index
    )
  })

  const loungeLiveUsers = activeRoom
    ? allLiveUsers.filter((u) => u.active_room_id === activeRoom.id)
    : []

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
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-lg tracking-tight text-violet-400">PulseChat</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/80 border border-emerald-700/60 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
                {allLiveUsers.length} Live
              </span>
            </div>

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

        {/* WHO IS LIVE RIGHT NOW */}
        <div className="px-3 py-2.5 border-b border-zinc-800 bg-zinc-900/60">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500 px-1 mb-2">
            Who&apos;s Live ({allLiveUsers.length})
          </p>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {allLiveUsers.map((u) => {
              const isSelf = u.user_id === profile.id
              if (isSelf) {
                return (
                  <span
                    key={u.user_id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-zinc-800/80 border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-300"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    @{u.alias} (You)
                  </span>
                )
              }

              return (
                <button
                  key={u.user_id}
                  onClick={() => openOrCreateDm({ id: u.user_id, alias: u.alias })}
                  disabled={matching}
                  title={`Click to chat privately with @${u.alias}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-700/60 px-2.5 py-1 text-[11px] text-emerald-200 transition disabled:opacity-50"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>
                    @{u.alias} {u.plan_tier === 'mega' ? '⚡' : ''}
                  </span>
                </button>
              )
            })}
          </div>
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
              1-on-1 Private Matches ({uniqueDms.length})
            </p>
            {uniqueDms.length === 0 ? (
              <p className="text-xs text-zinc-600 px-2">
                Click any live user above or scan for a vibe match.
              </p>
            ) : (
              <div className="space-y-1">
                {uniqueDms.map((room) => {
                  const online = isDmPartnerOnline(room)
                  return (
                    <button
                      key={room.id}
                      onClick={() => setActiveRoom(room)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm transition ${
                        activeRoom?.id === room.id
                          ? 'bg-fuchsia-600/20 border border-fuchsia-500/40 text-white font-medium'
                          : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
                      }`}
                    >
                      <span className="truncate">{getRoomTitle(room)}</span>
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          online ? 'bg-emerald-400' : 'bg-zinc-600'
                        }`}
                        title={online ? 'Online now' : 'Offline'}
                      />
                    </button>
                  )
                })}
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
          <div className="min-w-0">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <span>{activeRoom ? getRoomTitle(activeRoom) : 'Select a Room'}</span>
              {activeRoom?.type === 'dm' && (
                <span
                  className={`text-[11px] font-normal ${
                    isDmPartnerOnline(activeRoom) ? 'text-emerald-400' : 'text-zinc-500'
                  }`}
                >
                  {isDmPartnerOnline(activeRoom) ? '● Live now' : '● Offline'}
                </span>
              )}
            </h2>
            <p className="text-[11px] text-zinc-400 truncate">
              {activeRoom?.type === 'dm'
                ? 'Private 1-on-1 Anonymous Chat'
                : `Live Public Vibe Lounge • ${loungeLiveUsers.length} active here (${loungeLiveUsers
                    .map((u) => (u.user_id === profile.id ? `@${u.alias} (You)` : `@${u.alias}`))
                    .join(', ')})`}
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
              const senderOnline = Boolean(onlineUsers[msg.sender_id])
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <span className="text-[11px] text-zinc-500 mb-1 px-1 inline-flex items-center gap-1.5">
                    {!isMe && senderOnline && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                        title="Online now"
                      />
                    )}
                    <span>
                      {isMe
                        ? `You${profile.plan_tier === 'mega' ? ' ⚡' : ''}`
                        : `@${msg.sender_alias}${msg.sender_tier === 'mega' ? ' ⚡' : ''}`}
                    </span>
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
