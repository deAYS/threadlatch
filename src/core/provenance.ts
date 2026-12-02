import { type Message, type MemoryItem } from './schema.js';
export function clearUserStatement(
  message: Pick<Message, 'role' | 'text'>,
  allowQuestion = false,
): boolean {
  const text = message.text.trim();
  return (
    message.role === 'user' &&
    !/\b(example|sample|for instance|hypothetical|assume|suppose)\b|\be\s*\.\s*g\s*\.|örne[kğ]|varsay|farz|diyelim/i.test(
      text,
    ) &&
    (allowQuestion ||
      !/[?？]|^(what|why|how|when|where|would|could|should|can we|hangi|neden|nasıl|acaba)\b/i.test(
        text,
      )) &&
    !/^(ok(?:ay)?|yes|sure|thanks?|sounds good|tamam|evet|olur|peki|teşekkürler)[.!\s]*$/i.test(
      text,
    )
  );
}
// A quote shorter than this cannot carry user authority: a single letter or
// fragment is a substring of almost any message.
export const MIN_AUTHORITY_QUOTE = 8;
export function quoteGrantsAuthority(quote: string): boolean {
  return [...quote.trim()].length >= MIN_AUTHORITY_QUOTE;
}
function contentWords(text: string): Set<string> {
  const folded = text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/ı/g, 'i');
  return new Set(folded.match(/[\p{L}\p{N}]{4,}|\p{N}{2,}/gu) ?? []);
}
// Substring matching cannot prove an interpretation. This only refuses the
// clearly unsupported case: an item that shares no content word with its quotes.
export function textSupportedByQuotes(text: string, quotes: string[]): boolean {
  const quoted = contentWords(quotes.join(' '));
  return [...contentWords(text)].some((word) => quoted.has(word));
}
export function activeProvenanceAllowed(
  item: Pick<MemoryItem, 'origin' | 'kind' | 'evidence'>,
  messages: Message[],
): boolean {
  if (item.origin === 'manual') return true;
  return (
    item.origin === 'user_statement' &&
    item.kind !== 'assumption' &&
    item.evidence.length > 0 &&
    item.evidence.every((e) => {
      const m = messages.find((m) => m.id === e.messageId);
      return m && clearUserStatement(m, item.kind === 'open_question');
    })
  );
}
