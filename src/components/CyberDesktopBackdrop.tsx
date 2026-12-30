import React from 'react';

const LEFT_LOG_LINES = [
  '0x7F8A [OZ.CORE] SATELLITE ARAWASHI ORBIT LOCK',
  '0x7F8B [GPS.JP ] TARGET VECTOR: 36.4018N 138.2491E',
  '0x7F8C [CRYPTO ] RSA-2048 KEY STREAM ACTIVE',
  '0x7F8D [NODE.09] FIREWALL BREACH DETECTED',
  '0x7F8E [DEFENSE] COUNTER-CALCULATION STANDBY',
  '0x7F8F [UPLINK ] VOICE AUTH CHANNEL: JA-JP',
  '0x7F90 [NET.OZ ] PACKET LOSS 0.002% // SYNC OK',
  '0x7F91 [ORBIT  ] RE-ENTRY TRAJECTORY CRITICAL',
  '0x7F92 [KERNEL ] THREAD_PRIORITY = REALTIME',
  '0x7F93 [AUTH   ] PASSCODE BUFFER READY',
  '0x7F94 [OZ.SYS ] GLOBAL ACCOUNTS CONNECTED: 1.5B',
  '0x7F95 [SIGNAL ] TELEMETRY STREAMING 60Hz',
];

const RIGHT_METRIC_BARS = [74, 88, 62, 95, 48, 82, 91, 67, 79, 96, 54, 85];

interface CyberDesktopBackdropProps {
  dangerMode?: boolean;
}

