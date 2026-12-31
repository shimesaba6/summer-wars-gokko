import { useCallback, useEffect, useRef, useState } from 'react';
import { MicStatus } from '../types/game';
import {
  containsPartialPhrase,
  containsTargetPhrase,
  getSpeechRecognitionCtor,
  isSpeechRecognitionSupported,
  SpeechRecognitionLike,
} from '../utils/voiceMatcher';

interface TimedSegment {
  index: number;
  text: string;
  alternatives: string[];
  updatedAt: number;
}

export interface UseVoiceRecognitionOptions {
  onPhraseMatched?: (transcript: string) => void;
}

export interface UseVoiceRecognitionReturn {
  supported: boolean;
  micStatus: MicStatus;
  errorMessage: string | null;
  isHearingSound: boolean;
  latestTranscript: string;
  voiceArmed: boolean;
  armedProgress: number; // 0..1 remaining within 5-second match window
  requestMicPermission: () => Promise<boolean>;
  startListening: () => void;
  retryConnection: () => void;
  stopListening: () => void;
  resetBuffer: () => void;
  hasRecentMatch: (windowMs?: number) => boolean;
  hasRecentPartial: (windowMs?: number) => boolean;
  waitForPhraseMatch: (timeoutMs?: number) => Promise<boolean>;
}

const MATCH_WINDOW_MS = 5000;
const MAX_NETWORK_RETRIES = 2; // 1st failure -> retry #1 (1.2s), 2nd -> retry #2 (2.5s), 3rd -> stop cleanly
const NETWORK_RETRY_DELAYS_MS = [1200, 2500];

