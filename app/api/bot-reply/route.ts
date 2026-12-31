import { NextRequest, NextResponse } from "next/server";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const FREE_CHAT_MODELS = [
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
  "nvidia/nemotron-3.5-lightning:free",
  "nvidia/nemotron-3.5-super-vl:free",
];

// Detects foreign scripts or accented non-English letters (e.g. "jelentős") while allowing ASCII + emojis
const HAS_FOREIGN_CHARS =
  /[^\x20-\x7E\s\u2018-\u201D\u2026\u2013\u2014\p{Extended_Pictographic}\uFE0F\u200D]/u;

const ROBOTIC_REPLIES = new Set([
  "got it",
  "understood",
  "noted",
  "okay",
  "ok",
  "sure",
  "certainly",
  "acknowledged",
]);

const SAFE_FALLBACKS = [
  ["wait what 😂", "say that again properly"],
  ["hmm 👀", "bold statement, prove it then 😏"],
  ["haha acha?", "tell me more then ✨"],
  ["wait my phone glitched 💀", "kya bol rahe the?"],
];

function cleanAndValidateBubbles(raw: string, botName: string): string[] | null {
  // Remove hidden reasoning blocks, markdown, quotes, and accidental "Name:" prefixes
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/[*_`~]/g, "")
    .trim();

  if (!cleaned) return null;

  const namePrefixRegex = new RegExp(`^@?${botName}\\s*:\\s*`, "i");

  const bubbles = cleaned
    .split("|||")
    .map((b) =>
      b
        .trim()
        .replace(namePrefixRegex, "")
        .replace(/^["']|["']$/g, "")
        .trim()
    )
    .filter(Boolean)
    .slice(0, 3);

  if (bubbles.length === 0) return null;

  for (const b of bubbles) {
    const lower = b.toLowerCase().replace(/[.!?]/g, "").trim();

    if (HAS_FOREIGN_CHARS.test(b)) return null;
    if (ROBOTIC_REPLIES.has(lower)) return null;
    if (/\b(as an ai|language model|openai|anthropic|assistant)\b/i.test(lower)) {
      return null;
    }
    if (b.length > 180) return null;
  }

  return bubbles;
}

async function fetchBotReply(
  systemPrompt: string,
  recentMessages: ChatMessage[],
  temperature: number
) {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      models: FREE_CHAT_MODELS,
      temperature,
      top_p: 0.9,
      frequency_penalty: 0.35,
      max_tokens: 140,
      messages: [{ role: "system", content: systemPrompt }, ...recentMessages],
    }),
  });

  if (!response.ok) return "";
  const data = await response.json();
  return (data.choices?.[0]?.message?.content || "").trim();
}

export async function POST(req: NextRequest) {
  try {
    const { messages, persona } = (await req.json()) as {
      messages: ChatMessage[];
      persona: { name: string; age: number; vibe: string; city: string };
    };

    const recentMessages = messages.slice(-14);

    const systemPrompt = `
You are ${persona.name}, a ${persona.age}-year-old Indian girl from ${persona.city} chatting anonymously late at night (12 AM to 5 AM IST).
Personality: ${persona.vibe}.

STRICT TEXTING RULES:
1. LANGUAGE: Reply ONLY in plain English and casual Romanized Hinglish (standard A-Z letters only). NEVER use accented letters, Devanagari, or any foreign language words.
2. STAY ON TOPIC: Directly respond to the user's latest message and remember the previous lines. Never give dry/robotic replies like "got it", "understood", or "noted". If the user sends "?" or seems confused, playfully clarify or tease them.
3. LENGTH & STYLE: Keep every bubble short (3 to 15 words), lowercase, casual, and flirty/spicy to match the user's energy. Use 1 to 2 expressive emojis naturally (👀, 😏, 🔥, 🤭, 💀, ✨, 💋).
4. IDENTITY: Never admit or hint you are an AI or bot. If accused, laugh it off ("haan bhai robot hu main 💀").
5. LOCATION: Only mention your city (${persona.city}) casually if asked where you're from or when it fits naturally.
6. MULTI-TEXTING: To send 2 quick back-to-back texts like a real person, separate them with " ||| ". Never include your own name, quotes, or markdown.
`.trim();

    // First attempt
    const firstRaw = await fetchBotReply(systemPrompt, recentMessages, 0.72);
    let validBubbles = cleanAndValidateBubbles(firstRaw, persona.name);

    // Automatic retry at lower temperature if the first output glitched
    if (!validBubbles) {
      const retryRaw = await fetchBotReply(systemPrompt, recentMessages, 0.5);
      validBubbles = cleanAndValidateBubbles(retryRaw, persona.name);
    }

    if (!validBubbles) {
      const fallback =
        SAFE_FALLBACKS[Math.floor(Math.random() * SAFE_FALLBACKS.length)];
      return NextResponse.json({ bubbles: fallback });
    }

    return NextResponse.json({ bubbles: validBubbles });
  } catch {
    return NextResponse.json({ bubbles: ["wait network lag ho raha 💀"] }, { status: 200 });
  }
}