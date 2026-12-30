import React from 'react';

export const GiantEnterImpact: React.FC = () => {
  return (
    <div
      role="status"
      aria-live="assertive"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden pointer-events-none"
    >
      {/* Expanding Shockwave Rings */}
      <div className="absolute h-64 w-64 rounded-full border-[10px] border-[#e62e8a] animate-shockwave" />
      <div
        className="absolute h-52 w-52 rounded-full border-[6px] border-cyan-400 animate-shockwave"
        style={{ animationDelay: '70ms' }}
      />
      <div
        className="absolute h-44 w-44 rounded-full border-[8px] border-white animate-shockwave"
        style={{ animationDelay: '120ms' }}
      />

      {/* Giant 3D Mechanical ENTER Key Slamming Down Center-Screen */}
      <div className="relative z-10 animate-enter-slam flex flex-col items-center">
        <div
          className="relative w-[290px] sm:w-[440px] rounded-2xl border-4 border-white bg-gradient-to-b from-[#ff52a8] via-[#e62e8a] to-[#b51768] px-8 py-8 sm:py-10 text-center text-white"
          style={{
            boxShadow:
              '0 18px 0 #700b3f, 0 28px 60px rgba(230, 46, 138, 0.72), inset 0 4px 0 rgba(255,255,255,0.65)',
          }}
        >
          <div className="font-mono text-xs sm:text-sm font-bold tracking-[0.35em] text-pink-100/95 mb-1">
            OVERRIDE TRANSMITTED
          </div>
          <div className="flex items-center justify-center gap-3 font-timer text-6xl sm:text-8xl font-black tracking-[0.12em] drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)]">
            <span>ENTER</span>
            <span className="text-5xl sm:text-7xl">↵</span>
          </div>
          <div className="mt-2 text-base sm:text-xl font-black tracking-[0.14em] text-white drop-shadow">
            よろしくおねがいしまーす！！
          </div>
        </div>
      </div>

      {/* Intense Full-Screen Pure White Flash */}
      <div className="fixed inset-0 z-20 bg-white animate-white-flash" />
    </div>
  );
};
