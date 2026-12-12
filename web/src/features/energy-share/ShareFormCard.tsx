import { useState } from 'react';
import { Check, Clock, Sparkles, Star, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/Pill';
import { Slider } from '@/components/ui/Slider';
import { Tabs } from '@/components/ui/Tabs';
import { Toggle } from '@/components/ui/Toggle';
import { CircularPowerDial } from './CircularPowerDial';
import { estimateShareEarnings, getPriceBounds } from '@/lib/energyMath';
import { formatDurationLabel, formatIstTime } from '@/lib/formatters';
import type { AutoSharingRow, NeighbourRow } from '@/features/home-flow/useHomeFlow';
import type { ShareOfferRow, ShareRequestRow } from './useEnergyShare';

const DURATION_OPTIONS = [
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '1 hour', minutes: 60 },
  { label: '2 hours', minutes: 120 },
  { label: 'Sunset', minutes: 180 },
];

interface ShareFormCardProps {
  homeId: string | undefined;
  neighbours: NeighbourRow[];
  maxGiveableKw: number;
  offers: ShareOfferRow[];
  requests: ShareRequestRow[];
  settings: AutoSharingRow | null | undefined;
  onToggleFavourite: (id: string, next: boolean) => void;
  onCreateOffer: (payload: {
    home_id: string;
    counterparty_label: string;
    kw: number;
    duration_min: number;
    price_per_kwh: number;
    allow_battery: boolean;
    note: string;
  }) => void;
  onCancelOffer: (id: string) => void;
  onRespondRequest: (id: string, status: 'accepted' | 'cancelled') => void;
  onUpdateSettings: (patch: Partial<AutoSharingRow>) => void;
}

