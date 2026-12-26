import type { PowerKind } from '../game/Game';

const INK = '#1d1326';

/** Aanappindam – the "coin". */
export function DungIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <ellipse cx="20" cy="31" rx="15" ry="6.5" fill="#6b4f1d" stroke={INK} strokeWidth="2.5" />
      <ellipse cx="12.5" cy="25" rx="8.5" ry="7.5" fill="#8f6d2c" stroke={INK} strokeWidth="2.5" />
      <ellipse cx="27.5" cy="25" rx="8.5" ry="7.5" fill="#846429" stroke={INK} strokeWidth="2.5" />
      <ellipse cx="20" cy="15.5" rx="9.5" ry="8.5" fill="#a07d37" stroke={INK} strokeWidth="2.5" />
      <ellipse cx="16.5" cy="12.5" rx="3.2" ry="2" fill="#e2c476" />
      <path d="M28 8l5-5M8 17l-5-3" stroke="#e9cc6a" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function PowerIcon({ kind, className = '' }: { kind: PowerKind; className?: string }) {
  if (kind === 'thotti')
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <path d="M7 36L25 11" stroke={INK} strokeWidth="8" strokeLinecap="round" />
        <path d="M25 11l4.5-7M25 11c7-3 12 2 10.5 8-1 4-4.5 5-7 3.5" fill="none" stroke={INK} strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7 36L25 11" stroke="#a86a30" strokeWidth="4" strokeLinecap="round" />
        <path d="M25 11l4.5-7M25 11c7-3 12 2 10.5 8-1 4-4.5 5-7 3.5" fill="none" stroke="#e6edf5" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M13 28l3 2" stroke="#ffdc55" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  if (kind === 'kuda')
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <path d="M20 16v21" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <path d="M20 16v21" stroke="#d9d9e6" strokeWidth="2" strokeLinecap="round" />
        <path d="M3 19C5 8 13 4 20 4s15 4 17 15z" fill="#ff3fa4" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M3 19h34v4H3z" fill="#ffdc55" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M6 25v3M11 25v3M16 25v3M24 25v3M29 25v3M34 25v3" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="20" cy="4" r="2.6" fill="#ffdc55" stroke={INK} strokeWidth="2" />
        <circle cx="12" cy="13" r="1.5" fill="#ffdc55" />
        <circle cx="20" cy="11" r="1.5" fill="#ffdc55" />
        <circle cx="28" cy="13" r="1.5" fill="#ffdc55" />
      </svg>
    );
  if (kind === 'netti')
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <path d="M7 6c4-4 22-4 26 0l-7 24c-1.5 6-10.500 6-12 0z" fill="#d21f30" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M10.500 8c3-2.500 16-2.500 19 0l-6 20c-1 4-6 4-7 0z" fill="#f5b21c" />
        <circle cx="20" cy="13" r="4" fill="#ffe680" stroke="#c98a10" strokeWidth="1.2" />
        <circle cx="14" cy="11" r="1.8" fill="#ffe680" />
        <circle cx="26" cy="11" r="1.8" fill="#ffe680" />
        <circle cx="16.500" cy="20" r="1.8" fill="#ffe680" />
        <circle cx="23.500" cy="20" r="1.8" fill="#ffe680" />
        <circle cx="20" cy="26" r="1.8" fill="#ffe680" />
        <path d="M20 34v4" stroke="#d21f30" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M8 12v17c0 3 5.500 5.500 12 5.500S32 32 32 29V12z" fill="#b5682c" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M12 15v17M17 16v18M23 16v18M28 15v17" stroke="#ffdc55" strokeWidth="1.8" />
      <ellipse cx="20" cy="12" rx="12" ry="5.500" fill="#fff3d6" stroke={INK} strokeWidth="2.5" />
      <path d="M22 11L34 2M17 11L6 3" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M22 11L34 2M17 11L6 3" stroke="#f2d6a2" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function SpeakerIcon({ muted, className = '' }: { muted: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" fill={INK} />
      {muted ? <path d="M16 9.500l5 5M21 9.500l-5 5" /> : <path d="M15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11" />}
    </svg>
  );
}

export function TrophyIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M7 3h10v6a5 5 0 01-10 0zM10.500 14h3v4h-3zM7.500 18h9v3h-9z" fill="#ffd21f" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 5H3.500c0 3 1.500 5 4 5M17 5h3.500c0 3-1.500 5-4 5" fill="none" stroke="#ffd21f" strokeWidth="1.8" />
    </svg>
  );
}
