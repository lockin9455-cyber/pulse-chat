export interface ChatWindow {
  name: string;
  startHour: number; // 0-23 in IST
  endHour: number;   // 1-24 in IST
}

export const PULSE_WINDOWS: ChatWindow[] = [
  { name: "North America Night Wave", startHour: 7, endHour: 10 },   // 7:00 AM - 10:00 AM IST
  { name: "India & Europe Night Wave", startHour: 21, endHour: 24 }, // 9:00 PM - 12:00 AM IST
];

export interface WindowStatus {
  isOpen: boolean;
  activeWindowName: string | null;
  nextWindowName: string;
  formattedCountdown: string;
  istTimeLabel: string;
  localTimeLabel: string;
  isDifferentTimezone: boolean;
}

export function getMultiWindowStatus(now: Date = new Date()): WindowStatus {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const istShifted = new Date(now.getTime() + IST_OFFSET_MS);

  const currentIstHour = istShifted.getUTCHours();
  const istYear = istShifted.getUTCFullYear();
  const istMonth = istShifted.getUTCMonth();
  const istDay = istShifted.getUTCDate();

  const istHourToRealDate = (year: number, month: number, day: number, hour: number) => {
    const utcMs = Date.UTC(year, month, day, hour, 0, 0, 0) - IST_OFFSET_MS;
    return new Date(utcMs);
  };

  const active = PULSE_WINDOWS.find(
    (w) => currentIstHour >= w.startHour && currentIstHour < w.endHour
  );

  const sorted = [...PULSE_WINDOWS].sort((a, b) => a.startHour - b.startHour);
  let targetDate: Date;
  let nextName: string;

  if (active) {
    targetDate = istHourToRealDate(istYear, istMonth, istDay, active.endHour);
    nextName = active.name;
  } else {
    const upcomingToday = sorted.find((w) => w.startHour > currentIstHour);
    if (upcomingToday) {
      targetDate = istHourToRealDate(istYear, istMonth, istDay, upcomingToday.startHour);
      nextName = upcomingToday.name;
    } else {
      targetDate = istHourToRealDate(istYear, istMonth, istDay + 1, sorted[0].startHour);
      nextName = sorted[0].name;
    }
  }

  const diff = Math.max(0, targetDate.getTime() - now.getTime());
  const h = Math.floor(diff / (1000 * 60 * 60));
  const m = Math.floor((diff / (1000 * 60)) % 60);
  const s = Math.floor((diff / 1000) % 60);
  const pad = (n: number) => String(n).padStart(2, "0");

  const istTimeLabel =
    targetDate.toLocaleTimeString("en-US", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
    }) + " IST";

  const localTimeLabel = targetDate.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });

  const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const isDifferentTimezone = userTz !== "Asia/Kolkata" && userTz !== "Asia/Calcutta";

  return {
    isOpen: Boolean(active),
    activeWindowName: active ? active.name : null,
    nextWindowName: nextName,
    formattedCountdown: `${pad(h)}:${pad(m)}:${pad(s)}`,
    istTimeLabel,
    localTimeLabel,
    isDifferentTimezone,
  };
}