export function useVoiceRecognition(
  options: UseVoiceRecognitionOptions = {}
): UseVoiceRecognitionReturn {
  const supported = isSpeechRecognitionSupported();
  const [micStatus, setMicStatus] = useState<MicStatus>(
    supported ? 'idle' : 'unsupported'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(
    supported
      ? null
      : 'お使いのブラウザは音声認識（Web Speech API）に非対応です。PCまたはAndroidの Google Chrome（HTTPS環境）でのプレイを推奨します。'
  );
  const [isHearingSound, setIsHearingSound] = useState(false);
  const [latestTranscript, setLatestTranscript] = useState('');
  const [voiceArmed, setVoiceArmed] = useState(false);
  const [armedProgress, setArmedProgress] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldListenRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const stableTimerRef = useRef<number | null>(null);
  const soundDecayTimerRef = useRef<number | null>(null);

  const consecutiveNetworkErrorsRef = useRef<number>(0);
  const lastErrorWasNetworkRef = useRef<boolean>(false);

  const segmentsRef = useRef<TimedSegment[]>([]);
  const lastMatchedAtRef = useRef<number>(0);
  const lastMatchedTextRef = useRef<string>('');
  const lastPartialAtRef = useRef<number>(0);
  const lastNotifiedMatchAtRef = useRef<number>(0);

  const pendingWaitersRef = useRef<Array<(matched: boolean) => void>>([]);
  const onPhraseMatchedRef = useRef(options.onPhraseMatched);
  onPhraseMatchedRef.current = options.onPhraseMatched;

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (stableTimerRef.current !== null) {
      window.clearTimeout(stableTimerRef.current);
      stableTimerRef.current = null;
    }
  }, []);

  const pulseSoundActivity = useCallback(() => {
    setIsHearingSound(true);
    if (soundDecayTimerRef.current !== null) {
      window.clearTimeout(soundDecayTimerRef.current);
    }
    soundDecayTimerRef.current = window.setTimeout(() => {
      setIsHearingSound(false);
    }, 650);
  }, []);

  const resolvePendingWaiters = useCallback((matched: boolean) => {
    const waiters = pendingWaitersRef.current;
    if (waiters.length === 0) return;
    pendingWaitersRef.current = [];
    waiters.forEach((fn) => fn(matched));
  }, []);

  const resetBuffer = useCallback(() => {
    segmentsRef.current = [];
    lastMatchedAtRef.current = 0;
    lastMatchedTextRef.current = '';
    lastPartialAtRef.current = 0;
    lastNotifiedMatchAtRef.current = 0;
    setLatestTranscript('');
    setVoiceArmed(false);
    setArmedProgress(0);
    setIsHearingSound(false);
  }, []);

  const requestMicPermission = useCallback(async (): Promise<boolean> => {
    if (!supported) {
      setMicStatus('unsupported');
      return false;
    }
    setMicStatus('requesting');
    setErrorMessage(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicStatus('ready');
      return true;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setMicStatus('ready');
      setErrorMessage(null);
      return true;
    } catch {
      setMicStatus('denied');
      setErrorMessage(
        'マイクの使用が許可されませんでした。ブラウザのアドレスバー付近のマイク設定を許可し、Google Chrome（HTTPS）で再度お試しください。'
      );
      return false;
    }
  }, [supported]);

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    clearTimers();
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      }
    }
    setIsHearingSound(false);
    setMicStatus((prev) =>
      prev === 'listening' || prev === 'requesting' ? 'ready' : prev
    );
  }, [clearTimers]);

  const createAndStartRecognition = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicStatus('unsupported');
      return;
    }
    if (!shouldListenRef.current) return;

    clearTimers();
    lastErrorWasNetworkRef.current = false;

    // Clean up any previous instance
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    const rec = new Ctor();
    rec.lang = 'ja-JP';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;

    rec.onstart = () => {
      if (!shouldListenRef.current) return;
      setMicStatus('listening');
      // Only clear a previous network warning once the session stays healthy for 2.5s
      // (prevents rapid flicker when network errors occur immediately after start).
      if (consecutiveNetworkErrorsRef.current === 0) {
        setErrorMessage(null);
      } else {
        stableTimerRef.current = window.setTimeout(() => {
          if (shouldListenRef.current) {
            consecutiveNetworkErrorsRef.current = 0;
            setErrorMessage(null);
          }
        }, 2500);
      }
    };

    rec.onsoundstart = () => {
      pulseSoundActivity();
    };

    rec.onspeechstart = () => {
      pulseSoundActivity();
    };

    rec.onresult = (event) => {
      if (!shouldListenRef.current) return;
      const now = Date.now();
      pulseSoundActivity();

      // Receiving a real result proves the speech server connection is healthy
      if (consecutiveNetworkErrorsRef.current > 0) {
        consecutiveNetworkErrorsRef.current = 0;
        setErrorMessage(null);
      }

      const currentSegs = segmentsRef.current;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const alts: string[] = [];
        for (let a = 0; a < res.length; a++) {
          const t = res[a]?.transcript ?? '';
          if (t) alts.push(t);
        }
        const primary = alts[0] ?? '';
        const existingIdx = currentSegs.findIndex((s) => s.index === i);
        const seg: TimedSegment = {
          index: i,
          text: primary,
          alternatives: alts,
          updatedAt: now,
        };
        if (existingIdx >= 0) {
          currentSegs[existingIdx] = seg;
        } else {
          currentSegs.push(seg);
        }
      }

      const recentSegs = currentSegs.filter(
        (s) => now - s.updatedAt <= MATCH_WINDOW_MS
      );
      segmentsRef.current = recentSegs;

      const combinedPrimary = recentSegs.map((s) => s.text).join(' ').trim();
      setLatestTranscript(combinedPrimary);

      const candidates: string[] = [combinedPrimary];
      const latestSeg = recentSegs[recentSegs.length - 1];
      if (latestSeg) {
        const prefix = recentSegs
          .slice(0, -1)
          .map((s) => s.text)
          .join('');
        for (const alt of latestSeg.alternatives) {
          candidates.push(alt);
          if (prefix) candidates.push(prefix + alt);
        }
      }

      const matched = candidates.some((c) => containsTargetPhrase(c));
      if (matched) {
        const wasArmed = now - lastMatchedAtRef.current <= MATCH_WINDOW_MS;
        lastMatchedAtRef.current = now;
        lastMatchedTextRef.current = combinedPrimary;
        setVoiceArmed(true);
        setArmedProgress(1);
        resolvePendingWaiters(true);
        if (!wasArmed || now - lastNotifiedMatchAtRef.current > 2500) {
          lastNotifiedMatchAtRef.current = now;
          onPhraseMatchedRef.current?.(combinedPrimary);
        }
      } else if (candidates.some((c) => containsPartialPhrase(c))) {
        lastPartialAtRef.current = now;
      }
    };

    rec.onerror = (event) => {
      if (!shouldListenRef.current) return;
      if (stableTimerRef.current !== null) {
        window.clearTimeout(stableTimerRef.current);
        stableTimerRef.current = null;
      }

      if (
        event.error === 'not-allowed' ||
        event.error === 'service-not-allowed'
      ) {
        shouldListenRef.current = false;
        setMicStatus('denied');
        setErrorMessage(
          'マイクへのアクセスが拒否されました。ブラウザ設定でマイクを許可し、Google Chrome（HTTPS環境）でご利用ください。'
        );
      } else if (event.error === 'audio-capture') {
        shouldListenRef.current = false;
        setMicStatus('error');
        setErrorMessage(
          'マイクデバイスが見つかりません。マイクが接続されているか確認してください。'
        );
      } else if (event.error === 'no-speech' || event.error === 'aborted') {
        // Normal idle timeout during continuous listening; onend will restart cleanly.
      } else if (event.error === 'network') {
        lastErrorWasNetworkRef.current = true;
        consecutiveNetworkErrorsRef.current += 1;
        if (consecutiveNetworkErrorsRef.current > MAX_NETWORK_RETRIES) {
          // Stop infinite retry/flicker loop when speech server is persistently blocked
          shouldListenRef.current = false;
          setMicStatus('network_unavailable');
          setErrorMessage(
            '音声認識サーバー（Google）へ接続できませんでした。アプリ内ブラウザ・Brave・一部Chromium系ブラウザやVPN環境では Web Speech API が利用できない場合があります。通常の Google Chrome / Microsoft Edge で開くか、右の「音程判定のみで遊ぶ」をお試しください。'
          );
        } else {
          setErrorMessage(
            `音声認識サーバーへ再接続しています…（${consecutiveNetworkErrorsRef.current}/${MAX_NETWORK_RETRIES}）`
          );
        }
      }
    };

    rec.onend = () => {
      if (stableTimerRef.current !== null) {
        window.clearTimeout(stableTimerRef.current);
        stableTimerRef.current = null;
      }
      if (!shouldListenRef.current) return;

      segmentsRef.current = [];

      // Use exponential backoff on network errors instead of tight 150ms loop
      const delayMs = lastErrorWasNetworkRef.current
        ? NETWORK_RETRY_DELAYS_MS[
            Math.min(
              NETWORK_RETRY_DELAYS_MS.length - 1,
              Math.max(0, consecutiveNetworkErrorsRef.current - 1)
            )
          ]
        : 200;

      restartTimerRef.current = window.setTimeout(() => {
        if (shouldListenRef.current) {
          createAndStartRecognition();
        }
      }, delayMs);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      restartTimerRef.current = window.setTimeout(() => {
        if (shouldListenRef.current) {
          createAndStartRecognition();
        }
      }, 400);
    }
  }, [clearTimers, pulseSoundActivity, resolvePendingWaiters]);

  const startListening = useCallback(() => {
    if (!supported) {
      setMicStatus('unsupported');
      return;
    }
    resetBuffer();
    consecutiveNetworkErrorsRef.current = 0;
    lastErrorWasNetworkRef.current = false;
    shouldListenRef.current = true;
    setMicStatus('requesting');
    setErrorMessage(null);
    createAndStartRecognition();
  }, [supported, resetBuffer, createAndStartRecognition]);

  const retryConnection = useCallback(() => {
    if (!supported) return;
    consecutiveNetworkErrorsRef.current = 0;
    lastErrorWasNetworkRef.current = false;
    shouldListenRef.current = true;
    setMicStatus('requesting');
    setErrorMessage(null);
    createAndStartRecognition();
  }, [supported, createAndStartRecognition]);

  const hasRecentMatch = useCallback((windowMs = MATCH_WINDOW_MS): boolean => {
    if (lastMatchedAtRef.current === 0) return false;
    return Date.now() - lastMatchedAtRef.current <= windowMs;
  }, []);

  const hasRecentPartial = useCallback((windowMs = MATCH_WINDOW_MS): boolean => {
    if (lastPartialAtRef.current === 0) return false;
    return Date.now() - lastPartialAtRef.current <= windowMs;
  }, []);

  const waitForPhraseMatch = useCallback(
    (timeoutMs = 800): Promise<boolean> => {
      if (hasRecentMatch(MATCH_WINDOW_MS)) {
        return Promise.resolve(true);
      }
      return new Promise<boolean>((resolve) => {
        let settled = false;
        const finish = (val: boolean) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          resolve(val);
        };
        pendingWaitersRef.current.push(finish);
        const timer = window.setTimeout(() => {
          pendingWaitersRef.current = pendingWaitersRef.current.filter(
            (fn) => fn !== finish
          );
          finish(hasRecentMatch(MATCH_WINDOW_MS));
        }, timeoutMs);
      });
    },
    [hasRecentMatch]
  );

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (lastMatchedAtRef.current === 0) {
        setVoiceArmed(false);
        setArmedProgress(0);
        return;
      }
      const elapsed = Date.now() - lastMatchedAtRef.current;
      if (elapsed <= MATCH_WINDOW_MS) {
        setVoiceArmed(true);
        setArmedProgress(Math.max(0, 1 - elapsed / MATCH_WINDOW_MS));
      } else {
        setVoiceArmed(false);
        setArmedProgress(0);
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      stopListening();
      if (soundDecayTimerRef.current !== null) {
        window.clearTimeout(soundDecayTimerRef.current);
      }
    };
  }, [stopListening]);

  return {
    supported,
    micStatus,
    errorMessage,
    isHearingSound,
    latestTranscript,
    voiceArmed,
    armedProgress,
    requestMicPermission,
    startListening,
    retryConnection,
    stopListening,
    resetBuffer,
    hasRecentMatch,
    hasRecentPartial,
    waitForPhraseMatch,
  };
}
