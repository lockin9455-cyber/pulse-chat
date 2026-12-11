"use client";

import { useEffect, useState } from "react";
import { getMultiWindowStatus, WindowStatus } from "@/lib/istWindow";

interface WindowGateProps {
  discordUrl: string;
  gumroadPassUrl: string;
  children: React.ReactNode;
}

export default function WindowGate({
  discordUrl,
  gumroadPassUrl,
  children,
}: WindowGateProps) {
  const [status, setStatus] = useState<WindowStatus | null>(null);

  useEffect(() => {
    const update = () => setStatus(getMultiWindowStatus(new Date()));
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!status) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-zinc-400">
        Syncing Pulse server clock...
      </div>
    );
  }

  if (status.isOpen) {
    return <>{children}</>;
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-cyan-500/30 bg-zinc-950/90 p-8 text-center shadow-[0_0_40px_rgba(6,182,212,0.15)]">
      <span className="mb-3 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-cyan-300">
        Next Wave: {status.nextWindowName} • Opens at {status.localTimeLabel} your time
      </span>

      <h2 className="mt-2 text-2xl font-bold text-white">
        PulseChat Opens In
      </h2>

      <div className="my-4 font-mono text-4xl font-extrabold tracking-widest text-cyan-400">
        {status.formattedCountdown}
      </div>

      <p className="mb-4 text-xs font-medium text-zinc-400">
        {status.isDifferentTimezone
          ? `Local time: ${status.localTimeLabel} (${status.istTimeLabel})`
          : `Server schedule: ${status.istTimeLabel}`}
      </p>

      <p className="text-sm text-zinc-400">
        Everyone connects during the same live window so rooms stay packed and
        matches happen in seconds.
      </p>

      <div className="mt-6 flex w-full flex-col gap-3">
        <a
          href={discordUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500"
        >
          Hang Out in Discord While Waiting
        </a>

        <a
          href={gumroadPassUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 px-4 py-3 text-sm font-semibold text-fuchsia-300 transition hover:bg-fuchsia-500/20"
        >
          Get Mega Pass (Gender/Age Filters + Priority Queue)
        </a>
      </div>
    </div>
  );
}
