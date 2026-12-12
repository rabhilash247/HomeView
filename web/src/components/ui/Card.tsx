import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  variant?: 'panel' | 'card' | 'surface';
  className?: string;
}

export function Card({ children, variant = 'panel', className = '' }: CardProps) {
  const base =
    variant === 'surface'
      ? 'bg-[#18191b] border border-white/[0.08]'
      : variant === 'card'
        ? 'glass-card'
        : 'glass-panel';

  return <div className={`${base} rounded-2xl ${className}`}>{children}</div>;
}
