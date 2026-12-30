import { useCallback, useEffect, useRef, useState } from 'react';
import { PitchAnalysisResult } from '../types/game';
import {
  detectPitchYin,
  evaluatePitchCurves,
  extractPlayerCurveFromFrames,
  hzToMidi,
  PITCH_CONFIG,
  PitchFrame,
} from '../utils/pitchAnalysis';

export interface UsePitchTrackerReturn {
  isTracking: boolean;
  trackerError: string | null;
  livePitchHz: number | null;
  liveRms: number;
  startTracking: () => Promise<boolean>;
  stopTracking: () => void;
  resetBuffer: () => void;
  analyzeRecentUtterance: () => PitchAnalysisResult;
}

const SAMPLE_INTERVAL_MS = 25; // 40 Hz pitch sampling
const FFT_SIZE = 2048;

export function usePitchTracker(): UsePitchTrackerReturn {
  const [isTracking, setIsTracking] = useState(false);
  const [trackerError, setTrackerError] = useState<string | null>(null);
  const [livePitchHz, setLivePitchHz] = useState<number | null>(null);
  const [liveRms, setLiveRms] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const intervalRef = useRef<number | null>(null);
  const bufferRef = useRef<PitchFrame[]>([]);
  const activeSessionRef = useRef<number>(0);

  const resetBuffer = useCallback(() => {
    bufferRef.current = [];
    setLivePitchHz(null);
    setLiveRms(0);
  }, []);

  const stopTracking = useCallback(() => {
    activeSessionRef.current += 1;

    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }

    analyserRef.current = null;
    setIsTracking(false);
    setLivePitchHz(null);
    setLiveRms(0);
  }, []);

  const startTracking = useCallback(async (): Promise<boolean> => {
    stopTracking();
    resetBuffer();
    setTrackerError(null);

    const sessionId = activeSessionRef.current;

    if (
      typeof window === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setTrackerError('このブラウザではマイク音程解析（getUserMedia）が利用できません。');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
        },
      });

      // Guard if stopTracking() was called while awaiting mic permission
      if (activeSessionRef.current !== sessionId) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) {
        stream.getTracks().forEach((t) => t.stop());
        setTrackerError('Web Audio API に非対応のブラウザです。');
        return false;
      }

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }

      if (activeSessionRef.current !== sessionId) {
        stream.getTracks().forEach((t) => t.stop());
        ctx.close().catch(() => {});
        return false;
      }

      // Build silent voice-band analysis chain (never connected to ctx.destination to avoid feedback)
      const source = ctx.createMediaStreamSource(stream);

      const hpFilter = ctx.createBiquadFilter();
      hpFilter.type = 'highpass';
      hpFilter.frequency.value = 85;
      hpFilter.Q.value = Math.SQRT1_2;

      const lpFilter = ctx.createBiquadFilter();
      lpFilter.type = 'lowpass';
      lpFilter.frequency.value = 1200;
      lpFilter.Q.value = Math.SQRT1_2;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      analyser.smoothingTimeConstant = 0;

      source.connect(hpFilter);
      hpFilter.connect(lpFilter);
      lpFilter.connect(analyser);

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      setIsTracking(true);

      const timeBuf = new Float32Array(FFT_SIZE);
      let uiThrottleCounter = 0;

      intervalRef.current = window.setInterval(() => {
        const node = analyserRef.current;
        const audioCtx = audioCtxRef.current;
        if (!node || !audioCtx) return;

        node.getFloatTimeDomainData(timeBuf);

        let sq = 0;
        for (let i = 0; i < timeBuf.length; i++) {
          sq += timeBuf[i] * timeBuf[i];
        }
        const rms = Math.sqrt(sq / timeBuf.length);

        let hz: number | null = null;
        let cmnd = 1;
        if (rms >= PITCH_CONFIG.MIN_RMS_FLOOR * 0.75) {
          const detected = detectPitchYin(timeBuf, audioCtx.sampleRate);
          hz = detected.hz;
          cmnd = detected.cmnd;
        }

        const now = performance.now();
        const frames = bufferRef.current;
        frames.push({
          timestamp: now,
          rms,
          hz,
          midi: hz !== null ? hzToMidi(hz) : null,
          cmnd,
        });

        // Keep only the latest BUFFER_DURATION_MS (~5 seconds)
        const cutoff = now - PITCH_CONFIG.BUFFER_DURATION_MS;
        while (frames.length > 0 && frames[0].timestamp < cutoff) {
          frames.shift();
        }

        // Update React live meter every ~75ms (3 ticks) to keep rendering crisp & lightweight
        uiThrottleCounter++;
        if (uiThrottleCounter % 3 === 0) {
          setLiveRms(rms);
          setLivePitchHz(hz !== null && rms >= PITCH_CONFIG.MIN_RMS_FLOOR ? Math.round(hz) : null);
        }
      }, SAMPLE_INTERVAL_MS);

      return true;
    } catch {
      // Safely degrade without crashing Web Speech API
      setTrackerError(
        'マイク音程解析を開始できませんでした（マイク許可または他アプリ占有を確認してください）。'
      );
      setIsTracking(false);
      return false;
    }
  }, [stopTracking, resetBuffer]);

  const analyzeRecentUtterance = useCallback((): PitchAnalysisResult => {
    const snapshot = [...bufferRef.current];
    const extracted = extractPlayerCurveFromFrames(snapshot);
    if (!extracted) {
      return evaluatePitchCurves(null, 0);
    }
    return evaluatePitchCurves(extracted.curve, extracted.utteranceDurationSec);
  }, []);

  useEffect(() => {
    return () => {
      stopTracking();
    };
  }, [stopTracking]);

  return {
    isTracking,
    trackerError,
    livePitchHz,
    liveRms,
    startTracking,
    stopTracking,
    resetBuffer,
    analyzeRecentUtterance,
  };
}
