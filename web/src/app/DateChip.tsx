import { useEffect, useState } from 'react';
import { Radio } from 'lucide-react';
import { formatIstDate, formatIstTime } from '@/lib/formatters';

export function DateChip() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      style={{
        background:
          'radial-gradient(120% 120% at 50% 0%, rgba(212, 169, 58, 0.12) 0%, rgba(20, 22, 24, 0.65) 100%)',
      }}
      className="glass-panel h-[46px] px-4 rounded-2xl flex flex-col justify-center items-center text-center select-none shadow-lg shrink-0 cursor-default min-w-[120px]"
    >
      <div className="text-[11px] font-medium text-neutral-400 leading-tight">
        {formatIstDate(now)}
      </div>
      <div className="flex items-center justify-center gap-1.5 text-[13px] font-semibold text-white leading-tight mt-0.5">
        <span className="tabular-nums font-mono">{formatIstTime(now)}</span>
        <span className="text-neutral-400 text-xs">IST</span>
        <Radio className="w-3.5 h-3.5 text-red-500 animate-pulse" />
      </div>
    </div>
  );
}
