import { forwardRef } from 'react';
export type Mood = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

const BARS = [10, 18, 30, 44, 30, 18, 10];

export const Robot = forwardRef<SVGSVGElement, { mood: Mood }>(({ mood }, ref) => (
  <svg ref={ref} className={`robot ${mood}`} viewBox="0 0 320 300" role="img" aria-label={`Fluently assistant, ${mood}`}>
    <defs>
      <radialGradient id="shell" cx="38%" cy="28%" r="80%"><stop offset="0" stopColor="#fff" /><stop offset=".65" stopColor="#eef5f4" /><stop offset="1" stopColor="#b9cccb" /></radialGradient>
      <linearGradient id="mint" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4ff0b7" /><stop offset="1" stopColor="#0a8f66" /></linearGradient>
      <radialGradient id="visor" cx="50%" cy="30%" r="80%"><stop offset="0" stopColor="#173a38" /><stop offset="1" stopColor="#04100f" /></radialGradient>
      <radialGradient id="glow"><stop offset="0" stopColor="#3ff0b0" stopOpacity=".55" /><stop offset="1" stopColor="#3ff0b0" stopOpacity="0" /></radialGradient>
    </defs>
    <ellipse cx="160" cy="268" rx="120" ry="28" fill="url(#glow)" />
    <ellipse cx="160" cy="266" rx="72" ry="13" fill="#2f4f4d" />
    <ellipse cx="160" cy="260" rx="62" ry="10" fill="#e9fff6" stroke="#35e0a5" strokeWidth="3" />
    <g className="float">
      <ellipse className="ring" cx="160" cy="140" rx="146" ry="40" transform="rotate(-14 160 140)" />
      <path d="M70 110 C70 34 160 18 222 34" fill="none" stroke="url(#mint)" strokeWidth="12" strokeLinecap="round" />
      <ellipse cx="160" cy="138" rx="103" ry="98" fill="url(#shell)" />
      <rect x="86" y="88" width="148" height="108" rx="52" fill="url(#visor)" />
      {[52, 268].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="142" rx="20" ry="36" fill="url(#mint)" />
          <ellipse cx={x} cy="142" rx="10" ry="23" fill="#0d2e2a" />
        </g>
      ))}
      <g className={`eyes ${mood}`} fill="none" stroke="#6bffc8" strokeWidth="9" strokeLinecap="round">
        {mood === 'error'
          ? <><path d="M116 128l24 8" /><path d="M180 140l24-14" /></>
          : mood === 'listening' || mood === 'thinking'
            ? <><ellipse cx="128" cy="130" rx="11" ry="15" fill="#6bffc8" /><ellipse cx="192" cy="130" rx="11" ry="15" fill="#6bffc8" /></>
            : <><path d="M113 136q15-22 30 0" /><path d="M177 136q15-22 30 0" /></>}
      </g>
      {mood !== 'error' && mood !== 'speaking' && (
        <g className={`eye-glints ${mood}`} fill="#06251f">
          <ellipse cx={mood === 'thinking' ? 132 : mood === 'listening' ? 125 : 128} cy={mood === 'thinking' ? 129 : 132} rx="3.8" ry="5.5" />
          <ellipse cx={mood === 'thinking' ? 196 : mood === 'listening' ? 189 : 192} cy={mood === 'thinking' ? 129 : 132} rx="3.8" ry="5.5" />
        </g>
      )}
      <g className="mouth" fill="#6bffc8">
        {BARS.map((h, i) => (
          <rect key={i} x={126 + i * 10.5} y={166 - h / 2} width="5" height={h} rx="2.5"
            style={{ animationDelay: `${i * -0.11}s`, ['--w' as string]: h / 44 }} />
        ))}
      </g>
    </g>
  </svg>
));

export const Logo = () => (
  <span className="logo">
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
      {[8, 16, 28, 20, 10].map((h, i) => <rect key={i} x={2 + i * 6} y={16 - h / 2} width="4" height={h} rx="2" fill="#0fb981" />)}
    </svg>
    Fluently
  </span>
);
