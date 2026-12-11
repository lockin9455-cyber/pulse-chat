import { GuestEntryCard } from "@/components/GuestEntryCard";
import WindowGate from '@/components/WindowGate'
import { Suspense } from 'react'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ChatLobby from '@/components/ChatLobby'

async function AuthenticatedLobby() {
  await connection()
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, alias, vibe_tags, plan_tier, trial_ends_at, subscription_ends_at')
    .eq('id', user.id)
    .single()

  if (!profile) {
    redirect('/onboarding')
  }

  const { data: lounges } = await supabase
    .from('rooms')
    .select('id, name, type, participant_ids')
    .eq('type', 'lounge')
    .order('created_at', { ascending: true })

  const { data: dms } = await supabase
    .from('rooms')
    .select('id, name, type, participant_ids')
    .eq('type', 'dm')
    .contains('participant_ids', [user.id])
    .order('created_at', { ascending: false })

  const partnerIds = Array.from(
    new Set(
      (dms || [])
        .flatMap((dm) => dm.participant_ids)
        .filter((id) => id !== user.id)
    )
  )

  const initialAliasMap: Record<string, string> = {
    [profile.id]: profile.alias,
  }

  if (partnerIds.length > 0) {
    const { data: partners } = await supabase
      .from('profiles')
      .select('id, alias')
      .in('id', partnerIds)

    partners?.forEach((p) => {
      initialAliasMap[p.id] = p.alias
    })
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
      <WindowGate
        discordUrl="https://discord.gg/YOUR_INVITE"
        gumroadPassUrl="https://YOUR_GUMROAD_LINK"
      >
        <div className="w-full">
          <ChatLobby
            profile={profile}
            initialLounges={(lounges as never[]) || []}
            initialDms={(dms as never[]) || []}
            initialAliasMap={initialAliasMap}
          />
        </div>
      </WindowGate>
    </div>
  )
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen bg-zinc-950 text-zinc-400 flex items-center justify-center text-sm">
          Loading PulseChat...
        </div>
      }
    >
      <AuthenticatedLobby />
    </Suspense>
  )
}