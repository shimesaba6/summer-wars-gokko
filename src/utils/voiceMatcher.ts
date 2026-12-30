export const TARGET_PHRASE = 'よろしくおねがいします';

/**
 * Converts Katakana to Hiragana, normalizes common Kanji variants of
 * 「よろしくお願いします」, and removes whitespace, punctuation, and
 * prolongation marks (ー, 〜, -, etc.).
 */
export function normalizeSpeechText(raw: string): string {
  // 1. Katakana -> Hiragana
  let s = raw.replace(/[\u30A1-\u30F6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );

  // 2. Normalize full-width / half-width and Kanji phrases
  s = s
    .replace(/宜しく/g, 'よろしく')
    .replace(/夜露死苦/g, 'よろしく')
    .replace(/宜/g, 'よろ')
    .replace(/お願い致?します/g, 'おねがいします')
    .replace(/お願いしま/g, 'おねがいしま')
    .replace(/お願います/g, 'おねがいします')
    .replace(/願います/g, 'ねがいします')
    .replace(/お願い/g, 'おねがい')
    .replace(/願い/g, 'ねがい')
    .replace(/願/g, 'ねが')
    .replace(/御/g, 'お')
    .replace(/致しま/g, 'しま');

  // 3. Remove whitespace, punctuation, symbols, and prolongation marks
  s = s.replace(
    /[\s\u3000ー〜～\-－―ｰ~、。！？!?,.\u2026・｢｣「」『』()（）\[\]【】'"`]+/g,
    ''
  );

  return s.toLowerCase();
}

/**
 * Returns true if the normalized speech contains the exact 11-char target
 * 「よろしくおねがいします」.
 */
export function containsTargetPhrase(raw: string): boolean {
  const normalized = normalizeSpeechText(raw);
  return normalized.includes(TARGET_PHRASE);
}

/**
 * Returns true if the user appears to be mid-phrase (e.g. 「よろしくおねがい」)
 * so we can briefly wait ~0.8s for speech recognition to finish flushing.
 */
export function containsPartialPhrase(raw: string): boolean {
  const normalized = normalizeSpeechText(raw);
  if (!normalized) return false;
  return (
    normalized.includes('よろしく') ||
    normalized.includes('おねがい') ||
    normalized.includes('よろ')
  );
}

// =========================================================
// Web Speech API Type Helpers
// =========================================================

export interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: {
      readonly isFinal: boolean;
      readonly length: number;
      [altIndex: number]: {
        readonly transcript: string;
        readonly confidence: number;
      };
    };
  };
}

export interface SpeechRecognitionErrorEventLike {
  readonly error: string;
  readonly message?: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onsoundstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  onsoundend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}
