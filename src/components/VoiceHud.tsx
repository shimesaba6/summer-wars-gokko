import React from 'react';
import { MicStatus } from '../types/game';

interface VoiceHudProps {
  supported: boolean;
  micStatus: MicStatus;
  errorMessage: string | null;
  isHearingSound: boolean;
  latestTranscript: string;
  voiceArmed: boolean;
  armedProgress: number;
  livePitchHz?: number | null;
  liveRms?: number;
  isPitchTracking?: boolean;
  pitchTrackerError?: string | null;
  pitchOnlyMode?: boolean;
  onRetrySpeech?: () => void;
  onTogglePitchOnlyMode?: () => void;
}

export const VoiceHud: React.FC<VoiceHudProps> = ({
  supported,
  micStatus,
  errorMessage,
  isHearingSound,
  latestTranscript,
  voiceArmed,
  armedProgress,
  livePitchHz = null,
  liveRms = 0,
  isPitchTracking = false,
  pitchTrackerError = null,
  pitchOnlyMode = false,
  onRetrySpeech,
  onTogglePitchOnlyMode,
}) => {
  const isNetworkBlocked = micStatus === 'network_unavailable';
  const isFatalError =
    !supported ||
    micStatus === 'denied' ||
    micStatus === 'error' ||
    micStatus === 'unsupported';

  const activeAudio = isHearingSound || liveRms > 0.015;
  const levelPercent = Math.min(100, Math.round(liveRms * 520));
  const showFallbackControls =
    (isNetworkBlocked || !supported || pitchOnlyMode) &&
    Boolean(onTogglePitchOnlyMode);

  return (
    <div
      className={`rounded-lg border px-3 py-2 transition-all duration-200 ${
        voiceArmed
          ? 'border-cyan-400 bg-cyan-50/95 shadow-[0_0_16px_rgba(6,182,212,0.28)]'
          : pitchOnlyMode
            ? 'border-amber-400 bg-amber-50/95'
            : isFatalError
              ? 'border-red-300 bg-red-50'
              : isNetworkBlocked
                ? 'border-amber-300 bg-amber-50/90'
                : 'border-slate-300 bg-[#f6f8fb]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: Mic status + animated pickup bars + live pitch badge */}
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className={`relative flex h-7 w-7 items-center justify-center rounded-full ${
              voiceArmed
                ? 'bg-cyan-500 text-white'
                : isFatalError && !isPitchTracking
                  ? 'bg-red-500 text-white'
                  : activeAudio
                    ? 'bg-[#e62e8a] text-white'
                    : isNetworkBlocked && !pitchOnlyMode
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-700 text-white'
            }`}
          >
            {activeAudio && (isPitchTracking || !isFatalError) && (
              <span className="absolute inset-0 rounded-full bg-[#e62e8a]/40 animate-ping" />
            )}
            <svg viewBox="0 0 24 24" className="relative h-4 w-4 fill-current">
              <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3Zm5-3a1 1 0 1 0-2 0 3 3 0 0 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.1A5 5 0 0 0 17 11Z" />
            </svg>
          </div>

          {/* Equalizer Bars */}
          <div className="flex items-end gap-[3px] h-5" aria-hidden="true">
            {[0, 120, 60, 180, 90].map((delay, idx) => (
              <span
                key={idx}
                className={`w-[3px] rounded-full transition-colors ${
                  isFatalError && !isPitchTracking
                    ? 'h-1.5 bg-red-300'
                    : voiceArmed
                      ? 'h-full bg-cyan-500 animate-mic-bar'
                      : activeAudio
                        ? 'h-full bg-[#e62e8a] animate-mic-bar'
                        : 'h-1.5 bg-slate-300'
                }`}
                style={
                  (activeAudio || voiceArmed) && (isPitchTracking || !isFatalError)
                    ? { animationDelay: `${delay}ms` }
                    : undefined
                }
              />
            ))}
          </div>

          <span className="font-mono text-[11px] font-bold tracking-wider uppercase text-slate-600">
            {pitchOnlyMode
              ? 'PITCH-ONLY MODE'
              : isNetworkBlocked
                ? 'SPEECH SERVER OFFLINE'
                : isFatalError
                  ? 'MIC ERROR'
                  : voiceArmed
                    ? 'VOICE LOCKED!'
                    : micStatus === 'listening'
                      ? activeAudio
                        ? 'RECEIVING VOICE...'
                        : 'MIC LISTENING'
                      : 'CONNECTING MIC...'}
          </span>

          {/* Live Pitch & Volume Telemetry Pill (runs 100% locally via Web Audio API) */}
          {isPitchTracking && (
            <span className="inline-flex items-center gap-1.5 rounded bg-white border border-slate-200 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  livePitchHz ? 'bg-[#e62e8a]' : 'bg-slate-300'
                }`}
              />
              <span>PITCH: {livePitchHz ? `${livePitchHz}Hz` : '---'}</span>
              <span className="hidden sm:inline-block h-1.5 w-10 overflow-hidden rounded-full bg-slate-200">
                <span
                  className="block h-full bg-[#e62e8a] transition-[width] duration-75"
                  style={{ width: `${levelPercent}%` }}
                />
              </span>
            </span>
          )}
        </div>

        {/* Right: Armed Status Badge or Fallback Mode Indicator */}
        {pitchOnlyMode ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
            音程判定モード（叫びながらENTERで音程採点！）
          </span>
        ) : voiceArmed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-cyan-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
            ✓ 「よろしくおねがいします」認識OK！今すぐENTER！
          </span>
        ) : !isFatalError && !isNetworkBlocked ? (
          <span className="text-[11px] font-medium text-slate-500">
            本家の抑揚で「よろしくおねがいしまーす！」と叫びながらENTER
          </span>
        ) : null}
      </div>

      {/* Live Transcript Strip */}
      {!isFatalError && !isNetworkBlocked && !pitchOnlyMode && (
        <div className="mt-1.5 flex items-center gap-2 rounded bg-white/90 border border-slate-200 px-2.5 py-1 text-xs">
          <span className="shrink-0 font-mono text-[10px] font-bold text-slate-400">
            LOG:
          </span>
          <span
            className={`truncate font-medium ${
              latestTranscript
                ? voiceArmed
                  ? 'text-cyan-700 font-bold'
                  : 'text-slate-800'
                : 'text-slate-400 italic'
            }`}
          >
            {latestTranscript || '（音声・音程を待機しています…）'}
          </span>
        </div>
      )}

      {/* 5-second Armed Countdown Gauge */}
      {voiceArmed && !pitchOnlyMode && (
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-cyan-200">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-[#e62e8a] transition-[width] duration-100 ease-linear"
            style={{ width: `${Math.round(armedProgress * 100)}%` }}
          />
        </div>
      )}

      {/* Non-flickering Error Message + Action Controls */}
      {(errorMessage || pitchTrackerError || pitchOnlyMode) && (
        <div className="mt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border border-amber-200/80 bg-white/85 px-2.5 py-2">
          <p
            className={`text-xs font-medium leading-relaxed ${
              isFatalError ? 'text-red-700' : 'text-amber-900'
            }`}
          >
            {pitchOnlyMode
              ? '音程判定モードが有効です。ローカルのマイクでリアルタイムに音程を分析します（テキスト音声認識はスキップ）。'
              : errorMessage ?? pitchTrackerError}
          </p>

          {showFallbackControls && (
            <div className="flex items-center gap-1.5 shrink-0">
              {isNetworkBlocked && onRetrySpeech && !pitchOnlyMode && (
                <button
                  type="button"
                  onClick={onRetrySpeech}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  再接続
                </button>
              )}
              <button
                type="button"
                onClick={onTogglePitchOnlyMode}
                className={`rounded px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition ${
                  pitchOnlyMode
                    ? 'border border-amber-400 bg-amber-100 text-amber-900 hover:bg-amber-200'
                    : 'bg-[#e62e8a] text-white hover:bg-[#c91c72] shadow-sm'
                }`}
              >
                {pitchOnlyMode ? '通常モードに戻す' : '音程判定のみで遊ぶ'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