export const CyberDesktopBackdrop: React.FC<CyberDesktopBackdropProps> = ({
  dangerMode = false,
}) => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Classic Deep Blue OS Desktop Gradient */}
      <div
        className={`absolute inset-0 transition-colors duration-500 ${
          dangerMode
            ? 'bg-gradient-to-br from-[#2b0f1b] via-[#1c1026] to-[#110814]'
            : 'bg-gradient-to-br from-[#1b2e52] via-[#152440] to-[#0f192d]'
        }`}
      />

      {/* Subtle cyber grid overlay */}
      <div
        className="absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(160,196,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(160,196,255,0.22) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* LEFT SIDE OS WINDOWS (Desktop / Tablet) */}
      <div className="hidden lg:block absolute top-3 left-3 w-72 opacity-55">
        {/* Background Terminal / Table Window */}
        <div className="rounded-sm border border-slate-300/60 bg-[#edf1f7]/90 shadow-lg overflow-hidden">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#2c4b82] to-[#4a70b0] px-2 py-0.5 text-[10px] font-mono text-white">
            <span>OZ_TELEMETRY_LOG.SYS</span>
            <span className="opacity-80">_ □ ×</span>
          </div>
          <div className="h-56 overflow-hidden bg-white/90 p-2 font-mono text-[9px] leading-4 text-slate-600">
            <div className="animate-log-scroll space-y-0.5">
              {[...LEFT_LOG_LINES, ...LEFT_LOG_LINES].map((line, i) => (
                <div key={i} className="truncate">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Lower-left white/red alert window mirroring reference screenshot */}
        <div className="mt-3 ml-5 w-48 rounded-sm border border-slate-400/70 bg-white/90 shadow-md overflow-hidden">
          <div className="flex items-center justify-between bg-[#d7dfec] px-2 py-0.5 text-[9px] font-mono font-bold text-slate-700">
            <span>SECURITY_ALERT</span>
            <span>×</span>
          </div>
          <div className="p-2.5 flex flex-col items-center gap-1.5 text-center">
            <div className="h-7 w-14 rounded-sm bg-[#dc2626] flex items-center justify-center text-[9px] font-mono font-bold tracking-wider text-white shadow-sm">
              WARN
            </div>
            <div className="w-full space-y-1">
              <div className="h-1.5 w-full rounded bg-slate-300" />
              <div className="h-1.5 w-4/5 mx-auto rounded bg-slate-200" />
              <div className="h-1.5 w-3/5 mx-auto rounded bg-slate-200" />
            </div>
            <div className="text-[8px] font-mono text-slate-500">
              ORBIT OVERRIDE REQUIRED
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT SIDE OS WINDOWS (Desktop / Tablet) */}
      <div className="hidden lg:block absolute top-3 right-3 w-72 opacity-50">
        {/* System Monitor Window */}
        <div className="rounded-sm border border-slate-400/50 bg-[#1a2234]/90 shadow-lg overflow-hidden text-slate-200">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#344970] to-[#56336e] px-2 py-0.5 text-[10px] font-mono">
            <span>OZ_NODE_MONITOR</span>
            <span>LIVE</span>
          </div>
          <div className="p-2.5 space-y-2.5 font-mono text-[9px]">
            <div className="flex justify-between text-slate-300">
              <span>CPU_CORE_CLUSTER</span>
              <span className="text-[#ff4fa3]">98.4%</span>
            </div>
            <div className="grid grid-cols-12 items-end gap-1 h-16 bg-[#0f1624] p-1.5 rounded-sm border border-slate-700/80">
              {RIGHT_METRIC_BARS.map((h, i) => (
                <div
                  key={i}
                  className="w-full rounded-t-[1px]"
                  style={{
                    height: `${h}%`,
                    background:
                      i % 3 === 0
                        ? 'linear-gradient(to top, #e62e8a, #ff79bc)'
                        : 'linear-gradient(to top, #2563eb, #38bdf8)',
                  }}
                />
              ))}
            </div>
            <div className="space-y-1 text-[8px] text-emerald-300/80">
              <div>&gt; SAT_ID: ARAWASHI-01</div>
              <div>&gt; IMPACT_ZONE: JPN-HONSHU</div>
              <div>&gt; OVERRIDE_KEY: ENTER + VOICE</div>
              <div className="text-[#ff79bc]">&gt; AI_INTERFERENCE: CRITICAL</div>
            </div>
          </div>
        </div>

        {/* Secondary Hex Dump Window */}
        <div className="mt-3 rounded-sm border border-slate-400/40 bg-[#11192a]/90 p-2 font-mono text-[8px] leading-3.5 text-cyan-200/70 shadow-lg">
          <div className="mb-1 border-b border-slate-700 pb-0.5 text-slate-400">
            PACKET_BUFFER // 0x00FF1A
          </div>
          <div>A9 4C 10 FF 8E 22 04 D1 77 3A 90 1B</div>
          <div>44 82 E1 09 6F 51 BC 2E 11 9A 03 F0</div>
          <div>D8 14 7C 33 A0 6B 21 9E 55 0C 48 E2</div>
          <div>01 FF 93 2A 7D 4E 88 15 C3 60 B4 19</div>
          <div className="text-[#ff6bb5]">E6 2E 8A 00 4F 5A 2D 4A 50 4E 21 21</div>
        </div>
      </div>

      {/* BOTTOM OS TASKBAR */}
      <div className="hidden sm:flex fixed bottom-0 left-0 right-0 h-8 items-center justify-between border-t border-slate-400/40 bg-gradient-to-b from-[#25457a] via-[#1b3460] to-[#132547] px-2 text-[11px] font-mono text-white/85 shadow-inner">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-cyan-300 via-blue-500 to-indigo-700 text-[9px] font-black shadow">
            OZ
          </span>
          <span className="rounded-sm bg-white/20 px-2 py-0.5 text-[10px] font-semibold border border-white/20">
            OZ_COUNTDOWN_JPN.EXE
          </span>
          <span className="hidden md:inline rounded-sm bg-white/10 px-2 py-0.5 text-[10px] text-white/70">
            VOICE_UPLINK
          </span>
          <span className="hidden md:inline rounded-sm bg-white/10 px-2 py-0.5 text-[10px] text-white/70">
            SATELLITE_CTRL
          </span>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-blue-100/80">
          <span>OZ-NET: ONLINE</span>
          <span className="rounded-sm bg-black/25 px-2 py-0.5">JPN / JST</span>
        </div>
      </div>
    </div>
  );
};
