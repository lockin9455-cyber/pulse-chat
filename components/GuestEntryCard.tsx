"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function GuestEntryCard() {
  const [nickname, setNickname] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  async function handleGuestStart(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      const { error: signInError } = await supabase.auth.signInAnonymously({
        options: {
          data: {
            nickname: nickname.trim() || "Guest",
          },
        },
      });

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
        return;
      }
    }

    router.push("/");
    router.refresh();
  }

  return (
    <form
      onSubmit={handleGuestStart}
      className="space-y-3 rounded-2xl border border-purple-500/30 bg-zinc-900/80 p-5"
    >
      <h3 className="text-lg font-semibold text-white">
        Try 2 Free Matches Instantly
      </h3>
      <p className="text-sm text-zinc-400">
        No email or password needed. Jump straight into the 9 PM–12 AM room.
      </p>
      <input
        type="text"
        maxLength={20}
        placeholder="Enter a nickname (optional)"
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-purple-600 py-2.5 text-sm font-medium text-white hover:bg-purple-500 disabled:opacity-50"
      >
        {loading ? "Entering room..." : "Chat Now as Guest"}
      </button>
    </form>
  );
}