/**
 * Sanitizes text for TTS:
 * - Removes markdown (**, *, _, #, backticks, list markers)
 * - Converts [text](url) to just text
 * - Removes URLs
 * - Removes emojis
 * - Removes text in parentheses (intended for German helper lines)
 * - Strips common stray symbols
 * - Collapses multiple whitespace to single space
 */
export function sanitizeText(text: string): string {
  let cleaned = text;

  // 1. Remove [text](url) -> text
  cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  // 2. Remove markdown (bold, italic, headers, backticks)
  cleaned = cleaned.replace(/(\*\*|\*|__|_|`|#+)/g, '');

  // 3. Remove list markers and blockquotes
  cleaned = cleaned.replace(/^(\s*[*-]|\s*>)\s*/gm, '');

  // 4. Remove URLs
  cleaned = cleaned.replace(/https?:\/\/\S+/g, '');

  // 5. Remove text in parentheses (e.g. German helpers)
  cleaned = cleaned.replace(/\([^)]*\)/g, '');

  // 6. Remove emojis and non-standard symbols
  // Keep standard punctuation for natural pacing
  cleaned = cleaned.replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '');

  // 7. Collapse multiple whitespace to single space
  cleaned = cleaned.replace(/\s+/g, ' ');

  return cleaned.trim();
}

/**
 * Splits text into sentence chunks (max length)
 */
export function splitTextIntoChunks(text: string, maxLength: number = 200): string[] {
  const chunks: string[] = [];
  // Split by sentence terminators
  const sentences = text.split(/([.!?]+\s+)/);
  let currentChunk = '';

  for (const part of sentences) {
    if ((currentChunk + part).length <= maxLength) {
      currentChunk += part;
    } else {
      if (currentChunk) chunks.push(currentChunk.trim());
      currentChunk = part;
    }
  }
  if (currentChunk) chunks.push(currentChunk.trim());

  // Fallback: if we got 1 chunk that's too long and has no punctuation, split by words
  if (chunks.length === 1 && chunks[0].length > maxLength && !/[.!?]/.test(chunks[0])) {
    return splitByWords(chunks[0], maxLength);
  }

  return chunks.filter(c => c.length > 0);
}

/**
 * Fallback: split long text without punctuation by words
 */
function splitByWords(text: string, maxLength: number): string[] {
  const chunks: string[] = [];
  const words = text.split(/\s+/);
  let currentChunk = '';

  for (const word of words) {
    if ((currentChunk + (currentChunk ? ' ' : '') + word).length <= maxLength) {
      currentChunk += (currentChunk ? ' ' : '') + word;
    } else {
      if (currentChunk) chunks.push(currentChunk.trim());
      currentChunk = word;
    }
  }
  if (currentChunk) chunks.push(currentChunk.trim());
  return chunks.filter(c => c.length > 0);
}
