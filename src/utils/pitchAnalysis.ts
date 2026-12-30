import referencePitchData from '../data/referencePitch.json';
import { PitchAnalysisResult, PitchRank } from '../types/game';

/**
 * 音程判定・類似度スコアの調整用パラメータ
 * 合格ラインや判定の優しさ・厳しさを調整したい場合はここを変更してください。
 */
export const PITCH_CONFIG = {
  /** クリア合格ライン（0〜100%） */
  PASS_SCORE_THRESHOLD: 60,
  /** リサンプリング点数（referencePitch.json と一致） */
  RESAMPLE_POINTS: referencePitchData.points || 64,
  /** マイク入力を保持するリングバッファ長（ミリ秒） */
  BUFFER_DURATION_MS: 5000,
  /** 人の声として検出する基本周波数（Hz）の範囲 */
  MIN_VOICE_HZ: 75,
  MAX_VOICE_HZ: 720,
  /** YIN 法の非周期性しきい値（大きいほどノイズ環境でも拾いやすい） */
  YIN_THRESHOLD: 0.28,
  /** 有声フレームとみなす最低音量（RMS）とピーク比 */
  MIN_RMS_FLOOR: 0.01,
  PEAK_RMS_RATIO: 0.16,
  /** 無声子音（「しく」等）で区間が途切れない最大許容ギャップ（ミリ秒） */
  MAX_UNVOICED_GAP_MS: 450,
  /** 発声として成立する最小有声フレーム数 */
  MIN_VOICED_FRAMES: 6,
  /** DTW の時間伸縮許容幅（Sakoe-Chiba band 比率: ±16%） */
  DTW_BAND_RATIO: 0.16,
  /**
   * DTW 誤差許容スケール（半音単位）
   * 値を大きくすると判定が優しくなり、小さくすると厳しくなります。
   */
  DTW_TOLERANCE_SEMITONES: 1.9,
  /** 語尾（「しまーす！」後半区間）の誤差許容スケール（半音単位） */
  ENDING_TOLERANCE_SEMITONES: 1.85,
  /** 平坦な棒読み（標準偏差が極端に小さい）への下限しきい値（半音） */
  MONOTONE_STD_FLOOR: 0.18,
  MONOTONE_STD_FULL: 0.55,
} as const;

export interface PitchFrame {
  timestamp: number;
  rms: number;
  hz: number | null;
  midi: number | null;
  cmnd: number;
}

export const REFERENCE_CURVE: number[] = referencePitchData.curve;

export function hzToMidi(hz: number): number {
  return 69 + 12 * Math.log2(hz / 440);
}

/**
 * YIN fundamental frequency (F0) estimator on a time-domain audio frame.
 * Includes subharmonic (period-doubling) guard for passionate/strained shouting.
 */
