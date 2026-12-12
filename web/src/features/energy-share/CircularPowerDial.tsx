import { useCallback, useRef, useState } from 'react';
import { Zap } from 'lucide-react';

function clampSliderValue(val: number, min: number, max: number, step: number): number {
  const safeMax = Math.max(min, max);
  const clamped = Math.max(min, Math.min(safeMax, val));
  const snapped = min + Math.round((clamped - min) / step) * step;
  const decimals = (step.toString().split('.')[1] ?? '').length;
  return Number(Math.max(min, Math.min(safeMax, snapped)).toFixed(decimals));
}

interface CircularPowerDialProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  size?: number;
  thickness?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}

export function CircularPowerDial({
  value,
  min,
  max,
  step = 0.1,
  size = 132,
  thickness = 10,
  disabled = false,
  onChange,
}: CircularPowerDialProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const safeMax = Math.max(min, max);
  const clamped = clampSliderValue(value, min, safeMax, step);
  const span = safeMax - min;
  const ratio = span > 0 ? Math.max(0, Math.min(1, (clamped - min) / span)) : 0;

  const center = size / 2;
  const thumbRadius = thickness * 0.72;
  const radius = center - Math.max(thickness, thumbRadius) - 4;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  // Start at 12 o'clock (-90 deg), clockwise
  const angleRad = (ratio * 360 - 90) * (Math.PI / 180);
  const thumbX = center + radius * Math.cos(angleRad);
  const thumbY = center + radius * Math.sin(angleRad);

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (disabled || !svgRef.current || span <= 0) return;
      const rect = svgRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      if (deg < 0) deg += 360;
      const nextRatio = Math.max(0, Math.min(1, deg / 360));
      const rawVal = min + nextRatio * span;
      onChange(clampSliderValue(rawVal, min, safeMax, step));
    },
    [disabled, min, safeMax, span, step, onChange]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || disabled) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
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
      onChange(clampSliderValue(clamped + step, min, safeMax, step));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(clampSliderValue(clamped - step, min, safeMax, step));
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
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label="Power to share in kW"
      aria-valuemin={min}
      aria-valuemax={safeMax}
      aria-valuenow={clamped}
      aria-disabled={disabled}
      onKeyDown={handleKeyDown}
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center rounded-full select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90 shrink-0 ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <svg
        ref={svgRef}
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="touch-none block"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="rgba(255, 255, 255, 0.14)"
          strokeWidth={thickness}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#ffffff"
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${center} ${center})`}
        />
        <circle
          cx={thumbX}
          cy={thumbY}
          r={thumbRadius}
          fill="#ffffff"
          stroke="rgba(0, 0, 0, 0.25)"
          strokeWidth={1.5}
        />
      </svg>

      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <span className="inline-flex items-center justify-center gap-1 text-[16px] font-semibold text-white tabular-nums select-none">
          <Zap className="w-4 h-4 text-neutral-300" />
          <span>{clamped.toFixed(1)}</span>
          <span className="text-[12px] font-medium text-neutral-400">kW</span>
        </span>
      </div>
    </div>
  );
}
