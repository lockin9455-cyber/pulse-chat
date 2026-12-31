"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const RESERVED_NAMES = new Set(["riya", "meera", "ananya", "tanya"]);

export function GuestEntryCard() {
  const [nickname, setNickname] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  async function handleGuestStart(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanAlias = nickname.trim().replace(/^@+/, "");

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(cleanAlias)) {
      setError("Use 3–20 characters (letters, numbers, or _ only).");
      return;
    }

    if (RESERVED_NAMES.has(cleanAlias.toLowerCase())) {
      setError(`@${cleanAlias} is already taken. Pick another unique name.`);
      return;
    }

    setLoading(true);

    const {
      data: { user: existingUser },
    } = await supabase.auth.getUser();

    let userId = existingUser?.id || null;
    let alreadyOwnsAlias = false;

    if (userId) {
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("alias")
        .eq("id", userId)
        .maybeSingle();

      if (existingProfile?.alias?.toLowerCase() === cleanAlias.toLowerCase()) {
        alreadyOwnsAlias = true;
      }
    }

    // 1. Verify name is unique before creating a guest session or updating
    if (!alreadyOwnsAlias) {
      const { data: available, error: checkError } = await supabase.rpc(
        "is_alias_available",
        { candidate: cleanAlias }
      );

      if (checkError) {
        setError("Could not verify username availability. Try again.");
        setLoading(false);
        return;
      }

      if (!available) {
        setError(`@${cleanAlias} is already taken. Choose a different name.`);
        setLoading(false);
        return;
      }
    }

    // 2. Sign in anonymously if no active session exists
    if (!userId) {
      const { data: authData, error: signInError } =
        await supabase.auth.signInAnonymously({
          options: {
            data: {
              alias: cleanAlias,
              nickname: cleanAlias,
            },
          },
        });

      if (signInError || !authData.user) {
        setError(signInError?.message || "Guest sign-in failed.");
        setLoading(false);
        return;
      }

      userId = authData.user.id;
    }

    // 3. Save the exact typed name on profiles (overwrites any auto-generated "Anon_...")
    const { data: updatedRows, error: updateError } = await supabase
      .from("profiles")
      .update({ alias: cleanAlias })
      .eq("id", userId)
      .select("id");

    if (updateError) {
      setError(
        updateError.code === "23505"
          ? `@${cleanAlias} was just taken. Pick another name.`
          : updateError.message
      );
      setLoading(false);
      return;
    }

    // If no trigger created a profile row yet, insert one directly
    if (!updatedRows || updatedRows.length === 0) {
      const { error: insertError } = await supabase
        .from("profiles")
        .insert({ id: userId, alias: cleanAlias });

      if (insertError) {
        setError(
          insertError.code === "23505"
            ? `@${cleanAlias} was just taken. Pick another name.`
            : insertError.message
        );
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
        required
        minLength={3}
        maxLength={20}
        placeholder="Choose a unique name (3–20 chars)"
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={loading || nickname.trim().length < 3}
        className="w-full rounded-lg bg-purple-600 py-2.5 text-sm font-medium text-white hover:bg-purple-500 disabled:opacity-50"
      >
        {loading ? "Entering room..." : "Chat Now as Guest"}
      </button>
    </form>
  );
}