export function detectPitchYin(
  frame: Float32Array,
  sampleRate: number,
  minHz: number = PITCH_CONFIG.MIN_VOICE_HZ,
  maxHz: number = PITCH_CONFIG.MAX_VOICE_HZ,
  threshold: number = PITCH_CONFIG.YIN_THRESHOLD
): { hz: number | null; cmnd: number } {
  const halfLen = Math.floor(frame.length / 2);
  const minTau = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxTau = Math.min(halfLen - 1, Math.ceil(sampleRate / minHz));

  if (maxTau <= minTau) return { hz: null, cmnd: 1 };

  const diff = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < halfLen; i++) {
      const d = frame[i] - frame[i + tau];
      sum += d * d;
    }
    diff[tau] = sum;
  }

  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    runningSum += diff[tau];
    cmnd[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  let bestTau = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 <= maxTau && cmnd[tau + 1] < cmnd[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  if (bestTau < 0) {
    let minVal = 1;
    for (let tau = minTau; tau <= maxTau; tau++) {
      if (cmnd[tau] < minVal) minVal = cmnd[tau];
    }
    return { hz: null, cmnd: minVal };
  }

  // Subharmonic / rasp period-doubling guard
  let effectiveCmnd = cmnd[bestTau];
  for (const divisor of [2, 3]) {
    const approxSub = Math.round(bestTau / divisor);
    if (approxSub >= minTau + 1 && approxSub <= maxTau - 1) {
      let localBest = approxSub;
      for (
        let t = Math.max(minTau, approxSub - 3);
        t <= Math.min(maxTau, approxSub + 3);
        t++
      ) {
        if (cmnd[t] < cmnd[localBest]) localBest = t;
      }
      if (cmnd[localBest] < 0.35) {
        bestTau = localBest;
        effectiveCmnd = Math.min(effectiveCmnd, cmnd[localBest]);
        break;
      }
    }
  }

  // Parabolic interpolation
  let refinedTau = bestTau;
  if (bestTau > minTau && bestTau < maxTau) {
    const s0 = cmnd[bestTau - 1];
    const s1 = cmnd[bestTau];
    const s2 = cmnd[bestTau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-9) {
      refinedTau = bestTau + (s2 - s0) / denom;
    }
  }

  return {
    hz: sampleRate / refinedTau,
    cmnd: effectiveCmnd,
  };
}

function computeMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function smoothPass(arr: number[]): number[] {
  return arr.map((_, i) => {
    const a = arr[Math.max(0, i - 1)];
    const b = arr[i];
    const c = arr[Math.min(arr.length - 1, i + 1)];
    return 0.25 * a + 0.5 * b + 0.25 * c;
  });
}

export function resampleCurve(values: number[], targetLength: number): number[] {
  if (values.length === 0) return [];
  if (values.length === 1) return Array(targetLength).fill(values[0]);
  const out: number[] = [];
  for (let i = 0; i < targetLength; i++) {
    const pos = (i / (targetLength - 1)) * (values.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(values.length - 1, lo + 1);
    const frac = pos - lo;
    out.push(values[lo] * (1 - frac) + values[hi] * frac);
  }
  return out;
}

export function normalizeToMeanZero(curve: number[]): number[] {
  if (curve.length === 0) return [];
  const mean = curve.reduce((acc, v) => acc + v, 0) / curve.length;
  return curve.map((v) => Number((v - mean).toFixed(3)));
}

/**
 * Extracts and normalizes the player's vocal pitch contour from the ring buffer
 * using the exact same method as the reference extractor:
 * voiced segmentation -> octave/spike cleanup -> interpolation -> smoothing ->
 * 64-point resampling -> mean-zero semitone normalization.
 */
export function extractPlayerCurveFromFrames(frames: PitchFrame[]): {
  curve: number[];
  utteranceDurationSec: number;
} | null {
  if (frames.length < PITCH_CONFIG.MIN_VOICED_FRAMES) return null;

  const maxRms = Math.max(...frames.map((f) => f.rms), 0);
  if (maxRms < PITCH_CONFIG.MIN_RMS_FLOOR) return null;

  const rmsThreshold = Math.max(
    PITCH_CONFIG.MIN_RMS_FLOOR,
    maxRms * PITCH_CONFIG.PEAK_RMS_RATIO
  );

  const isVoiced = frames.map(
    (f) =>
      f.midi !== null &&
      f.rms >= rmsThreshold &&
      f.cmnd <= PITCH_CONFIG.YIN_THRESHOLD
  );

  // Group contiguous voiced regions allowing brief voiceless consonant gaps
  const regions: Array<{ start: number; end: number; voicedCount: number; energy: number }> = [];
  let curStart = -1;
  let curEnd = -1;
  let curVoiced = 0;
  let curEnergy = 0;

  for (let i = 0; i < frames.length; i++) {
    if (isVoiced[i]) {
      if (curStart < 0) {
        curStart = i;
        curEnd = i;
        curVoiced = 1;
        curEnergy = frames[i].rms;
      } else {
        const gapMs = frames[i].timestamp - frames[curEnd].timestamp;
        if (gapMs <= PITCH_CONFIG.MAX_UNVOICED_GAP_MS) {
          curEnd = i;
          curVoiced += 1;
          curEnergy += frames[i].rms;
        } else {
          regions.push({
            start: curStart,
            end: curEnd,
            voicedCount: curVoiced,
            energy: curEnergy,
          });
          curStart = i;
          curEnd = i;
          curVoiced = 1;
          curEnergy = frames[i].rms;
        }
      }
    }
  }
  if (curStart >= 0) {
    regions.push({
      start: curStart,
      end: curEnd,
      voicedCount: curVoiced,
      energy: curEnergy,
    });
  }

  const validRegions = regions.filter(
    (r) => r.voicedCount >= PITCH_CONFIG.MIN_VOICED_FRAMES
  );
  if (validRegions.length === 0) return null;

  // Favor the strongest/longest recent shout (slight recency boost if multiple utterances exist)
  const latestTs = frames[frames.length - 1].timestamp;
  validRegions.sort((a, b) => {
    const recencyA = Math.max(0.6, 1 - (latestTs - frames[a.end].timestamp) / 10000);
    const recencyB = Math.max(0.6, 1 - (latestTs - frames[b.end].timestamp) / 10000);
    const scoreA = a.voicedCount * (0.4 + a.energy / Math.max(1, a.voicedCount) / maxRms) * recencyA;
    const scoreB = b.voicedCount * (0.4 + b.energy / Math.max(1, b.voicedCount) / maxRms) * recencyB;
    return scoreB - scoreA;
  });

  const best = validRegions[0];
  const slice = frames.slice(best.start, best.end + 1);
  const sliceVoiced = slice.filter(
    (f) => f.midi !== null && f.rms >= rmsThreshold && f.cmnd <= PITCH_CONFIG.YIN_THRESHOLD
  );
  if (sliceVoiced.length < PITCH_CONFIG.MIN_VOICED_FRAMES) return null;

  const baseMedianMidi = computeMedian(sliceVoiced.map((f) => f.midi!));

  // 1. Octave jump correction
  const octaveCorrected = slice.map((f) => {
    if (f.midi === null || f.rms < rmsThreshold || f.cmnd > PITCH_CONFIG.YIN_THRESHOLD) {
      return null;
    }
    let m = f.midi;
    while (m - baseMedianMidi > 8.5) m -= 12;
    while (m - baseMedianMidi < -8.5) m += 12;
    if (Math.abs(m - baseMedianMidi) > 12) return null;
    return m;
  });

  // 2. Local spike filter (keep initial attack frames untouched)
  const despiked = octaveCorrected.map((val, idx) => {
    if (val === null) return null;
    if (idx < 6) return val;
    const neighbors: number[] = [];
    for (
      let k = Math.max(0, idx - 8);
      k <= Math.min(octaveCorrected.length - 1, idx + 8);
      k++
    ) {
      if (octaveCorrected[k] !== null) neighbors.push(octaveCorrected[k]!);
    }
    if (neighbors.length >= 4) {
      const localMed = computeMedian(neighbors);
      if (Math.abs(val - localMed) > 4.5) return null;
    }
    return val;
  });

  // 3. 5-frame median filter
  const medianFiltered = despiked.map((val, idx) => {
    if (val === null) return null;
    const win: number[] = [];
    for (
      let k = Math.max(0, idx - 2);
      k <= Math.min(despiked.length - 1, idx + 2);
      k++
    ) {
      if (despiked[k] !== null) win.push(despiked[k]!);
    }
    return win.length >= 2 ? computeMedian(win) : val;
  });

  // 4. Trim & linearly interpolate across consonant gaps
  const validIdxs: number[] = [];
  for (let i = 0; i < medianFiltered.length; i++) {
    if (medianFiltered[i] !== null) validIdxs.push(i);
  }
  if (validIdxs.length < PITCH_CONFIG.MIN_VOICED_FRAMES) return null;

  const first = validIdxs[0];
  const last = validIdxs[validIdxs.length - 1];
  const interp: number[] = [];
  for (let i = first; i <= last; i++) {
    if (medianFiltered[i] !== null) {
      interp.push(medianFiltered[i]!);
    } else {
      let prev = i - 1;
      while (prev >= first && medianFiltered[prev] === null) prev--;
      let next = i + 1;
      while (next <= last && medianFiltered[next] === null) next++;
      const t = (i - prev) / Math.max(1, next - prev);
      interp.push(medianFiltered[prev]! * (1 - t) + medianFiltered[next]! * t);
    }
  }

  const smoothed = smoothPass(smoothPass(interp));
  const resampled = resampleCurve(smoothed, PITCH_CONFIG.RESAMPLE_POINTS);
  const normalized = normalizeToMeanZero(resampled);
  const durationSec = Math.max(
    0.1,
    (slice[last].timestamp - slice[first].timestamp) / 1000
  );

  return {
    curve: normalized,
    utteranceDurationSec: Number(durationSec.toFixed(2)),
  };
}

/**
 * Constrained Dynamic Time Warping (DTW) with Sakoe-Chiba band + backtracking
 * to return both average semitone distance and time-aligned sequence pairs.
 */
function computeConstrainedDtw(
  ref: number[],
  query: number[],
  bandRatio: number = PITCH_CONFIG.DTW_BAND_RATIO
): {
  meanError: number;
  alignedRef: number[];
  alignedQuery: number[];
} {
  const n = ref.length;
  const m = query.length;
  const band = Math.max(4, Math.round(Math.max(n, m) * bandRatio));

  const INF = 1e12;
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    Array(m + 1).fill(INF)
  );
  const back: Int8Array[] = Array.from({ length: n + 1 }, () =>
    new Int8Array(m + 1)
  );
  dp[0][0] = 0;

  for (let i = 1; i <= n; i++) {
    const jMin = Math.max(1, i - band);
    const jMax = Math.min(m, i + band);
    for (let j = jMin; j <= jMax; j++) {
      // Slightly emphasize the iconic rising onset and sustained "しまーす！" ending
      const posRatio = (i - 1) / Math.max(1, n - 1);
      const weight = posRatio >= 0.55 || posRatio <= 0.16 ? 1.2 : 1.0;
      const cost = Math.abs(ref[i - 1] - query[j - 1]) * weight;

      const diag = dp[i - 1][j - 1];
      const up = dp[i - 1][j];
      const left = dp[i][j - 1];

      if (diag <= up && diag <= left) {
        dp[i][j] = cost + diag;
        back[i][j] = 1; // diag
      } else if (up <= left) {
        dp[i][j] = cost + up;
        back[i][j] = 2; // up
      } else {
        dp[i][j] = cost + left;
        back[i][j] = 3; // left
      }
    }
  }

  // Backtrack optimal alignment path
  const alignedRef: number[] = [];
  const alignedQuery: number[] = [];
  let i = n;
  let j = m;
  let rawAbsSum = 0;

  while (i > 0 && j > 0) {
    alignedRef.push(ref[i - 1]);
    alignedQuery.push(query[j - 1]);
    rawAbsSum += Math.abs(ref[i - 1] - query[j - 1]);
    const dir = back[i][j];
    if (dir === 1) {
      i--;
      j--;
    } else if (dir === 2) {
      i--;
    } else if (dir === 3) {
      j--;
    } else {
      i--;
      j--;
    }
  }

  alignedRef.reverse();
  alignedQuery.reverse();

  return {
    meanError: rawAbsSum / Math.max(1, alignedRef.length),
    alignedRef,
    alignedQuery,
  };
}

function pearsonCorrelation(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 2) return 0;
  let meanA = 0;
  let meanB = 0;
  for (let i = 0; i < n; i++) {
    meanA += a[i];
    meanB += b[i];
  }
  meanA /= n;
  meanB /= n;

  let cov = 0;
  let varA = 0;
  let varB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    cov += da * db;
    varA += da * da;
    varB += db * db;
  }
  const denom = Math.sqrt(varA * varB);
  if (denom < 1e-6) return 0;
  return Math.max(-1, Math.min(1, cov / denom));
}

