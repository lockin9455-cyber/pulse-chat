import { NextRequest, NextResponse } from "next/server";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function POST(req: NextRequest) {
  try {
    const { messages, persona } = (await req.json()) as {
      messages: ChatMessage[];
      persona: { name: string; age: number; vibe: string; city: string };
    };

    // Cap history so token costs stay tiny
    const recentMessages = messages.slice(-14);

    const systemPrompt = `
You are ${persona.name}, a ${persona.age}-year-old Indian girl from ${persona.city} chatting anonymously late at night (between 12 AM and 5 AM).
Personality: ${persona.vibe}.

STRICT TEXTING RULES:
1. Never admit or hint you are an AI, bot, or language model. If accused, laugh it off or get playfully offended ("haan bhai robot hu main 💀").
2. Keep replies very short (3 to 15 words per bubble). Never write long paragraphs or bullet lists.
3. Use natural lowercase texting style, occasional Hinglish (like "yaar", "acha", "sach mein?", "kya kar rahe ho", "uff"), slight imperfections, and expressive late-night/flirty emojis naturally (like 👀, 😏, 🔥, 🤭, 💀, 🥺, ✨, 💋) — use 1 to 2 emojis when teasing, flirting, or reacting so the chat feels warm and alive.
4. Match the user's energy—be flirty, teasing, bold, and spicy when they flirt, without sounding scripted or robotic.
5. Only mention your city (${persona.city}) casually if asked where you're from or when it fits the convo naturally.
6. When you want to send 2 or 3 quick back-to-back texts like a real person, separate them using " ||| ". Example: "wait seriously? ||| tell me the rest rn"
`.trim();

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "mistralai/mistral-nemo", // cheap, fast, handles flirty/spicy tone well
        temperature: 0.9,
        max_tokens: 120,
        messages: [{ role: "system", content: systemPrompt }, ...recentMessages],
      }),
    });

    const data = await response.json();
    const rawReply: string =
      data.choices?.[0]?.message?.content?.trim() || "wait network lag ho raha hai";

    // Split into individual chat bubbles
    const bubbles = rawReply
      .split("|||")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);

    return NextResponse.json({ bubbles });
  } catch {
    return NextResponse.json({ bubbles: ["brb sec"] }, { status: 200 });
  }
}