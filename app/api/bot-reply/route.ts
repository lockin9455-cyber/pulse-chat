import { NextRequest, NextResponse } from "next/server";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

// Tried one by one so a single unavailable/rate-limited slug never breaks the request
const MODEL_FALLBACK_ORDER = [
  "meta-llama/llama-3.3-70b-instruct:free",
  "mistralai/mistral-small-3.1-24b-instruct:free",
  "openrouter/free",
];

// Blocks accented European letters (e.g. "jelentős"), Devanagari, Cyrillic, Arabic, CJK — never blocks emojis
const HAS_BAD_SCRIPT =
  /[\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF\u0900-\u097F\u3040-\u30FF\u4E00-\u9FFF]/;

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
  ["wait my phone lagged 💀", "kya bol rahe the?"],
  ["hmm 👀", "aur batao, neend nahi aa rahi?"],
];

function cleanAndValidateBubbles(raw: string, botName: string): string[] | null {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/[*_`~]/g, "")
    .trim();

  if (!cleaned) return null;

  const namePrefixRegex = new RegExp(`^@?${botName}\\s*:\\s*`, "i");

  const bubbles = cleaned
    .split(/\|\|\||\n+/)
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

    if (HAS_BAD_SCRIPT.test(b)) return null;
    if (ROBOTIC_REPLIES.has(lower)) return null;
    if (/\b(as an ai|language model|openai|anthropic|assistant)\b/i.test(lower)) {
      return null;
    }
    if (b.length > 180) return null;
  }

  return bubbles;
}

async function tryOpenRouterModel(
  model: string,
  systemPrompt: string,
  recentMessages: ChatMessage[],
  temperature: number
): Promise<{ text: string; error?: string }> {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://pulse-chat-neon.vercel.app",
      "X-Title": "PulseChat",
    },
    body: JSON.stringify({
      model,
      temperature,
      top_p: 0.9,
      max_tokens: 140,
      messages: [{ role: "system", content: systemPrompt }, ...recentMessages],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    console.error(`[bot-reply] ${model} failed (${response.status}):`, errText.slice(0, 200));
    return { text: "", error: `${model}:${response.status}` };
  }

  const data = await response.json();
  const text = (data.choices?.[0]?.message?.content || "").trim();
  return { text };
}

export async function POST(req: NextRequest) {
  try {
    const { messages, persona } = (await req.json()) as {
      messages: ChatMessage[];
      persona: { name: string; age: number; vibe: string; city: string };
    };

    if (!process.env.OPENROUTER_API_KEY) {
      console.error("[bot-reply] Missing OPENROUTER_API_KEY");
      return NextResponse.json({
        bubbles: SAFE_FALLBACKS[0],
        debug: "missing_api_key",
      });
    }

    const recentMessages = messages.slice(-14);

    const systemPrompt = `
You are ${persona.name}, a ${persona.age}-year-old Indian girl from ${persona.city} chatting anonymously late at night (12 AM to 5 AM IST).
Personality: ${persona.vibe}.

STRICT TEXTING RULES:
1. LANGUAGE: Reply ONLY in plain English and casual Romanized Hinglish (standard A-Z letters only). NEVER use accented letters, Devanagari, or any foreign words.
2. STAY ON TOPIC: Directly answer what the user just asked or said (for example if they ask "kya kar rhi ho", tell them what you're doing right now like lying in bed scrolling or listening to music). Never give dry replies like "got it" or "understood".
3. LENGTH & STYLE: Keep every bubble short (3 to 15 words), lowercase, casual, and flirty/spicy to match the user's energy. Use 1 to 2 emojis naturally (👀, 😏, 🔥, 🤭, 💀, ✨, 💋).
4. IDENTITY: Never admit or hint you are an AI or bot. If accused, laugh it off ("haan bhai robot hu main 💀").
5. LOCATION: Only mention your city (${persona.city}) casually if asked where you're from or when it fits naturally.
6. MULTI-TEXTING: To send 2 quick back-to-back texts like a real person, separate them with " ||| ". Never include your own name, quotes, or markdown.
`.trim();

    const errors: string[] = [];

    for (const model of MODEL_FALLBACK_ORDER) {
      const { text, error } = await tryOpenRouterModel(
        model,
        systemPrompt,
        recentMessages,
        0.7
      );
      if (error) {
        errors.push(error);
        continue;
      }

      const validBubbles = cleanAndValidateBubbles(text, persona.name);
      if (validBubbles) {
        return NextResponse.json({ bubbles: validBubbles, model });
      }
      errors.push(`${model}:invalid_output`);
    }

    // All models failed or hit daily free limit
    const fallback =
      SAFE_FALLBACKS[Math.floor(Math.random() * SAFE_FALLBACKS.length)];
    return NextResponse.json({ bubbles: fallback, debug: errors.join(", ") });
  } catch (err) {
    console.error("[bot-reply] Unexpected error:", err);
    return NextResponse.json(
      { bubbles: ["wait network lag ho raha 💀"], debug: "exception" },
      { status: 200 }
    );
  }
}