function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / values.length;
  return Math.sqrt(variance);
}

export function classifyPitchRank(score: number): {
  rank: PitchRank;
  rankLabel: string;
  rankComment: string;
  passed: boolean;
} {
  if (score >= 90) {
    return {
      rank: 'SS',
      rankLabel: 'RANK SS',
      rankComment: '完全再現！まさに本人レベル！',
      passed: true,
    };
  }
  if (score >= 80) {
    return {
      rank: 'S',
      rankLabel: 'RANK S',
      rankComment: '凄まじいシンクロ率！OZを救う叫び！',
      passed: true,
    };
  }
  if (score >= 70) {
    return {
      rank: 'A',
      rankLabel: 'RANK A',
      rankComment: 'かなり近い！気迫あふれる一撃！',
      passed: true,
    };
  }
  if (score >= PITCH_CONFIG.PASS_SCORE_THRESHOLD) {
    return {
      rank: 'B',
      rankLabel: 'RANK B',
      rankComment: 'ギリギリ合格！なんとか地球は守られた！',
      passed: true,
    };
  }
  return {
    rank: 'FAIL',
    rankLabel: 'SYNC FAILED',
    rankComment: `音程（イントネーション）が本家と違いすぎる！（一致度${score}%）`,
    passed: false,
  };
}

