import type { ReactNode } from 'react';

export type StatAccent = 'solar' | 'battery' | 'home' | 'sent' | 'purple' | 'grid';

interface GlassStatCardProps {
  label: string;
  value: string;
  unit?: string;
  caption?: string;
  ratio: number;
  accent: StatAccent;
  icon: ReactNode;
  badge?: string;
}

export function GlassStatCard({
  label,
  value,
  unit,
  caption,
  ratio,
  accent,
  icon,
  badge,
}: GlassStatCardProps) {
  const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));

  return (
    <div className="hv-glass-stat-card" data-accent={accent}>
      <div className="hv-glass-stat-header">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="hv-glass-stat-label truncate">{label}</span>
          {badge && (
            <span className="px-1.5 py-0.5 text-[10px] font-medium rounded-full bg-white/10 text-white/70">
              {badge}
            </span>
          )}
        </div>
        <span className="hv-glass-stat-icon">{icon}</span>
      </div>

      <div className="hv-glass-stat-body">
        <div className="hv-glass-stat-metric-row">
          <div className="hv-glass-stat-value-group">
            <span className="hv-glass-stat-value">{value}</span>
            {unit && <span className="hv-glass-stat-unit">{unit}</span>}
          </div>
          <div className="hv-glass-stat-bar-track" aria-hidden="true">
            <div className="hv-glass-stat-bar-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
        {caption && <span className="hv-glass-stat-caption">{caption}</span>}
      </div>
    </div>
  );
}
