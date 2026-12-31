import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { CountdownGlobe, formatCountdown } from './components/CountdownGlobe';
import { CyberDesktopBackdrop } from './components/CyberDesktopBackdrop';
import { AiMood, EnemyAiAvatar } from './components/EnemyAiAvatar';
import { GiantEnterImpact } from './components/GiantEnterImpact';
import { MathDisplay } from './components/MathDisplay';
import { PitchComparisonChart } from './components/PitchComparisonChart';
import { VoiceHud } from './components/VoiceHud';
import { usePitchTracker } from './hooks/usePitchTracker';
import { useVoiceRecognition } from './hooks/useVoiceRecognition';
import {
  FailReason,
  GamePhase,
  GameResult,
  getGradeInfo,
  GradeId,
  GRADES,
  MathProblem,
  PitchAnalysisResult,
  PitchRank,
  SchoolLevel,
} from './types/game';
import { checkAnswer, generateProblem } from './utils/mathGenerator';
import { PITCH_CONFIG } from './utils/pitchAnalysis';

function formatElapsedTime(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms));
  const centis = Math.floor(clamped / 10) % 100;
  const totalSec = Math.floor(clamped / 1000);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(min)}分${pad(sec)}.${pad(centis)}秒`;
}

function getRankTheme(rank: PitchRank): {
  card: string;
  badge: string;
  score: string;
} {
  switch (rank) {
    case 'SS':
      return {
        card: 'border-amber-300 bg-gradient-to-r from-amber-50 via-pink-50 to-cyan-50 shadow-[0_6px_24px_rgba(230,46,138,0.22)]',
        badge:
          'bg-gradient-to-r from-amber-400 via-[#e62e8a] to-fuchsia-600 text-white shadow-md',
        score: 'text-[#e62e8a]',
      };
    case 'S':
      return {
        card: 'border-pink-300 bg-gradient-to-r from-pink-50 to-cyan-50 shadow-[0_4px_18px_rgba(230,46,138,0.16)]',
        badge: 'bg-gradient-to-r from-[#e62e8a] to-cyan-500 text-white shadow',
        score: 'text-[#e62e8a]',
      };
    case 'A':
      return {
        card: 'border-cyan-300 bg-cyan-50/80',
        badge: 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm',
        score: 'text-cyan-700',
      };
    case 'B':
      return {
        card: 'border-emerald-300 bg-emerald-50/80',
        badge: 'bg-emerald-600 text-white shadow-sm',
        score: 'text-emerald-700',
      };
    default:
      return {
        card: 'border-red-400 bg-red-950/60',
        badge: 'bg-red-600 text-white',
        score: 'text-red-400',
      };
  }
}

const LEVEL_SECTIONS: Array<{
  level: SchoolLevel;
  title: string;
  badge: string;
  accent: string;
}> = [
  {
    level: 'elementary',
    title: '小学校',
    badge: '制限時間 1分',
    accent: 'text-[#e62e8a] bg-pink-50 border-pink-200',
  },
  {
    level: 'middle',
    title: '中学校',
    badge: '制限時間 2分',
    accent: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  },
  {
    level: 'high',
    title: '高校',
    badge: '制限時間 3分',
    accent: 'text-purple-700 bg-purple-50 border-purple-200',
  },
];

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('title');
  const [selectedGradeId, setSelectedGradeId] = useState<GradeId>('e5');
  const [problem, setProblem] = useState<MathProblem | null>(null);
  const [answerInput, setAnswerInput] = useState('');
  const [remainingMs, setRemainingMs] = useState(60_000);
  const [result, setResult] = useState<GameResult | null>(null);
  const [muted, setMuted] = useState(false);
  const [pitchOnlyMode, setPitchOnlyMode] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const deadlineRef = useRef<number>(0);
  const lastTickStepRef = useRef<number>(-1);
  const submittedRef = useRef<boolean>(false);
  const impactTimerRef = useRef<number | null>(null);
  const latestTranscriptRef = useRef<string>('');

  const selectedGrade = useMemo(
    () => getGradeInfo(selectedGradeId),
    [selectedGradeId]
  );

  const voice = useVoiceRecognition({
    onPhraseMatched: () => {
      soundEngine.playVoiceLocked();
    },
  });

  const pitchTracker = usePitchTracker();

  latestTranscriptRef.current = voice.latestTranscript;

  const stopTimerLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const clearImpactTimer = useCallback(() => {
    if (impactTimerRef.current !== null) {
      window.clearTimeout(impactTimerRef.current);
      impactTimerRef.current = null;
    }
  }, []);

  const toggleMute = useCallback(() => {
    soundEngine.unlock();
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const finishWithDefeat = useCallback(
    (
      failReason: FailReason,
      failTitle: string,
      failDetail: string,
      currentProblem: MathProblem,
      userAns: string,
      elapsedMs: number,
      remMs: number,
      pitch?: PitchAnalysisResult
    ) => {
      stopTimerLoop();
      voice.stopListening();
      pitchTracker.stopTracking();
      soundEngine.fadeOutBgm(350);
      soundEngine.playFailAlarm();

      setResult({
        cleared: false,
        grade: getGradeInfo(currentProblem.grade),
        problem: currentProblem,
        userAnswer: userAns,
        recognizedText: latestTranscriptRef.current,
        elapsedMs,
        remainingMs: remMs,
        pitch,
        failReason,
        failTitle,
        failDetail,
      });
      setPhase('defeat');
    },
    [stopTimerLoop, voice, pitchTracker]
  );

  const triggerTimeout = useCallback(
    (currentProblem: MathProblem, totalMs: number) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setRemainingMs(0);
      const pitchSnapshot = pitchTracker.analyzeRecentUtterance();
      finishWithDefeat(
        'timeout',
        '時間切れ！',
        '制限時間内に送信できなかった…人工衛星の軌道修正に失敗した！',
        currentProblem,
        answerInput.trim(),
        totalMs,
        0,
        pitchSnapshot
      );
    },
    [answerInput, finishWithDefeat, pitchTracker]
  );

  const startGame = useCallback(
    (gradeId: GradeId = selectedGradeId) => {
      soundEngine.unlock();
      soundEngine.playUiClick();
      clearImpactTimer();
      stopTimerLoop();

      const grade = getGradeInfo(gradeId);
      const nextProblem = generateProblem(gradeId);
      const totalMs = grade.timeLimitSec * 1000;

      submittedRef.current = false;
      setSelectedGradeId(gradeId);
      setProblem(nextProblem);
      setAnswerInput('');
      setResult(null);
      setRemainingMs(totalMs);
      setPhase('playing');

      // Start BGM, Speech Recognition (unless pitch-only fallback is active), and real-time Pitch Ring Buffer
      soundEngine.startBgm(true);
      if (!pitchOnlyMode) {
        voice.startListening();
      }
      void pitchTracker.startTracking();

      // Start drift-free high-precision countdown
      const now = performance.now();
      startTimeRef.current = now;
      deadlineRef.current = now + totalMs;
      lastTickStepRef.current = -1;

      const tick = (frameNow: number) => {
        if (submittedRef.current) return;
        const rem = Math.max(0, deadlineRef.current - frameNow);
        setRemainingMs(rem);

        if (rem <= 0) {
          triggerTimeout(nextProblem, totalMs);
          return;
        }

        // Countdown tick sound: every 1.0s above 10s; every 0.5s & higher pitch at <= 10s
        if (rem <= 10_000) {
          const halfStep = Math.ceil(rem / 500);
          if (halfStep !== lastTickStepRef.current) {
            lastTickStepRef.current = halfStep;
            soundEngine.playTick(true);
          }
        } else {
          const secStep = Math.ceil(rem / 1000);
          if (secStep !== lastTickStepRef.current) {
            lastTickStepRef.current = secStep;
            soundEngine.playTick(false);
          }
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);

      // Focus input nicely on desktop
      window.setTimeout(() => {
        if (window.innerWidth >= 768) {
          inputRef.current?.focus();
        }
      }, 60);
    },
    [selectedGradeId, clearImpactTimer, stopTimerLoop, voice, pitchTracker, pitchOnlyMode, triggerTimeout]
  );

  const returnToTitle = useCallback(() => {
    soundEngine.playUiClick();
    submittedRef.current = true;
    clearImpactTimer();
    stopTimerLoop();
    voice.stopListening();
    pitchTracker.stopTracking();
    soundEngine.stopBgm();
    setPhase('title');
    setRemainingMs(getGradeInfo(selectedGradeId).timeLimitSec * 1000);
  }, [clearImpactTimer, stopTimerLoop, voice, pitchTracker, selectedGradeId]);

  const handleSubmit = useCallback(async () => {
    if (phase !== 'playing' || !problem || submittedRef.current) return;

    // Freeze time immediately upon pressing Enter so the voice grace window never penalizes the player
    submittedRef.current = true;
    stopTimerLoop();
    const now = performance.now();
    const frozenRemaining = Math.max(0, deadlineRef.current - now);
    const elapsedMs = Math.max(0, now - startTimeRef.current);
    setRemainingMs(frozenRemaining);

    if (frozenRemaining <= 0) {
      const pitchSnapshot = pitchTracker.analyzeRecentUtterance();
      finishWithDefeat(
        'timeout',
        '時間切れ！',
        '制限時間内に送信できなかった！',
        problem,
        answerInput.trim(),
        getGradeInfo(problem.grade).timeLimitSec * 1000,
        0,
        pitchSnapshot
      );
      return;
    }

    // Check voice text: instant if already detected in the last 5s; otherwise wait briefly (~0.8s)
    // Keep pitchTracker running during this brief wait so trailing "まーーーす！" is captured!
    let voiceMatched = pitchOnlyMode || voice.hasRecentMatch(5000);
    if (
      !voiceMatched &&
      voice.supported &&
      voice.micStatus !== 'denied' &&
      voice.micStatus !== 'network_unavailable'
    ) {
      setPhase('judging');
      const waitMs =
        voice.hasRecentPartial(5000) || voice.isHearingSound ? 820 : 520;
      voiceMatched = await voice.waitForPhraseMatch(waitMs);
    }

    // Analyze pitch contour from the last ~5 seconds ring buffer BEFORE stopping the mic
    const pitchResult = pitchTracker.analyzeRecentUtterance();
    const mathResult = checkAnswer(answerInput, problem);

    if (mathResult.ok && voiceMatched && pitchResult.passed) {
      // VICTORY! Trigger Giant ENTER Slam + Pure White Flash + Violent Screen Shake!
      voice.stopListening();
      pitchTracker.stopTracking();
      soundEngine.stopBgm();
      soundEngine.playEnterImpact();

      const clearResult: GameResult = {
        cleared: true,
        grade: getGradeInfo(problem.grade),
        problem,
        userAnswer: answerInput.trim(),
        recognizedText: pitchOnlyMode
          ? '（音程判定モードでクリア）'
          : latestTranscriptRef.current || 'よろしくおねがいしまーす！',
        elapsedMs,
        remainingMs: frozenRemaining,
        pitch: pitchResult,
      };
      setResult(clearResult);
      setPhase('impact');

      clearImpactTimer();
      impactTimerRef.current = window.setTimeout(() => {
        setPhase('victory');
        soundEngine.playVictoryFanfare();
      }, 950);
      return;
    }

    // Determine clear, specific failure reason
    if (mathResult.ok && voiceMatched && !pitchResult.passed) {
      finishWithDefeat(
        'pitch_mismatch',
        `音程（イントネーション）が本家と違いすぎる！（一致度${pitchResult.score}%）`,
        `計算も掛け声の言葉も合っていたが、音程一致度が合格ライン（${PITCH_CONFIG.PASS_SCORE_THRESHOLD}%）に届かなかった！比較グラフを見て本家の抑揚を再現しよう！`,
        problem,
        answerInput.trim(),
        elapsedMs,
        frozenRemaining,
        pitchResult
      );
    } else if (!mathResult.ok && !voiceMatched) {
      finishWithDefeat(
        'both_failed',
        '計算が不正解＆掛け声が聞こえなかった！',
        '答えを見直しつつ、本家のイントネーションで「よろしくおねがいしまーす！」と叫びながらENTERを押そう！',
        problem,
        answerInput.trim(),
        elapsedMs,
        frozenRemaining,
        pitchResult
      );
    } else if (!mathResult.ok && mathResult.unreducedFraction) {
      finishWithDefeat(
        'unreduced_fraction',
        '約分できていない！',
        `計算の値自体は合っていたけれど、既約分数になっていません（正解: ${problem.answer}）`,
        problem,
        answerInput.trim(),
        elapsedMs,
        frozenRemaining,
        pitchResult
      );
    } else if (!mathResult.ok) {
      finishWithDefeat(
        'wrong_answer',
        '計算が不正解！',
        `計算の答えが違っていた！（正解: ${problem.answer} ／ 音程一致度: ${pitchResult.score}%）`,
        problem,
        answerInput.trim(),
        elapsedMs,
        frozenRemaining,
        pitchResult
      );
    } else {
      finishWithDefeat(
        'voice_missing',
        '「よろしくおねがいしまーす！」が聞こえなかった！',
        '計算は正解！マイクに向かって「よろしくおねがいしまーす！」とハッキリ叫びながらENTERを押そう！',
        problem,
        answerInput.trim(),
        elapsedMs,
        frozenRemaining,
        pitchResult
      );
    }
  }, [
    phase,
    problem,
    stopTimerLoop,
    voice,
    pitchTracker,
    pitchOnlyMode,
    answerInput,
    clearImpactTimer,
    finishWithDefeat,
  ]);

  // Global physical Enter key listener during gameplay
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      if (e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      void handleSubmit();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleSubmit]);

  // Keep title screen preview countdown synchronized with selected grade
  useEffect(() => {
    if (phase === 'title') {
      setRemainingMs(selectedGrade.timeLimitSec * 1000);
    }
  }, [phase, selectedGrade]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      stopTimerLoop();
      clearImpactTimer();
      soundEngine.stopBgm();
    };
  }, [stopTimerLoop, clearImpactTimer]);

  const isUrgent =
    (phase === 'playing' || phase === 'judging') && remainingMs <= 10_000;

  const aiMood: AiMood = useMemo(() => {
    if (phase === 'victory' || phase === 'impact') return 'defeated';
    if (phase === 'defeat') return 'triumph';
    if (voice.voiceArmed || isUrgent) return 'panic';
    return 'taunt';
  }, [phase, voice.voiceArmed, isUrgent]);

  const aiDialogue = useMemo(() => {
    if (voice.voiceArmed) return 'なっ…！？その声は…まずい、止めろッ！！';
    if (isUrgent) return '残り10秒を切った！もう間に合わないぞ！！';
    return 'フフフ…この暗号（計算問題）を制限時間内に解けるかな？';
  }, [voice.voiceArmed, isUrgent]);

  const appendQuickSymbol = (sym: string) => {
    soundEngine.playUiClick();
    if (sym === 'CLEAR') {
      setAnswerInput('');
    } else if (sym === 'BS') {
      setAnswerInput((prev) => prev.slice(0, -1));
    } else {
      setAnswerInput((prev) => prev + sym);
    }
    inputRef.current?.focus();
  };

  return (
    <div
      className={`relative min-h-screen w-full flex flex-col items-center justify-center px-2 pt-12 pb-4 sm:px-4 sm:py-6 sm:pb-12 ${
        phase === 'impact' ? 'animate-screen-shake' : ''
      }`}
    >
      {/* Background OS Desktop Windows */}
      <CyberDesktopBackdrop dangerMode={phase === 'defeat' || isUrgent} />

      {/* Red Glitch Scanline Overlay on Defeat */}
      {phase === 'defeat' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 glitch-scanlines bg-red-950/20"
        />
      )}

      {/* Giant ENTER Key Slam + Intense White Flash on Clear */}
      {phase === 'impact' && <GiantEnterImpact />}

      {/* Top-Right Always-Accessible Mute Button */}
      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? 'ミュート解除' : 'ミュート'}
        className={`fixed top-2 right-2.5 z-40 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold shadow-md backdrop-blur transition ${
          muted
            ? 'border-slate-400 bg-slate-800/90 text-slate-200 hover:bg-slate-700'
            : 'border-white/70 bg-white/95 text-[#14171f] hover:bg-pink-50'
        }`}
      >
        {muted ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current text-red-400">
            <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63Zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71ZM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3ZM12 4 9.91 6.09 12 8.18V4Z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current text-[#e62e8a]">
            <path d="M3 9v6h4l5 5V4L7 9H3Zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02ZM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77Z" />
          </svg>
        )}
        <span className="font-mono tracking-wider">
          {muted ? 'MUTE' : 'SOUND'}
        </span>
      </button>

      {/* ============================================================
          MAIN CENTRAL OZ OS WINDOW (Faithful to Uploaded Screenshot)
         ============================================================ */}
      <main
        className={`relative z-10 w-full max-w-[860px] rounded-[4px] border border-slate-300/90 bg-[#eff2f6] shadow-[0_22px_60px_rgba(0,0,0,0.55)] overflow-hidden ${
          phase === 'defeat' ? 'animate-red-glitch border-red-500' : ''
        }`}
      >
        {/* Classic Browser / OS Top Toolbar Chrome matching reference image */}
        <header className="flex items-center gap-2 border-b border-slate-300 bg-gradient-to-b from-[#f5f7fa] to-[#dce2ec] px-2.5 py-1.5 text-[11px] text-slate-600">
          <div className="flex items-center gap-1 shrink-0">
            <span className="h-2.5 w-2.5 rounded-full bg-[#e62e8a]" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          </div>

          {/* Address bar */}
          <div className="flex-1 min-w-0 flex items-center gap-1.5 rounded-[2px] border border-slate-300 bg-white px-2 py-0.5 font-mono text-[10px] sm:text-[11px] text-slate-700 shadow-inner">
            <span className="shrink-0 font-bold text-[#e62e8a]">OZ://</span>
            <span className="truncate">
              satellite.arawashi.jp/defense/countdown
              {phase !== 'title' ? `?grade=${selectedGrade.id}` : ''}
            </span>
          </div>

          {/* Right toolbar control */}
          {phase === 'playing' || phase === 'judging' ? (
            <button
              type="button"
              onClick={returnToTitle}
              className="shrink-0 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-slate-100"
            >
              ← 中断
            </button>
          ) : (
            <div className="hidden sm:flex items-center rounded-[2px] border border-slate-300 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-400 w-28 justify-between">
              <span>JPN-01</span>
              <span>●</span>
            </div>
          )}
        </header>

        {/* ============================================================
            PHASE 1: TITLE SCREEN
           ============================================================ */}
        {phase === 'title' && (
          <div className="bg-white">
            {/* Iconic Countdown Globe Header Preview */}
            <div className="border-b border-slate-200">
              <CountdownGlobe remainingMs={remainingMs} compact />
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              {/* Title Logo & Rule Description */}
              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3 py-0.5 font-mono text-[11px] font-bold tracking-widest text-[#e62e8a]">
                  OZ SATELLITE INTERCEPT SIMULATOR // VOICE PITCH SYNC
                </div>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#14171f]">
                  サマーウォーズ
                  <span className="text-[#e62e8a]">ごっこ</span>
                </h1>
                <p className="mx-auto max-w-xl text-xs sm:text-sm font-medium leading-relaxed text-slate-600">
                  敵AIが出す計算問題を制限時間内に解いて答えを入力し、本家そっくりの抑揚で
                  <span className="mx-1 font-extrabold text-[#e62e8a]">
                    「よろしくおねがいしまーす！」
                  </span>
                  と叫びながら
                  <span className="mx-1 inline-block rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                    ENTER
                  </span>
                  を叩き込め！
                </p>
                <div className="inline-flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold text-slate-600">
                  <span className="rounded bg-slate-100 px-2 py-0.5">① 時間内に送信</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5">② 計算正解</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5">③ 掛け声認識</span>
                  <span className="rounded bg-pink-100 text-[#e62e8a] px-2 py-0.5">
                    ④ 音程一致度 {PITCH_CONFIG.PASS_SCORE_THRESHOLD}%以上（RANK B〜SS）
                  </span>
                </div>
              </div>

              {/* Difficulty Selector: All 12 Grades */}
              <section className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs sm:text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                    <span className="inline-block h-3.5 w-1 rounded-full bg-[#e62e8a]" />
                    難易度（学年）を選択：全12段階
                  </h2>
                  <span className="rounded-md bg-white border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700">
                    選択中：
                    <span className="text-[#e62e8a] mx-1">
                      {selectedGrade.label}
                    </span>
                    （制限時間 {selectedGrade.timeLimitSec / 60}分）
                  </span>
                </div>

                <div className="space-y-2.5">
                  {LEVEL_SECTIONS.map((sec) => {
                    const grades = GRADES.filter((g) => g.level === sec.level);
                    return (
                      <div
                        key={sec.level}
                        className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3"
                      >
                        <div className="flex items-center gap-1.5 sm:w-36 shrink-0">
                          <span className="text-xs font-extrabold text-slate-700">
                            {sec.title}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${sec.accent}`}
                          >
                            {sec.badge}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 flex-1">
                          {grades.map((g) => {
                            const active = g.id === selectedGradeId;
                            return (
                              <button
                                key={g.id}
                                type="button"
                                onClick={() => {
                                  soundEngine.unlock();
                                  soundEngine.playUiClick();
                                  setSelectedGradeId(g.id);
                                }}
                                className={`rounded-lg border px-2 py-2 text-xs sm:text-sm font-extrabold transition ${
                                  active
                                    ? 'border-[#e62e8a] bg-[#e62e8a] text-white shadow-[0_3px_10px_rgba(230,46,138,0.35)] scale-[1.02]'
                                    : 'border-slate-300 bg-white text-slate-700 hover:border-pink-300 hover:bg-pink-50/60'
                                }`}
                              >
                                {g.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-slate-800">
                      {selectedGrade.label}の出題範囲：
                    </strong>
                    {selectedGrade.summary}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-500">
                    出題数: 1問勝負
                  </span>
                </div>
              </section>

              {/* Microphone Permission Check & Warning */}
              <section
                className={`rounded-xl border px-3.5 py-3 text-xs sm:text-sm ${
                  !voice.supported || voice.micStatus === 'denied'
                    ? 'border-red-300 bg-red-50 text-red-800'
                    : voice.micStatus === 'ready'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-base">🎙️</span>
                    <div>
                      <div className="font-bold">
                        {!voice.supported
                          ? '音声認識非対応ブラウザです'
                          : voice.micStatus === 'ready'
                            ? 'マイク準備OK！音声認識＆音程分析が利用できます'
                            : voice.micStatus === 'denied'
                              ? 'マイクの使用が拒否されています'
                              : 'プレイにはマイクの音声認識・音程分析を使用します'}
                      </div>
                      <div className="text-[11px] opacity-85">
                        {voice.errorMessage ??
                          'Google Chrome（PC / Android・HTTPS環境）推奨 ／ 声の高さは男女問わず自動補正されます'}
                      </div>
                    </div>
                  </div>
                  {voice.supported && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.unlock();
                        void voice.requestMicPermission();
                      }}
                      disabled={voice.micStatus === 'requesting'}
                      className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-100 disabled:opacity-50"
                    >
                      {voice.micStatus === 'requesting'
                        ? '確認中…'
                        : voice.micStatus === 'ready'
                          ? 'マイク確認済み ✓'
                          : 'マイク使用を許可'}
                    </button>
                  )}
                </div>
              </section>

              {/* Big Start Button */}
              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => startGame(selectedGradeId)}
                  className="enter-keycap w-full sm:w-auto sm:min-w-[340px] rounded-xl bg-gradient-to-b from-[#ff4fa3] via-[#e62e8a] to-[#c91c72] px-8 py-4 text-center text-white"
                >
                  <div className="font-mono text-[10px] tracking-[0.28em] text-pink-100">
                    INITIALIZE COUNTER-ATTACK
                  </div>
                  <div className="text-lg sm:text-xl font-black tracking-wider">
                    地球防衛ミッション開始！
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            PHASE 2: GAMEPLAY & JUDGING SCREEN
           ============================================================ */}
        {(phase === 'playing' || phase === 'judging' || phase === 'impact') &&
          problem && (
            <div className="bg-white">
              {/* HERO COUNTDOWN GLOBE (Exact visual recreation of reference image) */}
              <div className="border-b border-slate-200">
                <CountdownGlobe remainingMs={remainingMs} urgent={isUrgent} />
              </div>

              {/* Mission Controls Body */}
              <div className="p-3 sm:p-5 space-y-3.5 bg-[#f7f9fc]">
                {/* Enemy AI & Problem Speech Bubble */}
                <div className="flex items-start gap-3 sm:gap-4">
                  <EnemyAiAvatar mood={aiMood} />

                  <div className="relative flex-1 min-w-0 rounded-xl border-2 border-[#e62e8a]/35 bg-white p-3 sm:p-4 shadow-sm">
                    {/* Speech bubble arrow */}
                    <div
                      aria-hidden="true"
                      className="hidden sm:block absolute top-5 -left-2.5 h-4 w-4 rotate-45 border-l-2 border-b-2 border-[#e62e8a]/35 bg-white"
                    />

                    {/* AI header metadata + taunt */}
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <span className="rounded bg-[#e62e8a] px-2 py-0.5 text-[11px] font-extrabold text-white">
                        {selectedGrade.label}
                      </span>
                      <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        {problem.category}
                      </span>
                      <span
                        className={`text-[11px] font-bold ml-auto ${
                          voice.voiceArmed
                            ? 'text-cyan-600'
                            : isUrgent
                              ? 'text-red-600'
                              : 'text-slate-500'
                        }`}
                      >
                        {aiDialogue}
                      </span>
                    </div>

                    {/* Problem Prompt */}
                    <p className="text-xs sm:text-sm font-bold text-slate-700">
                      {problem.promptText}
                    </p>

                    {/* KaTeX Rendered Formula */}
                    <div className="my-2 rounded-lg bg-[#fafbfe] border border-slate-200/80 px-3 py-2 text-center">
                      <MathDisplay latex={problem.latex} />
                    </div>

                    {/* Input Format Hint */}
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-pink-100 text-[10px] font-black text-[#e62e8a]">
                        !
                      </span>
                      <span>入力ヒント：{problem.hint}</span>
                    </div>
                  </div>
                </div>

                {/* Answer Input + Giant Slam-able ENTER Button */}
                <div className="grid grid-cols-1 md:grid-cols-[1fr_240px] gap-3 items-stretch">
                  {/* Left: Answer Field + Touch Symbol Helper */}
                  <div className="rounded-xl border border-slate-300 bg-white p-3 flex flex-col justify-between gap-2 shadow-sm">
                    <label
                      htmlFor="math-answer-input"
                      className="flex items-center justify-between text-xs font-bold text-slate-600"
                    >
                      <span>解答入力欄（半角数字・記号）</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        KEY: 0-9 / - / .
                      </span>
                    </label>

                    <input
                      id="math-answer-input"
                      ref={inputRef}
                      type="text"
                      inputMode="text"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      disabled={phase !== 'playing'}
                      value={answerInput}
                      onChange={(e) => setAnswerInput(e.target.value)}
                      placeholder="ここに答えを入力..."
                      className="w-full rounded-lg border-2 border-slate-300 bg-[#f8fafc] px-3.5 py-2.5 font-mono text-2xl sm:text-3xl font-bold tracking-wider text-[#14171f] placeholder:text-base placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:border-[#e62e8a] focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-200 disabled:opacity-60"
                    />

                    {/* Quick Symbol Buttons (Great for Mobile Soft Keyboards!) */}
                    <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                      <span className="hidden sm:inline text-[10px] font-bold text-slate-400 mr-0.5 whitespace-nowrap">
                        記号入力:
                      </span>
                      {['-', '/', '.'].map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          disabled={phase !== 'playing'}
                          onClick={() => appendQuickSymbol(sym)}
                          className="h-8 min-w-[38px] rounded border border-slate-300 bg-slate-50 font-mono text-base font-bold text-slate-700 hover:bg-pink-50 hover:border-pink-300 active:translate-y-[1px] disabled:opacity-50"
                        >
                          {sym}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={phase !== 'playing'}
                        onClick={() => appendQuickSymbol('BS')}
                        className="ml-auto h-8 px-2.5 rounded border border-slate-300 bg-slate-50 text-xs font-bold text-slate-600 whitespace-nowrap hover:bg-slate-100 disabled:opacity-50"
                      >
                        ⌫ 削除
                      </button>
                      <button
                        type="button"
                        disabled={phase !== 'playing'}
                        onClick={() => appendQuickSymbol('CLEAR')}
                        className="h-8 px-2.5 rounded border border-slate-300 bg-slate-50 text-xs font-bold text-slate-600 whitespace-nowrap hover:bg-slate-100 disabled:opacity-50"
                      >
                        クリア
                      </button>
                    </div>
                  </div>

                  {/* Right: Giant Tactile 3D ENTER Key Button */}
                  <button
                    type="button"
                    disabled={phase !== 'playing'}
                    onClick={() => void handleSubmit()}
                    className={`rounded-xl px-4 py-4 sm:py-5 text-white flex flex-col items-center justify-center text-center select-none ${
                      voice.voiceArmed
                        ? 'enter-keycap enter-keycap-armed bg-gradient-to-b from-cyan-400 via-cyan-500 to-teal-600'
                        : 'enter-keycap bg-gradient-to-b from-[#ff4fa3] via-[#e62e8a] to-[#b81868]'
                    } disabled:opacity-75`}
                  >
                    {phase === 'judging' ? (
                      <>
                        <span className="font-mono text-xs font-bold tracking-widest animate-pulse">
                          ANALYZING PITCH...
                        </span>
                        <span className="mt-1 text-lg font-black">
                          音声・音程判定中…
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-mono text-[10px] font-bold tracking-[0.22em] opacity-90">
                          {voice.voiceArmed
                            ? 'VOICE OK! PRESS NOW!'
                            : 'SHOUT & SLAM KEY'}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 font-timer text-4xl sm:text-5xl font-black tracking-[0.08em] leading-none">
                          ENTER
                          <span className="text-3xl">↵</span>
                        </span>
                        <span className="mt-1.5 rounded-full bg-black/20 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide">
                          よろしくおねがいしまーす！
                        </span>
                      </>
                    )}
                  </button>
                </div>

                {/* Live Voice & Pitch Recognition HUD */}
                <VoiceHud
                  supported={voice.supported}
                  micStatus={voice.micStatus}
                  errorMessage={voice.errorMessage}
                  isHearingSound={voice.isHearingSound}
                  latestTranscript={voice.latestTranscript}
                  voiceArmed={voice.voiceArmed}
                  armedProgress={voice.armedProgress}
                  livePitchHz={pitchTracker.livePitchHz}
                  liveRms={pitchTracker.liveRms}
                  isPitchTracking={pitchTracker.isTracking}
                  pitchTrackerError={pitchTracker.trackerError}
                  pitchOnlyMode={pitchOnlyMode}
                  onRetrySpeech={() => {
                    setPitchOnlyMode(false);
                    voice.retryConnection();
                  }}
                  onTogglePitchOnlyMode={() => {
                    soundEngine.playUiClick();
                    setPitchOnlyMode((prev) => {
                      const next = !prev;
                      if (next) {
                        voice.stopListening();
                      } else {
                        voice.retryConnection();
                      }
                      return next;
                    });
                  }}
                />
              </div>
            </div>
          )}

        {/* ============================================================
            PHASE 3: VICTORY RESULT SCREEN (WITH RANK & PITCH GRAPH)
           ============================================================ */}
        {phase === 'victory' && result && (
          <div className="bg-white p-5 sm:p-8 text-center space-y-5">
            <div className="flex flex-col items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-cyan-50 border border-cyan-300 px-3.5 py-1 font-mono text-xs font-bold tracking-widest text-cyan-700">
                ✓ ORBIT CORRECTION COMPLETE // JPN SAVED
              </div>

              <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#e62e8a] via-[#ff4fa3] to-cyan-500">
                地球は守られた！
              </h2>
            </div>

            {/* Pitch Sync Rank Banner */}
            {result.pitch && (
              <div
                className={`mx-auto max-w-2xl rounded-2xl border-2 p-4 sm:p-5 ${
                  getRankTheme(result.pitch.rank).card
                }`}
              >
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`rounded-xl px-4 py-2 font-timer text-3xl sm:text-4xl font-black tracking-wider ${
                        getRankTheme(result.pitch.rank).badge
                      }`}
                    >
                      {result.pitch.rankLabel}
                    </div>
                    <div className="text-left">
                      <div className="text-[11px] font-mono font-bold tracking-widest text-slate-500">
                        INTONATION SYNC EVALUATION
                      </div>
                      <div className="text-sm sm:text-lg font-black text-slate-900">
                        「{result.pitch.rankComment}」
                      </div>
                    </div>
                  </div>

                  <div className="text-center sm:text-right shrink-0">
                    <div className="text-[11px] font-bold text-slate-500">
                      音程一致度スコア
                    </div>
                    <div
                      className={`font-timer text-4xl sm:text-5xl font-black leading-none tabular-nums ${
                        getRankTheme(result.pitch.rank).score
                      }`}
                    >
                      {result.pitch.score}
                      <span className="text-2xl ml-0.5">%</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Pitch Comparison Graph */}
            {result.pitch && (
              <div className="mx-auto max-w-2xl">
                <PitchComparisonChart pitch={result.pitch} theme="light" />
              </div>
            )}

            {/* Stats Row */}
            <div className="mx-auto max-w-2xl grid grid-cols-3 gap-2.5 sm:gap-4">
              <div className="rounded-xl border border-pink-200 bg-pink-50/70 p-3">
                <div className="text-[11px] font-bold text-slate-500">
                  クリアタイム
                </div>
                <div className="mt-1 font-timer text-xl sm:text-2xl font-black text-[#e62e8a]">
                  {formatElapsedTime(result.elapsedMs)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-bold text-slate-500">
                  残り時間
                </div>
                <div className="mt-1 font-timer text-lg sm:text-2xl font-black text-slate-800 tabular-nums">
                  {formatCountdown(result.remainingMs)}
                </div>
              </div>
              <div className="rounded-xl border border-cyan-200 bg-cyan-50/70 p-3">
                <div className="text-[11px] font-bold text-slate-500">
                  クリア難易度
                </div>
                <div className="mt-1 text-lg sm:text-2xl font-black text-cyan-700">
                  {result.grade.label}
                </div>
              </div>
            </div>

            {/* Problem & Shout Recap */}
            <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-[#f8fafc] p-4 text-left space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-700">
                  出題された問題（{result.problem.category}）
                </span>
                <EnemyAiAvatar mood="defeated" size="sm" />
              </div>
              <div className="rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-center">
                <MathDisplay latex={result.problem.latex} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="rounded bg-white border border-emerald-200 px-3 py-2">
                  <span className="text-slate-500 font-bold">正解：</span>
                  <span className="font-mono text-base font-black text-emerald-700 ml-1">
                    {result.problem.answer}
                  </span>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {result.problem.explanation}
                  </div>
                </div>
                <div className="rounded bg-white border border-cyan-200 px-3 py-2">
                  <span className="text-slate-500 font-bold">認識された掛け声：</span>
                  <div className="font-bold text-cyan-700 mt-0.5 truncate">
                    「{result.recognizedText || 'よろしくおねがいします'}」
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => startGame(result.grade.id)}
                className="enter-keycap w-full sm:w-auto min-w-[220px] rounded-xl bg-gradient-to-b from-[#ff4fa3] via-[#e62e8a] to-[#c91c72] px-6 py-3.5 text-sm sm:text-base font-black text-white"
              >
                もう一度挑戦する（{result.grade.shortLabel}）
              </button>
              <button
                type="button"
                onClick={returnToTitle}
                className="w-full sm:w-auto min-w-[190px] rounded-xl border-2 border-slate-300 bg-white px-6 py-3 text-sm sm:text-base font-extrabold text-slate-700 hover:bg-slate-50"
              >
                タイトルに戻る
              </button>
            </div>
          </div>
        )}

        {/* ============================================================
            PHASE 4: DEFEAT / SYSTEM COLLAPSE RESULT SCREEN (WITH PITCH GRAPH)
           ============================================================ */}
        {phase === 'defeat' && result && (
          <div className="relative bg-[#14090e] text-white p-5 sm:p-8 text-center space-y-5 overflow-hidden">
            <div className="flex flex-col items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded bg-red-600/90 px-3 py-1 font-mono text-xs font-black tracking-[0.2em] text-white shadow">
                {result.failReason === 'pitch_mismatch'
                  ? 'VOICE SYNC FAILURE // INTONATION MISMATCH'
                  : 'CRITICAL FAILURE // SYSTEM BREACH'}
              </div>

              <div className="mt-1 flex items-center justify-center gap-4">
                <EnemyAiAvatar mood="triumph" />
                <div className="text-left">
                  <h2 className="text-xl sm:text-3xl font-black text-red-400">
                    {result.failTitle}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm font-medium text-red-100/90 max-w-md">
                    {result.failDetail}
                  </p>
                </div>
              </div>
            </div>

            {/* Pitch Comparison Graph on Defeat (especially prominent for pitch_mismatch!) */}
            {result.pitch && (
              <div className="mx-auto max-w-2xl">
                <PitchComparisonChart pitch={result.pitch} theme="dark" />
              </div>
            )}

            {/* Diagnostic Breakdown */}
            <div className="mx-auto max-w-2xl rounded-xl border border-red-500/40 bg-black/50 p-4 text-left space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-red-300">
                <span>
                  PROBLEM // {result.grade.label} {result.problem.category}
                </span>
                <span>REMAINING: {formatCountdown(result.remainingMs)}</span>
              </div>

              <div className="rounded-lg bg-white px-3 py-2 text-center text-[#14171f]">
                <MathDisplay latex={result.problem.latex} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-red-500/35 bg-red-950/50 p-2.5 space-y-1">
                  <div className="text-red-300 font-bold">計算チェック</div>
                  <div>
                    あなたの答え：
                    <span className="font-mono font-bold text-white ml-1">
                      {result.userAnswer || '（未入力）'}
                    </span>
                  </div>
                  <div>
                    正解：
                    <span className="font-mono text-sm font-black text-emerald-300 ml-1">
                      {result.problem.answer}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">
                    解説: {result.problem.explanation}
                  </div>
                </div>

                <div className="rounded-lg border border-red-500/35 bg-red-950/50 p-2.5 space-y-1">
                  <div className="text-red-300 font-bold">音声・音程ログ</div>
                  <div className="text-white font-medium break-words">
                    {result.recognizedText
                      ? `「${result.recognizedText}」`
                      : '（音声が認識されませんでした）'}
                  </div>
                  {result.pitch && (
                    <div className="font-mono text-xs text-amber-300 font-bold">
                      音程一致度：{result.pitch.score}%（合格ライン {PITCH_CONFIG.PASS_SCORE_THRESHOLD}%）
                    </div>
                  )}
                  <div className="text-[11px] text-red-200/80">
                    コツ：「よろしく！」でグッと上げて「しまーーーす！」を高めに張り続けると高スコアになりやすいです。
                  </div>
                </div>
              </div>
            </div>

            {/* Retry / Title Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => startGame(result.grade.id)}
                className="enter-keycap w-full sm:w-auto min-w-[220px] rounded-xl bg-gradient-to-b from-[#ff4fa3] via-[#e62e8a] to-[#b51768] px-6 py-3.5 text-sm sm:text-base font-black text-white"
              >
                もう一度挑戦する（{result.grade.shortLabel}）
              </button>
              <button
                type="button"
                onClick={returnToTitle}
                className="w-full sm:w-auto min-w-[190px] rounded-xl border border-slate-500 bg-slate-900 px-6 py-3 text-sm sm:text-base font-bold text-slate-200 hover:bg-slate-800"
              >
                タイトルに戻る
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