/**
 * Computes a 0..100% intonation similarity score comparing a 64-point
 * normalized player curve against the reference pitch curve.
 *
 * Uses DTW (robust against speaking speed differences) + DTW-aligned
 * correlation + ending ("しまーす！") contour fidelity + monotone guard.
 */
export function evaluatePitchCurves(
  playerCurve: number[] | null,
  utteranceDurationSec = 0,
  referenceCurve: number[] = REFERENCE_CURVE
): PitchAnalysisResult {
  if (!playerCurve || playerCurve.length === 0) {
    const cls = classifyPitchRank(0);
    return {
      score: 0,
      passed: false,
      rank: cls.rank,
      rankLabel: cls.rankLabel,
      rankComment: cls.rankComment,
      hasPlayerCurve: false,
      playerCurve: [],
      referenceCurve,
      utteranceDurationSec: 0,
      dtwMeanErrorSt: 99,
      correlation: 0,
    };
  }

  const normalizedPlayer = normalizeToMeanZero(
    playerCurve.length === referenceCurve.length
      ? playerCurve
      : resampleCurve(playerCurve, referenceCurve.length)
  );

  // 1. Full-utterance DTW alignment (speed-tolerant semitone error)
  const dtw = computeConstrainedDtw(referenceCurve, normalizedPlayer);
  const maeScore = Math.exp(
    -Math.pow(dtw.meanError / PITCH_CONFIG.DTW_TOLERANCE_SEMITONES, 1.25)
  );

  // 2. Contour shape correlation (blend DTW-aligned & direct correlation for realistic rank spread)
  const dtwCorr = pearsonCorrelation(dtw.alignedRef, dtw.alignedQuery);
  const directCorr = pearsonCorrelation(referenceCurve, normalizedPlayer);
  const blendedCorr = 0.65 * dtwCorr + 0.35 * directCorr;
  const corrScore = Math.pow(Math.max(0, (blendedCorr + 0.15) / 1.15), 1.15);

  // 3. Ending ("しまーす！") contour fidelity (second half of the phrase)
  const halfStart = Math.floor(referenceCurve.length * 0.52);
  const refEnding = referenceCurve.slice(halfStart);
  const playerEnding = normalizedPlayer.slice(halfStart);
  const endingDtw = computeConstrainedDtw(refEnding, playerEnding, 0.16);
  const endingMaeScore = Math.exp(
    -Math.pow(endingDtw.meanError / PITCH_CONFIG.ENDING_TOLERANCE_SEMITONES, 1.25)
  );
  // Penalize if the player drops far below average pitch at the end instead of holding the shout
  const playerEndTailMean =
    playerEnding.slice(-10).reduce((a, b) => a + b, 0) /
    Math.max(1, playerEnding.slice(-10).length);
  const endDropPenalty =
    playerEndTailMean < -1.5
      ? Math.max(0.5, 1 + (playerEndTailMean + 1.5) * 0.16)
      : 1.0;
  const endingScore = endingMaeScore * endDropPenalty;

  // 4. Expressiveness / monotone guard (prevents flat deadpan speech from gaming MAE)
  const playerStd = stdDev(normalizedPlayer);
  let dynamicFactor = 1.0;
  if (playerStd < PITCH_CONFIG.MONOTONE_STD_FULL) {
    const t = Math.max(
      0,
      (playerStd - PITCH_CONFIG.MONOTONE_STD_FLOOR) /
        (PITCH_CONFIG.MONOTONE_STD_FULL - PITCH_CONFIG.MONOTONE_STD_FLOOR)
    );
    dynamicFactor = 0.48 + 0.52 * t;
  } else if (playerStd > 4.5) {
    dynamicFactor = Math.max(0.65, 1 - (playerStd - 4.5) * 0.08);
  }

  // 5. Inverted-contour guard: strongly penalize negative overall pitch correlation
  const directionGuard =
    blendedCorr < 0 ? Math.max(0.45, 1 + blendedCorr * 0.7) : 1.0;

  // Combine weighted components (balanced so real intonation naturally spans B / A / S / SS)
  const combined =
    (0.42 * maeScore + 0.36 * corrScore + 0.22 * endingScore) *
    dynamicFactor *
    directionGuard;

  const score = Math.max(0, Math.min(100, Math.round(combined * 100)));
  const cls = classifyPitchRank(score);

  return {
    score,
    passed: cls.passed,
    rank: cls.rank,
    rankLabel: cls.rankLabel,
    rankComment: cls.rankComment,
    hasPlayerCurve: true,
    playerCurve: normalizedPlayer,
    referenceCurve,
    utteranceDurationSec,
    dtwMeanErrorSt: Number(dtw.meanError.toFixed(2)),
    correlation: Number(blendedCorr.toFixed(2)),
  };
}
