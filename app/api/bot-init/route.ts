import { NextRequest, NextResponse } from "next/server";

const NEARBY_CITIES: Record<string, string[]> = {
  Nagpur: ["Nagpur", "Wardha", "Amravati", "Bhopal"],
  Jabalpur: ["Jabalpur", "Bhopal", "Indore", "Nagpur"],
  Mumbai: ["Mumbai", "Thane", "Navi Mumbai", "Pune"],
  Delhi: ["Delhi", "Noida", "Gurgaon", "Faridabad"],
  Bengaluru: ["Bengaluru", "Mysuru", "Hosur"],
  Hyderabad: ["Hyderabad", "Secunderabad", "Warangal"],
  Pune: ["Pune", "Pimpri-Chinchwad", "Mumbai"],
  Indore: ["Indore", "Ujjain", "Bhopal"],
};

const PERSONAS = [
  { name: "Riya", age: 21, vibe: "teasing, playful, bold late-night energy" },
  { name: "Meera", age: 22, vibe: "flirty, slightly sarcastic, bored in hostel" },
  { name: "Ananya", age: 20, vibe: "chaotic, curious, spicy, can't sleep" },
  { name: "Tanya", age: 23, vibe: "confident, smooth, loves late-night secrets" },
];

export async function GET(req: NextRequest) {
  const rawCity = req.headers.get("x-vercel-ip-city") || "Pune";
  const detectedCity = decodeURIComponent(rawCity);

  const cityPool = NEARBY_CITIES[detectedCity] || [detectedCity, "Pune", "Mumbai"];
  const botCity = cityPool[Math.floor(Math.random() * cityPool.length)];
  const persona = PERSONAS[Math.floor(Math.random() * PERSONAS.length)];

  return NextResponse.json({
    botId: `bot_${crypto.randomUUID().slice(0, 8)}`,
    name: persona.name,
    age: persona.age,
    vibe: persona.vibe,
    city: botCity,
    userCity: detectedCity,
  });
}