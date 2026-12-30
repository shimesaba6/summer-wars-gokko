import React from 'react';

export type AiMood = 'taunt' | 'panic' | 'defeated' | 'triumph';

interface EnemyAiAvatarProps {
  mood: AiMood;
  size?: 'sm' | 'md';
}

export const EnemyAiAvatar: React.FC<EnemyAiAvatarProps> = ({
  mood,
  size = 'md',
}) => {
  const isPanic = mood === 'panic';
  const isDefeated = mood === 'defeated';
  const isTriumph = mood === 'triumph';

  const coreColor = isTriumph
    ? '#dc2626'
    : isDefeated
      ? '#64748b'
      : isPanic
        ? '#06b6d4'
        : '#e62e8a';

  const accentColor = isTriumph
    ? '#ff4545'
    : isDefeated
      ? '#94a3b8'
      : '#ff4fa3';

  return (
    <div
      className={`relative shrink-0 select-none ${
        size === 'sm' ? 'w-14 h-14' : 'w-16 h-16 sm:w-20 sm:h-20'
      } ${!isDefeated ? 'animate-ai-float' : 'opacity-65'}`}
    >
      <svg
        viewBox="0 0 120 120"
        className={`w-full h-full ${!isDefeated ? 'animate-ai-glitch' : ''}`}
        role="img"
        aria-label="敵AIアバター"
      >
        <defs>
          <linearGradient id="aiBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1b1f2e" />
            <stop offset="100%" stopColor="#090b12" />
          </linearGradient>
        </defs>

        {/* Outer geometric cyber reticle */}
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke={coreColor}
          strokeWidth="1.8"
          strokeDasharray="8 5 2 5"
          opacity="0.7"
        />

        {/* Floating digital glitch shards */}
        <polygon
          points="14,32 25,24 22,38"
          fill={coreColor}
          opacity="0.85"
        />
        <polygon
          points="106,30 96,22 99,36"
          fill={accentColor}
          opacity="0.85"
        />
        <rect
          x="10"
          y="78"
          width="14"
          height="3.5"
          fill={coreColor}
          opacity="0.75"
        />
        <rect
          x="94"
          y="82"
          width="16"
          height="3.5"
          fill="#06b6d4"
          opacity="0.7"
        />

        {/* Geometric crown / horn antennae */}
        <polygon points="36,34 26,10 48,25" fill="#141824" stroke={coreColor} strokeWidth="2" />
        <polygon points="84,34 94,10 72,25" fill="#141824" stroke={coreColor} strokeWidth="2" />
        <polygon points="60,12 52,27 68,27" fill={coreColor} />

        {/* Octagonal cyber AI mask head */}
        <polygon
          points="32,30 88,30 100,52 92,88 60,104 28,88 20,52"
          fill="url(#aiBodyGrad)"
          stroke={coreColor}
          strokeWidth="2.8"
        />

        {/* Inner white cyber visor panel */}
        <polygon
          points="35,44 85,44 90,62 60,72 30,62"
          fill="#f8fafc"
          opacity={isDefeated ? 0.35 : 0.96}
        />

        {/* Creepy asymmetrical polygonal AI eyes */}
        {isDefeated ? (
          <>
            <path d="M40,51 L51,61 M51,51 L40,61" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M69,51 L80,61 M80,51 L69,61" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" />
          </>
        ) : (
          <>
            <polygon
              points={isPanic ? '37,50 53,53 45,63' : '37,52 54,50 48,62'}
              fill="#11131b"
            />
            <polygon
              points={isPanic ? '83,50 67,53 75,63' : '83,52 66,50 72,62'}
              fill="#11131b"
            />
            {/* Glowing magenta/red digital pupils */}
            <circle cx="46" cy="56" r={isPanic ? '3.4' : '2.6'} fill={coreColor} />
            <circle cx="74" cy="56" r={isPanic ? '3.4' : '2.6'} fill={coreColor} />
          </>
        )}

        {/* Jagged waveform mouth / digital grin */}
        {isPanic ? (
          <path
            d="M42,84 L48,77 L54,85 L60,76 L66,85 L72,77 L78,84"
            fill="none"
            stroke="#06b6d4"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        ) : isDefeated ? (
          <path
            d="M46,85 L74,85"
            stroke="#94a3b8"
            strokeWidth="2.6"
            strokeDasharray="4 3"
          />
        ) : (
          <path
            d="M38,79 L46,86 L53,79 L60,88 L67,79 L74,86 L82,79"
            fill="none"
            stroke={accentColor}
            strokeWidth="3"
            strokeLinejoin="round"
          />
        )}

        {/* Subtle glitch scanline across visor */}
        <line
          x1="24"
          y1="57"
          x2="96"
          y2="57"
          stroke={coreColor}
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />
      </svg>

      {/* AI Status micro-tag */}
      <div
        className={`absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm px-1.5 py-[1px] font-mono text-[9px] font-bold tracking-wider text-white shadow ${
          isTriumph
            ? 'bg-red-600'
            : isDefeated
              ? 'bg-slate-500'
              : isPanic
                ? 'bg-cyan-600'
                : 'bg-[#e62e8a]'
        }`}
      >
        {isDefeated ? 'OFFLINE' : isPanic ? 'ALERT!!' : 'ROGUE AI'}
      </div>
    </div>
  );
};
