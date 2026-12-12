import { useCallback, useRef, useState } from 'react';

function clampSliderValue(val: number, min: number, max: number, step: number): number {
  const safeMax = Math.max(min, max);
  const clamped = Math.max(min, Math.min(safeMax, val));
  const snapped = min + Math.round((clamped - min) / step) * step;
  const decimals = (step.toString().split('.')[1] ?? '').length;
  return Number(Math.max(min, Math.min(safeMax, snapped)).toFixed(decimals));
}

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  ariaLabel: string;
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  disabled = false,
  ariaLabel,
}: SliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const safeMax = Math.max(min, max);
  const current = clampSliderValue(value, min, safeMax, step);
  const span = safeMax - min;
  const pct = span > 0 ? Math.max(0, Math.min(100, ((current - min) / span) * 100)) : 0;

  const updateFromClientX = useCallback(
    (clientX: number) => {
      if (disabled || !trackRef.current || span <= 0) return;
      const rect = trackRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const next = clampSliderValue(min + ratio * span, min, safeMax, step);
      onChange(next);
    },
    [disabled, min, safeMax, span, step, onChange]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || disabled) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(clampSliderValue(current + step, min, safeMax, step));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(clampSliderValue(current - step, min, safeMax, step));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(safeMax);
    }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={safeMax}
      aria-valuenow={current}
      aria-disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`relative flex items-center w-full min-h-[36px] touch-none select-none focus:outline-none group ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <div className="relative h-1 w-full rounded-full bg-white/15 overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-white"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div
        aria-hidden="true"
        style={{ left: `${pct}%` }}
        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-shadow group-hover:ring-4 group-hover:ring-white/15 group-focus-visible:ring-4 group-focus-visible:ring-white/30"
      />
    </div>
  );
}
