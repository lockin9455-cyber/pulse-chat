import { NextRequest, NextResponse } from "next/server";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const GROQ_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
];

const OPENROUTER_MODELS = [
  "meta-llama/llama-3.3-70b-instruct:free",
  "mistralai/mistral-small-3.1-24b-instruct:free",
  "openrouter/free",
];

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
  ["wait network glitch ho gaya 💀", "phir se bolna?"],
  ["hmm 👀", "aur batao kya chal raha"],
];

// Merges consecutive bubbles from the same sender and guarantees user -> assistant alternation
function normalizeMessages(rawMessages: ChatMessage[]): ChatMessage[] {
  const merged: ChatMessage[] = [];

  for (const msg of rawMessages) {
    const text = msg.content?.trim();
    if (!text) continue;

    const last = merged[merged.length - 1];
    if (last && last.role === msg.role) {
      last.content += "\n" + text;
    } else {
      merged.push({ role: msg.role, content: text });
    }
  }

  // Open-weight chat templates break if the first message after system is "assistant"
  if (merged.length > 0 && merged[0].role === "assistant") {
    merged.unshift({ role: "user", content: "(matched and joined chat)" });
  }

  return merged.slice(-12);
}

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
    .slice(0, 2);

  if (bubbles.length === 0) return null;

  for (const b of bubbles) {
    const lower = b.toLowerCase().replace(/[.!?]/g, "").trim();

    if (HAS_BAD_SCRIPT.test(b)) return null;
    if (ROBOTIC_REPLIES.has(lower)) return null;
    if (/\b(as an ai|language model|openai|anthropic|assistant)\b/i.test(lower)) {
      return null;
    }
    if (b.length > 160) return null;
  }

  return bubbles;
}

async function callProvider(
  url: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  messages: ChatMessage[],
  extraHeaders: Record<string, string> = {}
): Promise<{ text: string; error?: string }> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      top_p: 0.9,
      max_tokens: 120,
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    console.error(`[bot-reply] ${model} failed (${response.status}):`, errText.slice(0, 200));
    return { text: "", error: `${model}:${response.status}` };
  }

  const data = await response.json();
  return { text: (data.choices?.[0]?.message?.content || "").trim() };
}

export async function POST(req: NextRequest) {
  try {
    const { messages, persona } = (await req.json()) as {
      messages: ChatMessage[];
      persona: { name: string; age: number; vibe: string; city: string };
    };

    const normalized = normalizeMessages(messages);

    const systemPrompt = `
You are ${persona.name}, a ${persona.age}-year-old Indian girl from ${persona.city} chatting anonymously late at night (12 AM to 5 AM IST).
Personality: ${persona.vibe}.

STRICT RULES:
1. READ & ANSWER DIRECTLY: Always read your previous message and the user's latest message carefully. Answer the EXACT question they asked (for example, if you mentioned reels and they ask "konsi reel", describe the type of reels like cat videos, late-night edits, or cooking reels). Never change the topic randomly.
2. LANGUAGE & GRAMMAR: Reply ONLY in natural English and casual Romanized Hinglish (A-Z letters only, no Devanagari or accented letters). Remember YOU are female ("kar rahi hu") and talk to the user naturally ("tum kya kar rahe ho" / "tu kya kar raha").
3. STYLE: Short lowercase texts (3 to 15 words per bubble), playful, flirty/spicy to match their vibe, with 1–2 emojis (👀, 😏, 🔥, 🤭, 💀, 😭, ✨, 💋). Never send robotic words like "got it" or "understood".
4. IDENTITY: Never admit you are a bot or AI. If accused, laugh it off ("haan bhai robot hu main 💀").
5. LOCATION: Only mention your city (${persona.city}) if they ask where you're from or when it fits naturally.
6. MULTI-TEXTING: Optionally split into 2 quick bubbles using " ||| ". No quotes, no markdown, no name prefix.
`.trim();

    const errors: string[] = [];

    // 1. Primary: Groq (fast, consistent Hinglish, 1,000+ free reqs/day)
    if (process.env.GROQ_API_KEY) {
      for (const model of GROQ_MODELS) {
        const { text, error } = await callProvider(
          "https://api.groq.com/openai/v1/chat/completions",
          process.env.GROQ_API_KEY,
          model,
          systemPrompt,
          normalized
        );
        if (error) {
          errors.push(`groq:${error}`);
          continue;
        }
        const valid = cleanAndValidateBubbles(text, persona.name);
        if (valid) return NextResponse.json({ bubbles: valid, provider: "groq", model });
        errors.push(`groq:${model}:invalid_output`);
      }
    }

    // 2. Fallback: OpenRouter
    if (process.env.OPENROUTER_API_KEY) {
      for (const model of OPENROUTER_MODELS) {
        const { text, error } = await callProvider(
          "https://openrouter.ai/api/v1/chat/completions",
          process.env.OPENROUTER_API_KEY,
          model,
          systemPrompt,
          normalized,
          {
            "HTTP-Referer": "https://pulse-chat-neon.vercel.app",
            "X-Title": "PulseChat",
          }
        );
        if (error) {
          errors.push(`or:${error}`);
          continue;
        }
        const valid = cleanAndValidateBubbles(text, persona.name);
        if (valid) return NextResponse.json({ bubbles: valid, provider: "openrouter", model });
        errors.push(`or:${model}:invalid_output`);
      }
    }

    const fallback = SAFE_FALLBACKS[Math.floor(Math.random() * SAFE_FALLBACKS.length)];
    return NextResponse.json({ bubbles: fallback, debug: errors.join(", ") });
  } catch (err) {
    console.error("[bot-reply] Unexpected error:", err);
    return NextResponse.json({ bubbles: ["wait network lag ho raha 💀"] }, { status: 200 });
  }
}