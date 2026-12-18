import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownLeft, Clock } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Slider } from '@/components/ui/Slider';
import { estimateAskSavings, getPriceBounds } from '@/lib/energyMath';
import { formatDurationLabel, formatIstTime } from '@/lib/formatters';
import type { NeighbourRow } from '@/features/home-flow/useHomeFlow';

interface AskEnergyCardProps {
  homeId: string | undefined;
  neighbours: NeighbourRow[];
  solarKw: number;
  homeKw: number;
  walletAvailablePaise?: number | null;
  walletIsSandbox?: boolean;
  onAskEnergy: (payload: {
    target_home_id: string;
    counterparty_label: string;
    direction: 'outgoing';
    kw: number;
    duration_min: number;
    start_at: string;
    price_per_kwh: number;
    note: string;
    saved_rs: number;
  }) => void;
}

export function AskEnergyCard({
  homeId,
  neighbours,
  solarKw,
  homeKw,
  walletAvailablePaise = null,
  walletIsSandbox = true,
  onAskEnergy,
}: AskEnergyCardProps) {
  const navigate = useNavigate();
  const bounds = getPriceBounds();
  const [target, setTarget] = useState('Anyone nearby');
  const [kw, setKw] = useState(1.0);
  const [when, setWhen] = useState<'now' | 'in_1h' | 'evening' | 'custom'>('now');
  const [durationMin, setDurationMin] = useState(60);
  const [price, setPrice] = useState(bounds.fair);
  const [showPriceSlider, setShowPriceSlider] = useState(false);
  const [note, setNote] = useState('');

  const { payRs, saveRs } = estimateAskSavings(kw, durationMin, price);
  const estimatedCostPaise = Math.round(payRs * 100);
  const insufficientWallet =
    walletAvailablePaise !== null && walletAvailablePaise < estimatedCostPaise;
  const startDate = new Date(
    Date.now() + (when === 'in_1h' ? 3_600_000 : when === 'evening' ? 7_200_000 : 0)
  );
  const endDate = new Date(startDate.getTime() + durationMin * 60_000);

  const handleSubmit = () => {
    onAskEnergy({
      target_home_id: homeId ?? 'local',
      counterparty_label: target,
      direction: 'outgoing',
      kw,
      duration_min: durationMin,
      start_at: startDate.toISOString(),
      price_per_kwh: price,
      note: note.trim(),
      saved_rs: Number(saveRs.toFixed(2)),
    });
    setNote('');
  };

  return (
    <Card variant="card" className="p-5 md:p-6 flex flex-col gap-5 border border-white/10">
      <div className="flex items-center gap-3">
        <span className="w-9 h-9 rounded-full bg-amber-500/15 text-[#fb923c] flex items-center justify-center">
          <ArrowDownLeft className="w-4 h-4" />
        </span>
        <div>
          <h2 className="text-[16px] font-semibold text-white">Need energy instead?</h2>
          <p className="text-xs text-neutral-400">Ask a neighbour who has extra power.</p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold text-neutral-200">Who to ask</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTarget('Anyone nearby')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
              target === 'Anyone nearby'
                ? 'bg-white/15 border-white/60 text-white'
                : 'bg-white/[0.03] border-white/10 text-neutral-300'
            }`}
          >
            Anyone nearby
          </button>
          {neighbours.map((n) => {
            const label = `${n.display_name} (${n.house_label})`;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setTarget(label)}
                className={`px-3 py-1.5 rounded-full text-xs border inline-flex items-center gap-2 cursor-pointer ${
                  target === label
                    ? 'bg-white/15 border-white/60 text-white'
                    : 'bg-white/[0.03] border-white/10 text-neutral-300'
                }`}
              >
                <span>{n.display_name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    n.current_extra_kw > 0
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-white/5 text-neutral-500'
                  }`}
                >
                  {n.current_extra_kw > 0 ? `has ${n.current_extra_kw.toFixed(1)} kW` : 'no extra'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-neutral-200">How much do you need</p>
          <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-semibold text-white tabular-nums">
            {kw.toFixed(1)} kW
          </span>
        </div>
        <Slider value={kw} min={0.5} max={3.0} step={0.1} onChange={setKw} ariaLabel="Needed kW" />
        <div className="flex justify-between text-[11px] text-neutral-500">
          <span>0.5 kW</span>
          <span>3.0 kW</span>
        </div>
        <p className="text-[11px] text-neutral-400">
          You are using {homeKw.toFixed(1)} kW and making {solarKw.toFixed(1)} kW right now.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold text-neutral-200">When</p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['now', 'Now'],
              ['in_1h', 'In 1 hour'],
              ['evening', 'This evening (6 PM)'],
              ['custom', 'Custom'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setWhen(id)}
              className={`px-3.5 py-1.5 rounded-full text-xs border cursor-pointer ${
                when === id
                  ? 'bg-white/15 border-white/60 text-white'
                  : 'bg-white/[0.03] border-white/10 text-neutral-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-neutral-200">For how long</p>
          <span className="inline-flex items-center gap-1 text-[11px] text-neutral-400">
            <Clock className="w-3 h-3" /> until about {formatIstTime(endDate)}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {[30, 60, 120].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setDurationMin(m)}
              className={`px-3.5 py-1.5 rounded-full text-xs border cursor-pointer ${
                durationMin === m
                  ? 'bg-white/15 border-white/60 text-white'
                  : 'bg-white/[0.03] border-white/10 text-neutral-300'
              }`}
            >
              {formatDurationLabel(m)}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-neutral-300">
            You offer <strong className="text-white">Rs {price.toFixed(2)} per kWh</strong> (fair
            price)
          </span>
          <button
            type="button"
            onClick={() => setShowPriceSlider((v) => !v)}
            className="text-emerald-400 font-medium hover:underline cursor-pointer"
          >
            {showPriceSlider ? 'Done' : 'Change'}
          </button>
        </div>
        {showPriceSlider && (
          <Slider
            value={price}
            min={bounds.min}
            max={bounds.max}
            step={0.05}
            onChange={setPrice}
            ariaLabel="Offered price per kWh"
          />
        )}
      </div>

      <input
        value={note}
        maxLength={80}
        onChange={(e) => setNote(e.target.value)}
        placeholder="I need some power this evening"
        className="w-full h-10 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-neutral-500"
      />

      <div className="px-4 py-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-neutral-200">
        You will ask for <strong>{kw.toFixed(1)} kW</strong> from <strong>{target}</strong> for{' '}
        <strong>{formatDurationLabel(durationMin)}</strong> at{' '}
        <strong>Rs {price.toFixed(2)}</strong> per kWh. You could pay about{' '}
        <strong>Rs {payRs.toFixed(2)}</strong> and save about{' '}
        <strong className="text-emerald-400">Rs {saveRs.toFixed(2)}</strong> compared with the grid.
      </div>

      {solarKw >= homeKw && (
        <p className="text-[11px] text-neutral-400">
          Your solar covers your home right now, so you may not need this yet.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={insufficientWallet}
          onClick={handleSubmit}
          className="px-6 h-11 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Ask for energy
        </button>
        {insufficientWallet && (
          <div className="flex items-center gap-2 text-xs text-[#ffb020]">
            <span>Add money to ask for energy</span>
            <button
              type="button"
              onClick={() => navigate('/wallet')}
              className="underline text-white hover:text-neutral-200 font-medium cursor-pointer"
            >
              {walletIsSandbox ? 'Add money' : 'Open Wallet'}
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setTarget('Anyone nearby');
            setKw(1.0);
            setDurationMin(60);
            setPrice(bounds.fair);
            setNote('');
          }}
          className="px-4 h-11 text-xs text-neutral-400 hover:text-white cursor-pointer"
        >
          Clear
        </button>
      </div>
    </Card>
  );
}