export function ShareFormCard({
  homeId,
  neighbours,
  maxGiveableKw,
  offers,
  requests,
  settings,
  onToggleFavourite,
  onCreateOffer,
  onCancelOffer,
  onRespondRequest,
  onUpdateSettings,
}: ShareFormCardProps) {
  const bounds = getPriceBounds();
  const [selectedRecipient, setSelectedRecipient] = useState<string>('Anyone nearby');
  const [kw, setKw] = useState(1.0);
  const [durationMin, setDurationMin] = useState(60);
  const [price, setPrice] = useState(bounds.fair);
  const [note, setNote] = useState('');
  const [allowBattery, setAllowBattery] = useState(false);
  const [boardTab, setBoardTab] = useState<'my_shares' | 'asked_me' | 'i_asked'>('my_shares');

  const estimate = estimateShareEarnings(kw, durationMin, price);
  const endTime = new Date(Date.now() + durationMin * 60_000);
  const incomingPending = requests.filter((r) => r.direction === 'incoming' && r.status === 'pending');
  const outgoingRequests = requests.filter((r) => r.direction === 'outgoing');

  const sortedNeighbours = [...neighbours].sort((a, b) => Number(b.is_favourite) - Number(a.is_favourite));

  const handleSubmit = () => {
    onCreateOffer({
      home_id: homeId ?? 'local',
      counterparty_label: selectedRecipient,
      kw,
      duration_min: durationMin,
      price_per_kwh: price,
      allow_battery: allowBattery,
      note: note.trim(),
    });
    setNote('');
  };

  return (
    <Card className="p-5 md:p-6 flex flex-col gap-6 border border-white/10">
      <div>
        <h2 className="text-[16px] font-semibold text-white">Share with a neighbour</h2>
        <p className="text-xs text-neutral-400 mt-0.5">
          Give energy to a neighbour, or ask for some when you need it.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Step 1: Who */}
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold text-neutral-200">1. Who</p>

          <button
            type="button"
            onClick={() => setSelectedRecipient('Anyone nearby')}
            className={`w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-left cursor-pointer ${
              selectedRecipient === 'Anyone nearby'
                ? 'border-white/70 bg-white/[0.06]'
                : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-neutral-200">
                <Users className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-semibold text-white">Anyone nearby</p>
                <p className="text-[11px] text-neutral-400">First neighbour who needs it</p>
              </div>
            </div>
            {selectedRecipient === 'Anyone nearby' && <Check className="w-4 h-4 text-white" />}
          </button>

          {sortedNeighbours.map((n) => {
            const label = `${n.display_name} (${n.house_label})`;
            const isSelected = selectedRecipient === label;
            return (
              <div
                key={n.id}
                onClick={() => setSelectedRecipient(label)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setSelectedRecipient(label)}
                className={`w-full px-3.5 py-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer ${
                  isSelected
                    ? 'border-white/70 bg-white/[0.06]'
                    : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-white/[0.07] text-xs font-semibold text-neutral-200 flex items-center justify-center shrink-0">
                    {n.display_name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{label}</p>
                    <p className="text-[10px] text-neutral-500">{n.distance_m}m away</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Pill tone={n.current_need_kw > 0 ? 'amber' : 'neutral'}>
                    {n.current_need_kw > 0 ? `needs ${n.current_need_kw.toFixed(1)} kW` : 'no need'}
                  </Pill>
                  <button
                    type="button"
                    aria-label={`Favourite ${n.display_name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavourite(n.id, !n.is_favourite);
                    }}
                    className="p-1.5 text-neutral-400 hover:text-amber-400 cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${n.is_favourite ? 'fill-amber-400 text-amber-400' : ''}`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Steps 2-5 */}
        <div className="flex flex-col gap-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-neutral-200">2. How much power</p>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-semibold text-white tabular-nums">
                {kw.toFixed(1)} kW
              </span>
            </div>
            <div className="flex items-center gap-5">
              <CircularPowerDial
                value={kw}
                min={0.5}
                max={Math.max(1.0, maxGiveableKw)}
                onChange={setKw}
              />
              <div className="text-xs text-neutral-400 leading-relaxed">
                <p>Range: 0.5 kW to {Math.max(0.5, maxGiveableKw).toFixed(1)} kW</p>
                <p className="mt-1">
                  You can give up to {Math.max(0.5, maxGiveableKw).toFixed(1)} kW right now (extra
                  solar plus battery above your reserve).
                </p>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-neutral-200">3. For how long</p>
              <span className="inline-flex items-center gap-1 text-[11px] text-neutral-400">
                <Clock className="w-3 h-3" /> until about {formatIstTime(endTime)}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setDurationMin(opt.minutes)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                    durationMin === opt.minutes
                      ? 'bg-white/15 border-white/60 text-white'
                      : 'bg-white/[0.03] border-white/10 text-neutral-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-neutral-200">4. Price</p>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-semibold text-white tabular-nums">
                Rs {price.toFixed(2)}
              </span>
            </div>
            <Slider
              value={price}
              min={bounds.min}
              max={bounds.max}
              step={0.05}
              onChange={setPrice}
              ariaLabel="Share price per kWh"
            />
            <div className="flex justify-between text-[11px] text-neutral-500 mt-1">
              <span>Rs {bounds.min.toFixed(2)}</span>
              <span>Rs {bounds.max.toFixed(2)}</span>
            </div>
            <p className="text-[11px] text-emerald-400 inline-flex items-center gap-1 mt-1.5">
              <Sparkles className="w-3 h-3" /> Fair price
            </p>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Fair price: your cost plus a small profit. Cheaper for your neighbour than the grid.
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold text-neutral-200 mb-1.5">5. Note (optional)</p>
            <input
              value={note}
              maxLength={80}
              onChange={(e) => setNote(e.target.value)}
              placeholder="I have extra solar this afternoon"
              className="w-full h-10 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-neutral-500"
            />
          </div>
        </div>
      </div>

      <label className="inline-flex items-center gap-2.5 text-xs text-neutral-300 cursor-pointer">
        <input
          type="checkbox"
          checked={allowBattery}
          onChange={(e) => setAllowBattery(e.target.checked)}
          className="w-4 h-4 rounded accent-[#2ee59d]"
        />
        Allow using my battery if solar dips (above my reserve)
      </label>

      <div className="px-4 py-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-neutral-200">
        You will share <strong>{kw.toFixed(1)} kW</strong> with <strong>{selectedRecipient}</strong>{' '}
        for <strong>{formatDurationLabel(durationMin)}</strong> at{' '}
        <strong>Rs {price.toFixed(2)}</strong> per kWh. About{' '}
        <strong className="text-emerald-400">Rs {estimate.earningsRs.toFixed(2)}</strong> after
        losses.
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleSubmit}
          className="px-6 h-11 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-semibold cursor-pointer"
        >
          Share now
        </button>
        <button
          type="button"
          onClick={() => {
            setSelectedRecipient('Anyone nearby');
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

      {/* Board */}
      <div className="pt-4 border-t border-white/[0.08] flex flex-col gap-3">
        <Tabs
          activeId={boardTab}
          onChange={setBoardTab}
          items={[
            { id: 'my_shares', label: 'My shares', badge: offers.length },
            { id: 'asked_me', label: 'Asked me', badge: incomingPending.length },
            { id: 'i_asked', label: 'I asked', badge: outgoingRequests.length },
          ]}
        />

        {boardTab === 'my_shares' && (
          <div className="flex flex-col gap-2">
            {offers.slice(0, 5).map((offer) => (
              <div
                key={offer.id}
                className="px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-semibold text-white">{offer.counterparty_label}</p>
                  <p className="text-[11px] text-neutral-400">
                    {offer.kw.toFixed(1)} kW for {formatDurationLabel(offer.duration_min)} · Rs{' '}
                    {offer.price_per_kwh.toFixed(2)}/kWh
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {offer.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => onCancelOffer(offer.id)}
                      className="text-[11px] text-neutral-400 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                  <Pill
                    tone={
                      offer.status === 'done' || offer.status === 'accepted'
                        ? 'green'
                        : offer.status === 'pending'
                          ? 'amber'
                          : 'neutral'
                    }
                  >
                    {offer.status.charAt(0).toUpperCase() + offer.status.slice(1)}
                  </Pill>
                </div>
              </div>
            ))}
            {offers.length === 0 && (
              <p className="text-xs text-neutral-500 py-4 text-center">No shares yet.</p>
            )}
          </div>
        )}

        {boardTab === 'asked_me' && (
          <div className="flex flex-col gap-2">
            {incomingPending.map((req) => (
              <div
                key={req.id}
                className="px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-semibold text-white">{req.counterparty_label}</p>
                  <p className="text-[11px] text-neutral-400">
                    {req.kw.toFixed(1)} kW for {formatDurationLabel(req.duration_min)} · Rs{' '}
                    {req.price_per_kwh.toFixed(2)}/kWh
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRespondRequest(req.id, 'cancelled')}
                    className="px-3 py-1 rounded-full bg-white/10 text-xs text-neutral-300 cursor-pointer"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    onClick={() => onRespondRequest(req.id, 'accepted')}
                    className="px-3 py-1 rounded-full bg-white text-black text-xs font-semibold cursor-pointer"
                  >
                    Accept
                  </button>
                </div>
              </div>
            ))}
            {incomingPending.length === 0 && (
              <p className="text-xs text-neutral-500 py-4 text-center">No pending neighbour requests.</p>
            )}
          </div>
        )}

        {boardTab === 'i_asked' && (
          <div className="flex flex-col gap-2">
            {outgoingRequests.map((req) => (
              <div
                key={req.id}
                className="px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-semibold text-white">{req.counterparty_label}</p>
                  <p className="text-[11px] text-neutral-400">
                    {req.kw.toFixed(1)} kW for {formatDurationLabel(req.duration_min)} · Rs{' '}
                    {req.price_per_kwh.toFixed(2)}/kWh
                  </p>
                </div>
                <Pill tone={req.status === 'accepted' || req.status === 'done' ? 'green' : 'amber'}>
                  {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                </Pill>
              </div>
            ))}
            {outgoingRequests.length === 0 && (
              <p className="text-xs text-neutral-500 py-4 text-center">You haven&apos;t asked for energy yet.</p>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.06]">
          <div>
            <p className="text-xs font-semibold text-white">Accept requests from favourites automatically</p>
            <p className="text-[11px] text-neutral-400">
              Off by default. Automatically accepts favourite requests within your limit and extra power.
            </p>
          </div>
          <Toggle
            checked={settings?.accept_favourites_automatically ?? false}
            onChange={(val) => onUpdateSettings({ accept_favourites_automatically: val })}
            tone="teal"
            ariaLabel="Accept requests from favourites automatically"
          />
        </div>
      </div>
    </Card>
  );
}
