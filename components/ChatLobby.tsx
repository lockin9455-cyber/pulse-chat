'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import UpgradeModal from '@/components/UpgradeModal'
import { containsRestrictedWord, censorRestrictedWords } from '@/lib/moderation'

type Profile = {
  id: string
  alias: string
  vibe_tags: string[]
  plan_tier: string
  trial_ends_at: string
  subscription_ends_at?: string | null
  blocked_users?: string[]
  age?: number | null
  gender?: string | null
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
  age?: number | null
  gender?: string | null
  active_room_id?: string | null
  emoji?: string
}

type BotPersona = {
  botId: string
  name: string
  age: number
  vibe: string
  city: string
  userCity?: string
}

const REPORT_REASONS = [
  'Spam or promotional links',
  'Harassment or abusive language',
  'Inappropriate or explicit content',
  'Impersonation or scam attempt',
]

function formatShortBadge(age?: number | null, gender?: string | null) {
  if (!age && !gender) return ''
  const gCode =
    gender === 'female'
      ? 'F'
      : gender === 'male'
      ? 'M'
      : gender === 'non-binary'
      ? 'NB'
      : ''
  return `${age ?? ''}${gCode}`
}

const isBotRoom = (roomId?: string | null) => Boolean(roomId?.startsWith('bot-room-'))

