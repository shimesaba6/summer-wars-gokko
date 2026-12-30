import React, { useMemo } from 'react';
import { PitchAnalysisResult } from '../types/game';
import { PITCH_CONFIG } from '../utils/pitchAnalysis';

interface PitchComparisonChartProps {
  pitch: PitchAnalysisResult;
  theme?: 'light' | 'dark';
}

const SVG_W = 600;
const SVG_H = 215;
const PAD_L = 46;
const PAD_R = 16;
const PAD_T = 22;
const PAD_B = 34;

function buildPath(
  values: number[],
  minY: number,
  maxY: number
): { linePath: string; areaPath: string } {
  if (values.length === 0) return { linePath: '', areaPath: '' };
  const plotW = SVG_W - PAD_L - PAD_R;
  const plotH = SVG_H - PAD_T - PAD_B;
  const span = Math.max(1e-6, maxY - minY);

  const pts = values.map((v, i) => {
    const x = PAD_L + (i / Math.max(1, values.length - 1)) * plotW;
    const clamped = Math.max(minY, Math.min(maxY, v));
    const y = PAD_T + ((maxY - clamped) / span) * plotH;
    return { x, y };
  });

  const lineCmds = pts.map(
    (p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
  );
  const linePath = lineCmds.join(' ');
  const baseY = PAD_T + plotH;
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`;

  return { linePath, areaPath };
}

export const PitchComparisonChart: React.FC<PitchComparisonChartProps> = ({
  pitch,
  theme = 'light',
}) => {
  const isDark = theme === 'dark';

  const { minY, maxY, yTicks, refPaths, playerPaths, zeroY, endingX } = useMemo(() => {
    const allVals = [...pitch.referenceCurve, ...pitch.playerCurve];
    const dataMin = allVals.length > 0 ? Math.min(...allVals) : -5;
    const dataMax = allVals.length > 0 ? Math.max(...allVals) : 3;

    const minBound = Math.min(-5.5, Math.floor(dataMin - 0.8));
    const maxBound = Math.max(2.5, Math.ceil(dataMax + 0.8));

    const ticks: number[] = [];
    const step = maxBound - minBound > 10 ? 3 : 2;
    for (let t = Math.ceil(minBound / step) * step; t <= maxBound; t += step) {
      ticks.push(t);
    }
    if (!ticks.includes(0)) ticks.push(0);
    ticks.sort((a, b) => a - b);

    const plotW = SVG_W - PAD_L - PAD_R;
    const plotH = SVG_H - PAD_T - PAD_B;
    const span = Math.max(1e-6, maxBound - minBound);
    const zY = PAD_T + ((maxBound - 0) / span) * plotH;
    const endX = PAD_L + plotW * 0.54;

    return {
      minY: minBound,
      maxY: maxBound,
      yTicks: ticks,
      refPaths: buildPath(pitch.referenceCurve, minBound, maxBound),
      playerPaths: buildPath(pitch.playerCurve, minBound, maxBound),
      zeroY: zY,
      endingX: endX,
    };
  }, [pitch.referenceCurve, pitch.playerCurve]);

  const plotW = SVG_W - PAD_L - PAD_R;
  const plotH = SVG_H - PAD_T - PAD_B;
  const playerStroke = pitch.passed
    ? isDark
      ? '#22d3ee'
      : '#0891b2'
    : '#fbbf24';

  return (
    <div
      className={`rounded-xl border p-3 sm:p-4 text-left ${
        isDark
          ? 'border-red-500/40 bg-black/55 text-slate-100'
          : 'border-slate-200 bg-[#f8fafc] text-slate-800'
      }`}
    >
      {/* Chart Header + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span
            className={`text-xs sm:text-sm font-extrabold ${
              isDark ? 'text-red-200' : 'text-slate-800'
            }`}
          >
            音程（イントネーション）比較グラフ
          </span>
          <span
            className={`rounded px-2 py-0.5 font-mono text-[11px] font-black ${
              pitch.passed
                ? isDark
                  ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50'
                  : 'bg-cyan-100 text-cyan-800'
                : 'bg-red-600/80 text-white'
            }`}
          >
            一致度 {pitch.score}%（合格 {PITCH_CONFIG.PASS_SCORE_THRESHOLD}%）
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[#e62e8a]" />
            <span className={isDark ? 'text-pink-300' : 'text-[#e62e8a]'}>
              お手本（本家）
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-1 w-4 rounded-full"
              style={{ backgroundColor: playerStroke }}
            />
            <span style={{ color: playerStroke }}>あなた</span>
          </span>
        </div>
      </div>

      {/* Responsive SVG Pitch Contour Graph */}
      <div
        className={`relative rounded-lg border overflow-hidden ${
          isDark
            ? 'border-slate-700/80 bg-[#0d111a]'
            : 'border-slate-200 bg-white'
        }`}
      >
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="w-full h-auto block"
          role="img"
          aria-label={`お手本とあなたの音程比較グラフ（一致度${pitch.score}%）`}
        >
          <defs>
            <linearGradient id="refAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e62e8a" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#e62e8a" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Climax ending zone highlight ("しまーーーす！") */}
          <rect
            x={endingX}
            y={PAD_T}
            width={SVG_W - PAD_R - endingX}
            height={plotH}
            fill={isDark ? '#e62e8a' : '#fce7f3'}
            fillOpacity={isDark ? '0.09' : '0.45'}
          />
          <text
            x={endingX + (SVG_W - PAD_R - endingX) / 2}
            y={PAD_T + 12}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill={isDark ? '#f472b6' : '#be185d'}
            opacity="0.85"
          >
            語尾の抑揚ゾーン
          </text>

          {/* Horizontal semitone grid lines & labels */}
          {yTicks.map((t) => {
            const y = PAD_T + ((maxY - t) / Math.max(1e-6, maxY - minY)) * plotH;
            const isZero = t === 0;
            return (
              <g key={t}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={SVG_W - PAD_R}
                  y2={y}
                  stroke={
                    isZero
                      ? isDark
                        ? '#64748b'
                        : '#94a3b8'
                      : isDark
                        ? '#1e293b'
                        : '#e2e8f0'
                  }
                  strokeWidth={isZero ? '1.3' : '1'}
                  strokeDasharray={isZero ? '4 4' : undefined}
                />
                <text
                  x={PAD_L - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight={isZero ? '700' : '500'}
                  fill={isDark ? '#94a3b8' : '#64748b'}
                >
                  {t > 0 ? `+${t}` : `${t}`}
                </text>
              </g>
            );
          })}

          {/* Y-axis unit hint */}
          <text
            x={PAD_L - 6}
            y={PAD_T - 8}
            textAnchor="end"
            fontSize="9"
            fontWeight="700"
            fill={isDark ? '#94a3b8' : '#64748b'}
          >
            半音
          </text>

          {/* Mean 0 label */}
          <text
            x={PAD_L + 4}
            y={zeroY - 4}
            fontSize="8.5"
            fontWeight="700"
            fill={isDark ? '#94a3b8' : '#64748b'}
          >
            平均音程 (0)
          </text>

          {/* Reference Area + Curve (Magenta) */}
          <path d={refPaths.areaPath} fill="url(#refAreaFill)" />
          <path
            d={refPaths.linePath}
            fill="none"
            stroke="#e62e8a"
            strokeWidth="2.8"
            strokeDasharray="6 3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Player Curve (Cyan / Amber) */}
          {pitch.hasPlayerCurve && playerPaths.linePath && (
            <path
              d={playerPaths.linePath}
              fill="none"
              stroke={playerStroke}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Phrase Timeline Labels on X-Axis */}
          <line
            x1={PAD_L}
            y1={PAD_T + plotH}
            x2={SVG_W - PAD_R}
            y2={PAD_T + plotH}
            stroke={isDark ? '#334155' : '#cbd5e1'}
            strokeWidth="1.2"
          />
          {[
            { ratio: 0.14, label: 'よろしく' },
            { ratio: 0.41, label: 'おねがい' },
            { ratio: 0.77, label: 'しまーーーす！' },
          ].map((mark) => (
            <text
              key={mark.label}
              x={PAD_L + plotW * mark.ratio}
              y={SVG_H - 11}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill={isDark ? '#cbd5e1' : '#334155'}
            >
              {mark.label}
            </text>
          ))}
        </svg>

        {/* Overlay notice if player voice curve could not be captured */}
        {!pitch.hasPlayerCurve && (
          <div
            className={`absolute inset-0 flex items-center justify-center p-4 text-center ${
              isDark ? 'bg-black/60' : 'bg-white/75'
            } backdrop-blur-[1px]`}
          >
            <div
              className={`rounded-lg border px-4 py-2.5 text-xs font-bold shadow ${
                isDark
                  ? 'border-red-400/50 bg-red-950/90 text-red-100'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              あなたの音程データが検出されませんでした。
              <div className="mt-0.5 text-[11px] font-normal opacity-90">
                マイクに向かってハッキリ「よろしくおねがいしまーす！」と叫んでみよう！
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Sub-metrics footer */}
      <div
        className={`mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] ${
          isDark ? 'text-slate-300' : 'text-slate-500'
        }`}
      >
        <span>
          ※ 声の高さ（男声・女声）の差は平均0の半音スケールで自動補正されています
        </span>
        {pitch.hasPlayerCurve && (
          <span className="font-mono">
            発声: {pitch.utteranceDurationSec.toFixed(2)}s / 誤差: {pitch.dtwMeanErrorSt}st
          </span>
        )}
      </div>
    </div>
  );
};
