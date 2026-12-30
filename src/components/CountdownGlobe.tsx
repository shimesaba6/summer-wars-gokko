import React from 'react';

interface CountdownGlobeProps {
  remainingMs: number;
  urgent?: boolean;
  compact?: boolean;
}

/**
 * Formats milliseconds into HH:MM:SS:CC (centiseconds),
 * matching the iconic Summer Wars countdown format (e.g. 00:01:00:00).
 */
export function formatCountdown(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms));
  const totalCentis = Math.floor(clamped / 10);
  const cc = totalCentis % 100;
  const totalSeconds = Math.floor(totalCentis / 100);
  const ss = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const mm = totalMinutes % 60;
  const hh = Math.floor(totalMinutes / 60);

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(cc)}`;
}

export const CountdownGlobe: React.FC<CountdownGlobeProps> = ({
  remainingMs,
  urgent = false,
  compact = false,
}) => {
  const formatted = formatCountdown(remainingMs);

  return (
    <div
      className={`relative w-full overflow-hidden bg-white select-none flex items-center justify-center ${
        compact
          ? 'h-[152px] sm:h-[180px]'
          : 'h-[205px] sm:h-[260px] md:h-[290px]'
      }`}
    >
      {/* Subtle light-gray vignette around the crisp white canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(255,255,255,0) 55%, rgba(226,232,240,0.42) 100%)',
        }}
      />

      {/* Urgent subtle crimson halo under 10 seconds */}
      {urgent && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-urgent-pulse"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(230,46,138,0.18) 0%, rgba(220,38,38,0.08) 48%, transparent 72%)',
          }}
        />
      )}

      {/* Iconic Magenta-Pink Earth Silhouette Centered on Japan / Asia-Pacific */}
      <svg
        viewBox="0 0 360 320"
        className={`relative z-10 transition-transform duration-300 ${
          compact
            ? 'h-[146px] sm:h-[172px] w-auto'
            : 'h-[196px] sm:h-[248px] md:h-[276px] w-auto'
        } ${urgent ? 'scale-[1.03]' : ''}`}
        role="img"
        aria-label="日本付近を中心に表示したマゼンタピンクの地球シルエット"
      >
        <defs>
          <radialGradient id="ozGlobeGrad" cx="42%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#f0469d" />
            <stop offset="58%" stopColor="#dc2c84" />
            <stop offset="100%" stopColor="#b91c6d" />
          </radialGradient>
          <clipPath id="ozEarthClip">
            <circle cx="180" cy="160" r="134" />
          </clipPath>
          <filter id="ozSoftShadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow
              dx="0"
              dy="4"
              stdDeviation="6"
              floodColor="#e62e8a"
              floodOpacity={urgent ? '0.38' : '0.18'}
            />
          </filter>
        </defs>

        <g filter="url(#ozSoftShadow)">
          {/* Subtle white/pale-pink outer sphere boundary */}
          <circle
            cx="180"
            cy="160"
            r="134"
            fill="#fafbfd"
            stroke="#f1d5e5"
            strokeWidth="1.2"
          />

          {/* Magenta Earth landmasses & curved hemisphere matching the reference screenshot */}
          <g clipPath="url(#ozEarthClip)">
            {/* Broad Eurasian / Siberian / East Asian landmass curving across top-left & west */}
            <path
              d="
                M 38,162
                C 40,88 94,30 166,24
                C 208,21 242,32 264,50
                C 256,57 244,54 236,64
                C 228,74 236,84 228,96
                C 221,106 208,108 202,118
                C 198,125 204,132 197,140
                C 191,146 184,141 180,149
                C 175,158 182,168 175,179
                C 168,189 156,193 152,204
                C 148,215 158,225 152,237
                C 146,248 164,256 179,264
                C 196,273 216,276 232,284
                C 214,293 196,296 176,296
                C 100,295 40,236 38,162 Z
              "
              fill="url(#ozGlobeGrad)"
            />

            {/* White Sea cutouts (Sea of Okhotsk, Sea of Japan, East China Sea) for crisp coastline silhouette */}
            <path
              d="
                M 164,138
                C 171,126 184,116 195,121
                C 203,125 204,139 196,150
                C 188,161 174,167 166,162
                C 158,157 158,148 164,138 Z
              "
              fill="#ffffff"
              opacity="0.92"
            />
            <path
              d="
                M 114,205
                C 128,195 148,196 164,206
                C 178,215 186,232 178,246
                C 170,258 148,262 132,251
                C 114,238 103,214 114,205 Z
              "
              fill="#ffffff"
              opacity="0.92"
            />
            {/* Inner subtle continental fracture highlights matching the film's graphic look */}
            <path
              d="M 78,108 C 92,98 112,96 122,106 C 110,115 92,118 78,108 Z"
              fill="#ffffff"
              opacity="0.32"
            />
            <path
              d="M 62,164 C 78,154 96,160 105,174 C 89,181 72,178 62,164 Z"
              fill="#ffffff"
              opacity="0.25"
            />

            {/* Kamchatka / Sakhalin / Kuril arc on upper-right */}
            <path
              d="
                M 244,62
                C 256,68 266,82 269,98
                C 271,108 265,116 259,112
                C 254,108 255,95 250,86
                C 245,78 238,70 244,62 Z
              "
              fill="url(#ozGlobeGrad)"
            />

            {/* JAPAN ARCHIPELAGO (Hokkaido, Honshu, Shikoku, Kyushu) prominently positioned */}
            {/* Hokkaido */}
            <path
              d="M 224,112 L 241,107 L 248,117 L 236,127 L 222,123 Z"
              fill="url(#ozGlobeGrad)"
            />
            {/* Honshu */}
            <path
              d="
                M 226,130
                C 234,132 239,141 236,153
                C 233,165 221,176 207,181
                C 198,184 190,180 193,173
                C 196,166 209,163 215,154
                C 220,146 218,133 226,130 Z
              "
              fill="url(#ozGlobeGrad)"
            />
            {/* Shikoku & Kyushu */}
            <path
              d="M 205,183 L 214,180 L 213,189 L 203,190 Z"
              fill="url(#ozGlobeGrad)"
            />
            <path
              d="M 190,185 C 197,185 200,192 197,201 C 193,205 186,202 186,195 Z"
              fill="url(#ozGlobeGrad)"
            />

            {/* Taiwan & Philippines / Maritime SE Asia arc */}
            <path
              d="M 176,209 C 181,208 183,215 180,221 C 176,222 174,215 176,209 Z"
              fill="url(#ozGlobeGrad)"
            />
            <path
              d="M 183,228 C 191,231 196,243 192,254 C 186,256 181,246 180,236 Z"
              fill="url(#ozGlobeGrad)"
            />

            {/* Iconic Right-Side Eastern Pacific / Australia-Papua Sweeping Arc (matches reference image's right-lower magenta shape!) */}
            <path
              d="
                M 272,174
                C 288,182 296,204 290,229
                C 286,244 277,255 268,262
                C 264,250 268,236 264,221
                C 260,206 254,194 261,181
                C 264,176 268,172 272,174 Z
              "
              fill="url(#ozGlobeGrad)"
            />
            {/* Lower-left sweeping hemisphere rim */}
            <path
              d="
                M 92,256
                C 118,274 152,286 190,287
                C 214,287 234,281 248,273
                C 228,292 201,300 171,298
                C 129,296 96,277 77,248
                C 82,251 87,253 92,256 Z
              "
              fill="url(#ozGlobeGrad)"
            />

            {/* Subtle latitude/longitude cyber wireframe lines */}
            <ellipse
              cx="180"
              cy="160"
              rx="134"
              ry="48"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.22"
              strokeWidth="0.9"
            />
            <ellipse
              cx="180"
              cy="160"
              rx="66"
              ry="134"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.18"
              strokeWidth="0.9"
            />
          </g>
        </g>
      </svg>

      {/* Center Overlay: Translucent JPN Label + Semi-Transparent Gray Countdown Bar */}
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-3 sm:px-6">
        {/* JPN Tag positioned directly above the countdown band, matching the screenshot */}
        <div
          className={`mb-1.5 sm:mb-2 rounded-[2px] bg-[#8d94a3]/55 backdrop-blur-[1px] px-4 sm:px-6 py-0.5 text-center shadow-sm ${
            compact ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
          } font-extrabold tracking-[0.18em] text-[#171b24]`}
        >
          JPN
        </div>

        {/* Semi-transparent gray horizontal band across center */}
        <div
          className={`w-[92%] sm:w-[82%] max-w-[660px] rounded-[2px] border-y border-white/40 bg-[#9da4b2]/60 backdrop-blur-[2px] shadow-sm flex items-center justify-center ${
            compact ? 'py-1.5 sm:py-2' : 'py-2.5 sm:py-3.5 md:py-4'
          }`}
        >
          <span
            className={`font-timer font-extrabold tabular-nums leading-none tracking-[0.06em] transition-colors duration-200 ${
              compact
                ? 'text-4xl sm:text-5xl'
                : 'text-[42px] sm:text-[64px] md:text-[76px]'
            } ${
              urgent
                ? 'text-[#c9002b] drop-shadow-[0_0_10px_rgba(255,255,255,0.85)] animate-urgent-pulse'
                : 'text-[#12151d]'
            }`}
          >
            {formatted}
          </span>
        </div>
      </div>
    </div>
  );
};