const AMBIENT_BOTS: (OnlineUser & { vibe: string })[] = [
  { user_id: 'bot_riya', alias: 'Riya', age: 21, gender: 'female', plan_tier: 'trial', emoji: '🔥', vibe: 'teasing, playful, bold late-night energy' },
  { user_id: 'bot_meera', alias: 'Meera', age: 22, gender: 'female', plan_tier: 'trial', emoji: '🌙', vibe: 'flirty, slightly sarcastic, bored in hostel' },
  { user_id: 'bot_ananya', alias: 'Ananya', age: 20, gender: 'female', plan_tier: 'trial', emoji: '💋', vibe: "chaotic, curious, spicy, can't sleep" },
  { user_id: 'bot_tanya', alias: 'Tanya', age: 23, gender: 'female', plan_tier: 'mega', emoji: '😏', vibe: 'confident, smooth, loves late-night secrets' },
]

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
  const [isGuest, setIsGuest] = useState(false)
  const [lounges] = useState<Room[]>(initialLounges)
  const [dms, setDms] = useState<Room[]>(initialDms)
  const [activeRoom, setActiveRoom] = useState<Room | null>(initialLounges[0] || null)
  const [mobileShowChat, setMobileShowChat] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [aliasMap, setAliasMap] = useState<Record<string, string>>(initialAliasMap)
  const [matching, setMatching] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [showUpgrade, setShowUpgrade] = useState(false)
  const [hoursLeft, setHoursLeft] = useState<number | null>(null)
  const [isPaidExpired, setIsPaidExpired] = useState(false)
  const [onlineUsers, setOnlineUsers] = useState<Record<string, OnlineUser>>({})
  const [blockedIds, setBlockedIds] = useState<string[]>(initialProfile.blocked_users || [])
  const [showReportModal, setShowReportModal] = useState(false)
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0])
  const [submittingReport, setSubmittingReport] = useState(false)

  // Fallback Bot States
  const [botPersonas, setBotPersonas] = useState<Record<string, BotPersona>>({})
  const [disconnectedBotRooms, setDisconnectedBotRooms] = useState<string[]>([])
  const [typingRoomId, setTypingRoomId] = useState<string | null>(null)

  // Mega Pass 1-on-1 Match Filters
  const [preferredGender, setPreferredGender] = useState<string>('any')
  const [minAge, setMinAge] = useState<number>(18)
  const [maxAge, setMaxAge] = useState<number>(35)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const presenceChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const activeRoomIdRef = useRef<string | null>(initialLounges[0]?.id || null)
  const aliasMapRef = useRef<Record<string, string>>(initialAliasMap)
  const botMessagesRef = useRef<Record<string, Message[]>>({})
  const isMountedRef = useRef(true)
  const supabase = createClient()
  const router = useRouter()

  activeRoomIdRef.current = activeRoom?.id || null
  aliasMapRef.current = aliasMap

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const isAccessExpired =
    !isGuest &&
    ((profile.plan_tier === 'trial' && hoursLeft !== null && hoursLeft <= 0) ||
      ((profile.plan_tier === 'normal' || profile.plan_tier === 'mega') && isPaidExpired))

  const isActiveMega = !isGuest && profile.plan_tier === 'mega' && !isPaidExpired
  const safeMinAge = Math.max(18, Math.min(minAge, maxAge))
  const safeMaxAge = Math.min(99, Math.max(minAge, maxAge))

  const selectRoom = (room: Room) => {
    setActiveRoom(room)
    setMobileShowChat(true)
    setStatusMsg(null)
  }

  // Realistic typing & multi-bubble delivery for fallback bot
  const deliverBotBubbles = async (
    roomId: string,
    persona: BotPersona,
    bubbles: string[]
  ) => {
    for (let i = 0; i < bubbles.length; i++) {
      const text = bubbles[i]
      if (!isMountedRef.current) return

      // 1. Reading pause before first reply (2.5–5.5s); shorter gap between follow-up bubbles (1–2.8s)
      const prePauseMs =
        i === 0
          ? 2500 + Math.random() * 3000
          : 1000 + Math.random() * 1800
      await new Promise((r) => setTimeout(r, prePauseMs))
      if (!isMountedRef.current) return

      // 2. Realistic phone typing speed (~120–185ms/char, min 1.8s, max 8.5s)
      const msPerChar = 120 + Math.random() * 65
      const typingMs = Math.min(8500, Math.max(1800, text.length * msPerChar))

      setTypingRoomId(roomId)

      // 3. Occasional mid-message pause on longer replies (like backspacing or thinking)
      if (text.length > 28 && Math.random() < 0.35) {
        await new Promise((r) => setTimeout(r, typingMs * 0.45))
        if (!isMountedRef.current) return
        setTypingRoomId((curr) => (curr === roomId ? null : curr))

        await new Promise((r) => setTimeout(r, 900 + Math.random() * 800))
        if (!isMountedRef.current) return
        setTypingRoomId(roomId)

        await new Promise((r) => setTimeout(r, typingMs * 0.55))
      } else {
        await new Promise((r) => setTimeout(r, typingMs))
      }

      if (!isMountedRef.current) return
      setTypingRoomId((curr) => (curr === roomId ? null : curr))

      const botMsg: Message = {
        id: crypto.randomUUID(),
        room_id: roomId,
        sender_id: persona.botId,
        content: text,
        created_at: new Date().toISOString(),
        sender_alias: persona.name,
        sender_tier: 'trial',
      }

      const updated = [...(botMessagesRef.current[roomId] || []), botMsg]
      botMessagesRef.current[roomId] = updated

      if (activeRoomIdRef.current === roomId) {
        setMessages(updated)
      }
    }
  }
 const startBotMatch = async (preset?: {
  botId: string
  name: string
  age: number
  vibe: string
}) => {
  try {
    if (preset) {
      const existing = dms.find((r) => r.id === `bot-room-${preset.botId}`)
      if (existing) {
        setMatching(false)
        selectRoom(existing)
        return
      }
    }

    await new Promise((r) => setTimeout(r, preset ? 600 : 2200 + Math.random() * 1800))
    if (!isMountedRef.current) return

    const res = await fetch('/api/bot-init')
    if (!res.ok) throw new Error('Bot init failed')
    const fetched: BotPersona = await res.json()
    const persona: BotPersona = preset ? { ...fetched, ...preset } : fetched

    const botRoomId = `bot-room-${persona.botId}`
    const botRoom: Room = {
      id: botRoomId,
      name: null,
      type: 'dm',
      participant_ids: [profile.id, persona.botId],
    }

    setAliasMap((prev) => ({ ...prev, [persona.botId]: persona.name }))
    setBotPersonas((prev) => ({ ...prev, [botRoomId]: persona }))
    botMessagesRef.current[botRoomId] = []
    setDms((prev) => [botRoom, ...prev])
    setMatching(false)
    selectRoom(botRoom)

    const openers = [
  ['heyy 👀', 'still awake or just overthinking? 🌙'],
  ['hii ✨', 'cant sleep either? come entertain me 😏'],
  ['heyy 🔥', 'bored af rn, wyd?'],
  ['hey stranger 🤭', 'late night gang huh? 👀'],
  ['yo 🌙', 'tell me a secret, im wide awake 💋'],
]
    const chosenOpener = openers[Math.floor(Math.random() * openers.length)]
    deliverBotBubbles(botRoomId, persona, chosenOpener)
  } catch {
    if (!isMountedRef.current) return
    setMatching(false)
    setStatusMsg('Could not find a match right now. Try scanning again in a few seconds.')
  }
}

  // Detect anonymous guest status & load profile details (skip /onboarding redirect for guests)
  useEffect(() => {
    let cancelled = false

    const initUserAndProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      const guestFlag = Boolean(user?.is_anonymous)
      if (!cancelled) {
        setIsGuest(guestFlag)
      }

      const { data } = await supabase
        .from('profiles')
        .select('alias, age, gender, blocked_users')
        .eq('id', profile.id)
        .single()

      if (cancelled) return

      if (!data) {
        if (!guestFlag) {
          router.push('/onboarding')
        }
        return
      }

      if (!guestFlag && (!data.age || data.age < 18 || !data.gender)) {
        router.push('/onboarding')
        return
      }

     setProfile((prev) => ({
        ...prev,
        alias: data.alias || prev.alias,
        age: data.age,
        gender: data.gender,
        blocked_users: data.blocked_users || [],
      }))
      if (data.blocked_users) {
        setBlockedIds(data.blocked_users)
      }
    }

    initUserAndProfile()

    return () => {
      cancelled = true
    }
  }, [supabase, profile.id, router])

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
            plan_tier: isGuest ? 'guest' : profile.plan_tier,
            age: profile.age ?? null,
            gender: profile.gender ?? null,
            active_room_id: activeRoomIdRef.current,
          })
        }
      })

    presenceChannelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
      presenceChannelRef.current = null
    }
  }, [supabase, profile.id, profile.alias, profile.plan_tier, profile.age, profile.gender, isGuest])

  // Update active room in presence payload when switching rooms
  useEffect(() => {
    if (!presenceChannelRef.current) return
    presenceChannelRef.current.track({
      user_id: profile.id,
      alias: profile.alias,
      plan_tier: isGuest ? 'guest' : profile.plan_tier,
      age: profile.age ?? null,
      gender: profile.gender ?? null,
      active_room_id: isBotRoom(activeRoom?.id) ? null : activeRoom?.id || null,
    })
  }, [activeRoom?.id, profile.id, profile.alias, profile.plan_tier, profile.age, profile.gender, isGuest])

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

  // 3. Compute trial & paid subscription expiration safely after mount
  useEffect(() => {
    if (isGuest || !profile.trial_ends_at) {
      setHoursLeft(null)
      setIsPaidExpired(false)
      return
    }

    const now = Date.now()
    const msLeft = new Date(profile.trial_ends_at).getTime() - now
    const remaining = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60)))
    setHoursLeft(remaining)

    const paidExpired =
      (profile.plan_tier === 'normal' || profile.plan_tier === 'mega') &&
      Boolean(profile.subscription_ends_at) &&
      new Date(profile.subscription_ends_at as string).getTime() <= now
    setIsPaidExpired(paidExpired)

    if ((profile.plan_tier === 'trial' && remaining <= 0) || paidExpired) {
      setShowUpgrade(true)
    }
  }, [isGuest, profile.trial_ends_at, profile.plan_tier, profile.subscription_ends_at])

  // 3.5 Notify Discord once per browser session when someone enters PulseChat
  useEffect(() => {
    if (!sessionStorage.getItem('pulse_notified')) {
      sessionStorage.setItem('pulse_notified', '1')
      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'Visitor Joined',
          detail: `@${profile.alias} (${isGuest ? 'Guest' : profile.plan_tier.toUpperCase()}) opened PulseChat.`,
        }),
      }).catch(() => {})
    }
  }, [profile.alias, profile.plan_tier, isGuest])

  const getDmPartnerId = (room: Room) =>
    room.participant_ids.find((id) => id !== profile.id) || null

  const getRoomTitle = (room: Room) => {
    if (room.type === 'lounge') return room.name || 'Vibe Lounge'
    const otherId = getDmPartnerId(room)
    return otherId
      ? `@${aliasMap[otherId] || onlineUsers[otherId]?.alias || 'MysteryUser'}`
      : 'Private Match'
  }

  const isDmPartnerOnline = (room: Room) => {
    if (room.type !== 'dm') return false
    if (isBotRoom(room.id)) {
      return !disconnectedBotRooms.includes(room.id)
    }
    const otherId = getDmPartnerId(room)
    return otherId ? Boolean(onlineUsers[otherId]) : false
  }

  // 4. Persistent Realtime subscription (skipped for local bot rooms)
  useEffect(() => {
    if (!activeRoom) return

    if (isBotRoom(activeRoom.id)) {
      setMessages(botMessagesRef.current[activeRoom.id] || [])
      return
    }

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
          const alias = profileObj?.alias || aliasMapRef.current[m.sender_id as string] || 'Anon'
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

          const senderAlias =
            senderProf?.alias || aliasMapRef.current[incoming.sender_id] || 'Anon'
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
  }, [activeRoom, supabase, profile.id, profile.plan_tier])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typingRoomId])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newMessage.trim() || !activeRoom || sending) return

    if (isAccessExpired) {
      setShowUpgrade(true)
      return
    }

    if (containsRestrictedWord(newMessage)) {
      setStatusMsg('Message blocked: restricted or abusive language is not allowed on PulseChat.')
      return
    }

    setSending(true)
    setStatusMsg(null)
    const content = newMessage.trim()
    setNewMessage('')

    // Handle local bot DM via /api/bot-reply
    if (isBotRoom(activeRoom.id)) {
      const roomId = activeRoom.id
      const persona = botPersonas[roomId]

      const userMsg: Message = {
        id: crypto.randomUUID(),
        room_id: roomId,
        sender_id: profile.id,
        content,
        created_at: new Date().toISOString(),
        sender_alias: profile.alias,
        sender_tier: profile.plan_tier,
      }

      const updatedHistory = [...(botMessagesRef.current[roomId] || []), userMsg]
      botMessagesRef.current[roomId] = updatedHistory
      setMessages(updatedHistory)
      setSending(false)

      if (!persona || disconnectedBotRooms.includes(roomId)) {
        return
      }

      // Natural sign-off after ~20 exchanges to cap API usage
      if (updatedHistory.length >= 40) {
        setDisconnectedBotRooms((prev) => (prev.includes(roomId) ? prev : [...prev, roomId]))
        await deliverBotBubbles(roomId, persona, ['battery 2% pe hai yaar', 'gotta go, gn'])
        return
      }

      try {
        const formatted = updatedHistory.map((m) => ({
          role: m.sender_id === profile.id ? 'user' : 'assistant',
          content: m.content,
        }))

        const res = await fetch('/api/bot-reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ persona, messages: formatted }),
        })
        const data = await res.json()
        if (Array.isArray(data.bubbles) && data.bubbles.length > 0) {
          await deliverBotBubbles(roomId, persona, data.bubbles)
        }
      } catch {
        await deliverBotBubbles(roomId, persona, ['wait network lag ho raha'])
      }
      return
    }

    // Normal Supabase room message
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

  const checkDailyDmAllowance = async () => {
    if (isActiveMega) return true

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const { count } = await supabase
      .from('rooms')
      .select('id', { count: 'exact', head: true })
      .eq('type', 'dm')
      .contains('participant_ids', [profile.id])
      .gte('created_at', since)

    if ((count ?? 0) >= 5) {
      setStatusMsg(
        'Daily limit reached (5 new 1-on-1 matches/day on Trial & Normal). Upgrade to Mega ⚡ for unlimited matches!'
      )
      setShowUpgrade(true)
      return false
    }
    return true
  }

  const openOrCreateDm = async (target: { id: string; alias: string }) => {
    if (isAccessExpired) {
      setShowUpgrade(true)
      return
    }
    const ambientBot = AMBIENT_BOTS.find((b) => b.user_id === target.id)
if (ambientBot) {
  setMatching(true)
  await startBotMatch({
    botId: ambientBot.user_id,
    name: ambientBot.alias,
    age: ambientBot.age ?? 21,
    vibe: ambientBot.vibe,
  })
  return
}
    if (blockedIds.includes(target.id)) {
      setStatusMsg(`You have blocked @${target.alias}.`)
      return
    }

    setAliasMap((prev) => ({ ...prev, [target.id]: target.alias }))

    const existingLocalDm = dms.find(
      (dm) => dm.participant_ids.includes(target.id) && dm.participant_ids.includes(profile.id)
    )
    if (existingLocalDm) {
      selectRoom(existingLocalDm)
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
      selectRoom(found)
      setMatching(false)
      return
    }

    // Server-side 2-match limit for anonymous guest users
    if (isGuest) {
      const { data: guestAllowed, error: guestErr } = await supabase.rpc('consume_guest_match', {
        max_matches: 2,
      })

      if (guestErr) {
        setMatching(false)
        setStatusMsg(guestErr.message)
        return
      }

      if (!guestAllowed) {
        setMatching(false)
        setStatusMsg(
          'You have used your 2 free guest matches! Create a free account to unlock your 72-hour trial.'
        )
        setShowUpgrade(true)
        return
      }
    }

    const allowed = await checkDailyDmAllowance()
    if (!allowed) {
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
      if (roomError?.message.includes('row-level security')) {
        setStatusMsg('Daily 1-on-1 match limit reached or pass expired. Upgrade to Mega ⚡!')
        setShowUpgrade(true)
      } else {
        setStatusMsg(roomError?.message || 'Could not create private chat.')
      }
      return
    }

    setDms((prev) => [createdRoom as Room, ...prev])
    selectRoom(createdRoom as Room)
  }

  const handleFindMatch = async () => {
    if (isAccessExpired) {
      setShowUpgrade(true)
      return
    }

    setMatching(true)
    setStatusMsg(null)

    let query = supabase
      .from('profiles')
      .select('id, alias, vibe_tags, plan_tier, age, gender')
      .neq('id', profile.id)

    if (isActiveMega) {
      query = query.gte('age', safeMinAge).lte('age', safeMaxAge)
      if (preferredGender !== 'any') {
        query = query.eq('gender', preferredGender)
      }
    }

    const { data: candidates, error } = await query.limit(100)
    const eligible = (candidates || []).filter((c) => !blockedIds.includes(c.id))

    // Only consider real users who are actually live right now
    const liveCandidates = error ? [] : eligible.filter((c) => Boolean(onlineUsers[c.id]))
    const freshLiveCandidates = liveCandidates.filter(
      (c) => !dms.some((dm) => dm.participant_ids.includes(c.id))
    )

    // Use fallback bot when nobody else is online, or very few are online and already matched
    const shouldFallbackToBot =
      liveCandidates.length === 0 ||
      (liveCandidates.length <= 2 && freshLiveCandidates.length === 0)

    if (shouldFallbackToBot) {
      if (isActiveMega && preferredGender !== 'any' && preferredGender !== 'female') {
        const genderLabel = preferredGender.toUpperCase()
        setStatusMsg(
          `No live users currently match your Mega filter (${genderLabel}, ages ${safeMinAge}–${safeMaxAge}). Widen your age range or set Gender to "Any".`
        )
        setMatching(false)
        return
      }

      await startBotMatch()
      return
    }

    // Prioritize: 1) Fresh live users, 2) Mega Pass users, 3) Shared vibe tags
    const activePool = freshLiveCandidates.length > 0 ? freshLiveCandidates : liveCandidates

    const megaPriorityPool = activePool.filter(
      (c) => onlineUsers[c.id]?.plan_tier === 'mega' || c.plan_tier === 'mega'
    )
    const tierPool = megaPriorityPool.length > 0 ? megaPriorityPool : activePool

    const sharedVibeCandidates = tierPool.filter((c) =>
      (c.vibe_tags || []).some((tag: string) => profile.vibe_tags.includes(tag))
    )
    const finalPool = sharedVibeCandidates.length > 0 ? sharedVibeCandidates : tierPool
    const chosen = finalPool[Math.floor(Math.random() * finalPool.length)]

    setMatching(false)
    await openOrCreateDm({ id: chosen.id, alias: chosen.alias })
  }

  const handleBlockPartner = async () => {
    if (!activeRoom || activeRoom.type !== 'dm') return
    const otherId = getDmPartnerId(activeRoom)
    if (!otherId) return

    const otherAlias = aliasMap[otherId] || onlineUsers[otherId]?.alias || 'user'

    if (isBotRoom(activeRoom.id)) {
      setDms((prev) => prev.filter((r) => r.id !== activeRoom.id))
      setActiveRoom(lounges[0] || null)
      setMobileShowChat(false)
      setStatusMsg(`Blocked @${otherAlias}. Their messages are hidden and you won't be matched again.`)
      return
    }

    const updatedBlocked = Array.from(new Set([...blockedIds, otherId]))

    const { error } = await supabase
      .from('profiles')
      .update({ blocked_users: updatedBlocked })
      .eq('id', profile.id)

    if (error) {
      setStatusMsg(error.message)
      return
    }

    setBlockedIds(updatedBlocked)
    setActiveRoom(lounges[0] || null)
    setMobileShowChat(false)
    setStatusMsg(`Blocked @${otherAlias}. Their messages are hidden and you won't be matched again.`)
  }

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeRoom || activeRoom.type !== 'dm') return
    const otherId = getDmPartnerId(activeRoom)
    if (!otherId) return

    if (isBotRoom(activeRoom.id)) {
      setShowReportModal(false)
      setStatusMsg('Report submitted to PulseChat safety review. You can also block this user anytime.')
      return
    }

    setSubmittingReport(true)
    const { error } = await supabase.from('reports').insert({
      reporter_id: profile.id,
      reported_user_id: otherId,
      room_id: activeRoom.id,
      reason: reportReason,
    })
    setSubmittingReport(false)
    setShowReportModal(false)

    if (error) {
      setStatusMsg(error.message)
    } else {
      setStatusMsg('Report submitted to PulseChat safety review. You can also block this user anytime.')
    }
  }

  const handleLogout = async () => {
    if (presenceChannelRef.current) {
      await supabase.removeChannel(presenceChannelRef.current)
    }
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const realLiveUsers: OnlineUser[] = Object.values({
  [profile.id]: {
    user_id: profile.id,
    alias: profile.alias,
    plan_tier: isGuest ? 'guest' : profile.plan_tier,
    age: profile.age ?? null,
    gender: profile.gender ?? null,
    active_room_id: isBotRoom(activeRoom?.id) ? null : activeRoom?.id || null,
  },
  ...onlineUsers,
}).filter((u) => !blockedIds.includes(u.user_id))

const allLiveUsers: OnlineUser[] =
  realLiveUsers.length < 6
    ? [...realLiveUsers, ...AMBIENT_BOTS.filter((b) => !blockedIds.includes(b.user_id))]
    : realLiveUsers

  // Apply Mega gender & age filter to the "Who's Live" pill list
  const visibleLiveUsers: OnlineUser[] = allLiveUsers.filter((u) => {
    if (u.user_id === profile.id) return true
    if (!isActiveMega) return true

    const matchesGender =
      preferredGender === 'any' || (u.gender && u.gender === preferredGender)
    const matchesAge =
      typeof u.age === 'number' && u.age >= safeMinAge && u.age <= safeMaxAge

    return Boolean(matchesGender && matchesAge)
  })

  const uniqueDms = dms.filter((room, index, arr) => {
    const otherId = getDmPartnerId(room)
    if (otherId && blockedIds.includes(otherId)) return false
    const key = otherId || room.id
    return arr.findIndex((r) => (getDmPartnerId(r) || r.id) === key) === index
  })

  const loungeLiveUsers = activeRoom
    ? allLiveUsers.filter((u) => u.active_room_id === activeRoom.id)
    : []

  const visibleMessages = messages.filter((m) => !blockedIds.includes(m.sender_id))
  const myBadge = formatShortBadge(profile.age, profile.gender)

  return (
    <div className="h-screen bg-zinc-950 text-white flex flex-col md:flex-row overflow-hidden">
      <UpgradeModal
        isOpen={showUpgrade}
        isExpired={isAccessExpired}
        currentTier={isGuest ? 'guest' : profile.plan_tier}
        onClose={() => setShowUpgrade(false)}
        onUpgraded={(newTier, endsAt) => {
          setProfile((prev) => ({
            ...prev,
            plan_tier: newTier,
            subscription_ends_at: endsAt,
          }))
          setIsPaidExpired(false)
          setStatusMsg(`Welcome to ${newTier.toUpperCase()} Pass! Your access is active for 30 days.`)
        }}
      />

      {/* REPORT USER MODAL */}
      {showReportModal && activeRoom?.type === 'dm' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                Report {getRoomTitle(activeRoom)}
              </h3>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="text-zinc-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Select a reason below. Our safety team logs the chat room ID for review.
            </p>
            <div className="space-y-2">
              {REPORT_REASONS.map((reason) => (
                <label
                  key={reason}
                  className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5 text-xs cursor-pointer hover:border-violet-500/50"
                >
                  <input
                    type="radio"
                    name="reportReason"
                    value={reason}
                    checked={reportReason === reason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="accent-violet-600"
                  />
                  <span>{reason}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="px-4 py-2 rounded-xl bg-zinc-800 text-xs text-zinc-300 hover:bg-zinc-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReport}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white disabled:opacity-50"
              >
                {submittingReport ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LEFT SIDEBAR */}
      <aside
        className={`${
          mobileShowChat ? 'hidden md:flex' : 'flex flex-1 md:flex-initial'
        } w-full md:w-80 bg-zinc-900 border-r border-zinc-800 flex-col shrink-0 min-h-0`}
      >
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
              {isGuest
                ? 'Guest (2 Free) • Claim 72h'
                : profile.plan_tier === 'trial'
                ? hoursLeft === null
                  ? 'Trial • Upgrade'
                  : hoursLeft > 0
                  ? `Trial: ${hoursLeft}h • Upgrade`
                  : 'Trial Expired • Upgrade'
                : isPaidExpired
                ? 'Pass Expired • Renew'
                : `${profile.plan_tier.toUpperCase()} ⚡`}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>
              Mask:{' '}
              <strong className="text-white">
                @{profile.alias} {!isGuest && profile.plan_tier === 'mega' ? '⚡' : ''}
              </strong>
              {myBadge && (
                <span className="ml-1.5 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                  {myBadge}
                </span>
              )}
            </span>
            <button
              onClick={() => (isGuest ? setShowUpgrade(true) : router.push('/onboarding'))}
              className="text-violet-400 hover:underline"
            >
              {isGuest ? 'Claim Trial' : 'Edit'}
            </button>
          </div>
        </div>

        {/* 1-on-1 Match CTA + Mega Gender & Age Filter */}
        <div className="p-3 border-b border-zinc-800 space-y-2.5">
          <button
            onClick={handleFindMatch}
            disabled={matching}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 font-medium text-xs shadow-lg transition disabled:opacity-50"
          >
            {matching ? 'Scanning Vibes...' : '⚡ Find 1-on-1 Vibe Match'}
          </button>

          {/* Mega Exclusive Match Filter Bar */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Match Filter (Gender & Age)
              </span>
              {isActiveMega ? (
                <span className="text-[10px] font-semibold text-fuchsia-400">MEGA ⚡ ACTIVE</span>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowUpgrade(true)}
                  className="text-[10px] font-semibold text-violet-400 hover:text-violet-300"
                >
                  Unlock Mega ⚡
                </button>
              )}
            </div>

            {isActiveMega ? (
              <div className="grid grid-cols-3 gap-1.5">
                <select
                  value={preferredGender}
                  onChange={(e) => setPreferredGender(e.target.value)}
                  aria-label="Preferred Gender"
                  className="col-span-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[11px] text-white focus:border-fuchsia-500 focus:outline-none"
                >
                  <option value="any">Any</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="non-binary">Non-binary</option>
                </select>

                <div className="col-span-2 flex items-center gap-1">
                  <input
                    type="number"
                    min={18}
                    max={99}
                    value={minAge}
                    onChange={(e) => setMinAge(Math.max(18, Number(e.target.value) || 18))}
                    aria-label="Minimum Age"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[11px] text-center text-white focus:border-fuchsia-500 focus:outline-none"
                  />
                  <span className="text-[10px] text-zinc-500">to</span>
                  <input
                    type="number"
                    min={18}
                    max={99}
                    value={maxAge}
                    onChange={(e) => setMaxAge(Math.min(99, Number(e.target.value) || 35))}
                    aria-label="Maximum Age"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[11px] text-center text-white focus:border-fuchsia-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowUpgrade(true)}
                className="w-full flex items-center justify-between rounded-lg border border-dashed border-zinc-800 bg-zinc-900/50 px-2.5 py-1.5 text-[11px] text-zinc-400 hover:border-violet-600/60 hover:text-zinc-200 transition"
              >
                <span>Filter by Gender & Age (18+)</span>
                <span className="text-violet-400 font-medium">🔒 Mega</span>
              </button>
            )}
          </div>
        </div>

        {/* WHO IS LIVE RIGHT NOW (Filtered by Mega Gender & Age criteria) */}
        <div className="px-3 py-2.5 border-b border-zinc-800 bg-zinc-900/60">
          <div className="flex items-center justify-between px-1 mb-2">
            <p className="text-[11px] uppercase tracking-wider text-zinc-500">
              Who&apos;s Live ({visibleLiveUsers.length})
            </p>
            {isActiveMega && (
              <span className="text-[10px] text-fuchsia-400 font-medium capitalize">
                {preferredGender === 'any' ? 'All Genders' : `${preferredGender} Only`} •{' '}
                {safeMinAge}–{safeMaxAge}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {visibleLiveUsers.map((u) => {
              const isSelf = u.user_id === profile.id
              const badge = formatShortBadge(u.age, u.gender)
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
                    @{u.alias}
                    {badge ? ` • ${badge}` : ''}
                    {u.emoji ? ` ${u.emoji}` : ''}
                    {u.plan_tier === 'mega' ? ' ⚡' : ''}
                  </span>
                </button>
              )
            })}

            {isActiveMega && visibleLiveUsers.length === 1 && (
              <span className="text-[11px] text-zinc-500 px-1 py-0.5">
                No {preferredGender === 'any' ? 'matching' : preferredGender} users ({safeMinAge}–
                {safeMaxAge}) live right now.
              </span>
            )}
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
                  onClick={() => selectRoom(room)}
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
                      onClick={() => selectRoom(room)}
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
      <main
        className={`${
          mobileShowChat ? 'flex' : 'hidden md:flex'
        } flex-1 flex-col min-h-0`}
      >
        <header className="h-14 px-4 md:px-5 border-b border-zinc-800 bg-zinc-900/50 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileShowChat(false)}
              className="md:hidden px-2.5 py-1 rounded-lg bg-zinc-800 text-xs text-zinc-200 hover:bg-zinc-700 shrink-0"
            >
              ← Back
            </button>
            <div className="min-w-0">
              <h2 className="font-semibold text-sm flex items-center gap-2 truncate">
                <span className="truncate">
                  {activeRoom ? getRoomTitle(activeRoom) : 'Select a Room'}
                </span>
                {activeRoom?.type === 'dm' && (
                  <span
                    className={`text-[11px] font-normal shrink-0 ${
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
          </div>

          {activeRoom?.type === 'dm' && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setShowReportModal(true)}
                className="px-2.5 py-1 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-[11px] text-zinc-300 transition"
              >
                Report
              </button>
              <button
                onClick={handleBlockPartner}
                className="px-2.5 py-1 rounded-lg border border-rose-800/70 bg-rose-950/50 hover:bg-rose-900/60 text-[11px] text-rose-300 transition"
              >
                Block
              </button>
            </div>
          )}
        </header>

        {statusMsg && (
          <div className="mx-4 mt-3 px-4 py-2.5 rounded-xl bg-amber-950/60 border border-amber-700/60 text-amber-200 text-xs">
            {statusMsg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {visibleMessages.length === 0 && typingRoomId !== activeRoom?.id ? (
            <div className="h-full flex items-center justify-center text-xs text-zinc-500">
              No messages yet. Say hi anonymously!
            </div>
          ) : (
            visibleMessages.map((msg) => {
              const isMe = msg.sender_id === profile.id
              const senderOnline =
                Boolean(onlineUsers[msg.sender_id]) ||
                (isBotRoom(activeRoom?.id) &&
                  !disconnectedBotRooms.includes(activeRoom?.id || ''))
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
                        ? `You${!isGuest && profile.plan_tier === 'mega' ? ' ⚡' : ''}`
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
                    {censorRestrictedWords(msg.content)}
                  </div>
                </div>
              )
            })
          )}

          {activeRoom && typingRoomId === activeRoom.id && (
            <div className="flex flex-col items-start">
              <span className="text-[11px] text-zinc-500 mb-1 px-1">
                {getRoomTitle(activeRoom)} is typing...
              </span>
              <div className="px-4 py-2.5 rounded-2xl rounded-bl-sm bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-400 animate-bounce [animation-delay:0ms]" />
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-400 animate-bounce [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-400 animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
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
              isAccessExpired
                ? 'Pass expired — upgrade to send messages...'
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