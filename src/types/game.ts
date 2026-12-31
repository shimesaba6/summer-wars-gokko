export type GradeId =
  | 'e1'
  | 'e2'
  | 'e3'
  | 'e4'
  | 'e5'
  | 'e6'
  | 'm1'
  | 'm2'
  | 'm3'
  | 'h1'
  | 'h2'
  | 'h3';

export type SchoolLevel = 'elementary' | 'middle' | 'high';

export interface GradeInfo {
  id: GradeId;
  label: string;
  shortLabel: string;
  level: SchoolLevel;
  levelLabel: string;
  timeLimitSec: number;
  summary: string;
}

export type AnswerType = 'integer' | 'fraction' | 'decimal';

export interface MathProblem {
  grade: GradeId;
  category: string;
  promptText: string;
  latex: string;
  answer: string;
  answerType: AnswerType;
  hint: string;
  explanation: string;
}

export type GamePhase =
  | 'title'
  | 'playing'
  | 'judging'
  | 'impact'
  | 'victory'
  | 'defeat';

export type FailReason =
  | 'timeout'
  | 'wrong_answer'
  | 'unreduced_fraction'
  | 'voice_missing'
  | 'pitch_mismatch'
  | 'both_failed';

export type PitchRank = 'SS' | 'S' | 'A' | 'B' | 'FAIL';

export interface PitchAnalysisResult {
  score: number; // 0..100 integer
  passed: boolean;
  rank: PitchRank;
  rankLabel: string;
  rankComment: string;
  hasPlayerCurve: boolean;
  playerCurve: number[]; // 64 points (relative semitones, mean 0), empty if not captured
  referenceCurve: number[]; // 64 points from referencePitch.json
  utteranceDurationSec: number;
  dtwMeanErrorSt: number;
  correlation: number;
}

export interface GameResult {
  cleared: boolean;
  grade: GradeInfo;
  problem: MathProblem;
  userAnswer: string;
  recognizedText: string;
  elapsedMs: number;
  remainingMs: number;
  pitch?: PitchAnalysisResult;
  failReason?: FailReason;
  failTitle?: string;
  failDetail?: string;
}

export type MicStatus =
  | 'idle'
  | 'unsupported'
  | 'requesting'
  | 'ready'
  | 'listening'
  | 'denied'
  | 'network_unavailable'
  | 'error';

export const GRADES: GradeInfo[] = [
  {
    id: 'e1',
    label: '小学1年',
    shortLabel: '小1',
    level: 'elementary',
    levelLabel: '小学校（制限時間 1分）',
    timeLimitSec: 60,
    summary: '1桁〜2桁の足し算・引き算',
  },
  {
    id: 'e2',
    label: '小学2年',
    shortLabel: '小2',
    level: 'elementary',
    levelLabel: '小学校（制限時間 1分）',
    timeLimitSec: 60,
    summary: '2桁の足し算・引き算、九九',
  },
  {
    id: 'e3',
    label: '小学3年',
    shortLabel: '小3',
    level: 'elementary',
    levelLabel: '小学校（制限時間 1分）',
    timeLimitSec: 60,
    summary: '3桁の加減算、2桁×1桁、九九の割り算',
  },
  {
    id: 'e4',
    label: '小学4年',
    shortLabel: '小4',
    level: 'elementary',
    levelLabel: '小学校（制限時間 1分）',
    timeLimitSec: 60,
    summary: '2桁×2桁、3桁÷1桁、小数の加減算',
  },
  {
    id: 'e5',
    label: '小学5年',
    shortLabel: '小5',
    level: 'elementary',
    levelLabel: '小学校（制限時間 1分）',
    timeLimitSec: 60,
    summary: '小数の乗除、簡単な分数の加減算',
  },
  {
    id: 'e6',
    label: '小学6年',
    shortLabel: '小6',
    level: 'elementary',
    levelLabel: '小学校（制限時間 1分）',
    timeLimitSec: 60,
    summary: '分数の乗除、カッコ付き四則混合',
  },
  {
    id: 'm1',
    label: '中学1年',
    shortLabel: '中1',
    level: 'middle',
    levelLabel: '中学校（制限時間 2分）',
    timeLimitSec: 120,
    summary: '正負の数の計算、一次方程式',
  },
  {
    id: 'm2',
    label: '中学2年',
    shortLabel: '中2',
    level: 'middle',
    levelLabel: '中学校（制限時間 2分）',
    timeLimitSec: 120,
    summary: '連立方程式、文字式の代入計算',
  },
  {
    id: 'm3',
    label: '中学3年',
    shortLabel: '中3',
    level: 'middle',
    levelLabel: '中学校（制限時間 2分）',
    timeLimitSec: 120,
    summary: '二次方程式（因数分解）、平方根の計算',
  },
  {
    id: 'h1',
    label: '高校1年',
    shortLabel: '高1',
    level: 'high',
    levelLabel: '高校（制限時間 3分）',
    timeLimitSec: 180,
    summary: '二次関数の最大・最小、順列・組み合わせ',
  },
  {
    id: 'h2',
    label: '高校2年',
    shortLabel: '高2',
    level: 'high',
    levelLabel: '高校（制限時間 3分）',
    timeLimitSec: 180,
    summary: '指数・対数、定積分、等差・等比数列',
  },
  {
    id: 'h3',
    label: '高校3年',
    shortLabel: '高3',
    level: 'high',
    levelLabel: '高校（制限時間 3分）',
    timeLimitSec: 180,
    summary: '極限、微分係数、複素数の乗算',
  },
];

export function getGradeInfo(id: GradeId): GradeInfo {
  const found = GRADES.find((g) => g.id === id);
  if (!found) {
    throw new Error(`Unknown grade id: ${id}`);
  }
  return found;
}
