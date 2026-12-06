const RESTRICTED_WORDS = [
  // Profanity & harassment
  'fuck', 'fucker', 'fucking', 'motherfucker', 'bitch', 'bitches', 'bastard',
  'asshole', 'dick', 'cock', 'pussy', 'cunt', 'slut', 'whore', 'porn', 'nude',
  'nudes', 'sex', 'sexy', 'horny', 'rape', 'rapist', 'kill yourself', 'kys',
  // Slurs & hate speech
  'nigger', 'nigga', 'faggot', 'retard', 'retarded', 'chink', 'kike',
  // Common Hindi/Hinglish abuse
  'madarchod', 'bhenchod', 'bhosdike', 'chutiya', 'gandu', 'harami', 'randi',
  'kamina', 'kameena', 'lawde', 'laude',
  // Spam / off-platform scam triggers
  'telegram.me', 't.me/', 'whatsapp.com', 'onlyfans', 'escort',
]

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[7]/g, 't')
    .replace(/[^a-z0-9\s./]/g, '')
    .replace(/(.)\1{2,}/g, '$1$1')
}

export function containsRestrictedWord(text: string): boolean {
  const normalized = normalizeText(text)
  const words = normalized.split(/\s+/)

  return RESTRICTED_WORDS.some((badWord) => {
    if (badWord.includes(' ') || badWord.includes('.') || badWord.includes('/')) {
      return normalized.includes(badWord)
    }
    return words.includes(badWord)
  })
}

export function censorRestrictedWords(text: string): string {
  let cleaned = text
  for (const badWord of RESTRICTED_WORDS) {
    const escaped = badWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi')
    cleaned = cleaned.replace(regex, (match) => '*'.repeat(match.length))
  }
  return cleaned
}
