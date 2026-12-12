import type { ReactNode } from 'react';

export type PillTone = 'green' | 'amber' | 'red' | 'teal' | 'blue' | 'neutral';

interface PillProps {
  children: ReactNode;
  tone?: PillTone;
  dot?: boolean;
  className?: string;
}

const TONE_STYLES: Record<PillTone, string> = {
  green: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  red: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  teal: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  blue: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  neutral: 'bg-white/[0.06] text-neutral-400 border-white/10',
};

const DOT_STYLES: Record<PillTone, string> = {
  green: 'bg-emerald-400',
  amber: 'bg-amber-400',
  red: 'bg-rose-400',
  teal: 'bg-teal-400',
  blue: 'bg-sky-400',
  neutral: 'bg-neutral-500',
};

export function Pill({ children, tone = 'neutral', dot = false, className = '' }: PillProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${TONE_STYLES[tone]} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${DOT_STYLES[tone]}`} />}
      {children}
    </span>
  );
}
