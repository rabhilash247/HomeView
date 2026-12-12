import type { ColonyFlow } from './types';

export function computePacketSpeed(kw: number, type: ColonyFlow['type']): number {
  if (type === 'pending') return 4;
  return Math.min(18, 6 + 2 * Math.max(0, kw));
}

export function computePacketSpacing(kw: number, type: ColonyFlow['type']): number {
  if (type === 'pending') return 8;
  return Math.max(3, 10 - 2 * Math.max(0, kw));
}

export function smoothKw(currentKw: number, targetKw: number, dtSeconds: number, tau = 1.0): number {
  if (dtSeconds <= 0) return currentKw;
  const alpha = 1 - Math.exp(-dtSeconds / Math.max(0.05, tau));
  return currentKw + (targetKw - currentKw) * alpha;
}

export interface AnimatedFlowState {
  flow: ColonyFlow;
  displayKw: number;
  opacity: number;
  phase: 'starting' | 'active' | 'ending';
  elapsedMs: number;
}

export const FADE_IN_MS = 400;
export const FADE_OUT_MS = 600;

export function stepAnimatedFlows(
  prevMap: Map<string, AnimatedFlowState>,
  nextFlows: ColonyFlow[],
  dtMs: number
): Map<string, AnimatedFlowState> {
  const nextIds = new Set(nextFlows.map((f) => f.id));
  const out = new Map<string, AnimatedFlowState>();
  const dtSec = dtMs / 1000;

  for (const flow of nextFlows) {
    const existing = prevMap.get(flow.id);
    if (!existing) {
      out.set(flow.id, {
        flow: { ...flow, status: 'starting' },
        displayKw: flow.kw,
        opacity: Math.min(1, dtMs / FADE_IN_MS),
        phase: dtMs >= FADE_IN_MS ? 'active' : 'starting',
        elapsedMs: dtMs,
      });
    } else {
      const nextOpacity =
        existing.phase === 'starting' || existing.phase === 'ending'
          ? Math.min(1, existing.opacity + dtMs / FADE_IN_MS)
          : 1;
      const phase: AnimatedFlowState['phase'] = nextOpacity >= 0.999 ? 'active' : 'starting';
      out.set(flow.id, {
        flow: { ...flow, status: phase },
        displayKw: smoothKw(existing.displayKw, flow.kw, dtSec, 1.0),
        opacity: nextOpacity,
        phase,
        elapsedMs: existing.elapsedMs + dtMs,
      });
    }
  }

  for (const [id, existing] of prevMap.entries()) {
    if (nextIds.has(id)) continue;
    const nextOpacity = Math.max(0, existing.opacity - dtMs / FADE_OUT_MS);
    if (nextOpacity > 0.01) {
      out.set(id, {
        ...existing,
        flow: { ...existing.flow, status: 'ending' },
        opacity: nextOpacity,
        phase: 'ending',
        elapsedMs: existing.elapsedMs + dtMs,
      });
    }
  }

  return out;
}
