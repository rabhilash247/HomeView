import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MapPin, Zap } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

type HomeRow = Database['public']['Tables']['homes']['Row'];

const ZONE_BY_STATE: Record<string, { zone: string; lat: number; lng: number }> = {
  Karnataka: { zone: 'IN-KA', lat: 12.9716, lng: 77.5946 },
  Maharashtra: { zone: 'IN-MH', lat: 19.076, lng: 72.8777 },
  'Tamil Nadu': { zone: 'IN-TN', lat: 13.0827, lng: 80.2707 },
  Delhi: { zone: 'IN-DL', lat: 28.6139, lng: 77.209 },
  Gujarat: { zone: 'IN-GJ', lat: 23.0225, lng: 72.5714 },
  Telangana: { zone: 'IN-TG', lat: 17.385, lng: 78.4867 },
};

interface LocationSettingsSectionProps {
  home: HomeRow | null | undefined;
  carbonIntensity: number | null;
}

export function LocationSettingsSection({ home, carbonIntensity }: LocationSettingsSectionProps) {
  const queryClient = useQueryClient();

  const [residentName, setResidentName] = useState(home?.resident_name ?? '');
  const [homeName, setHomeName] = useState(home?.name ?? '');
  const [country, setCountry] = useState(home?.country ?? 'India');
  const [stateName, setStateName] = useState(home?.state ?? 'Karnataka');
  const [city, setCity] = useState(home?.city ?? '');
  const [area, setArea] = useState(home?.area ?? '');
  const [address, setAddress] = useState(home?.address ?? '');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!home) return;
    setResidentName(home.resident_name ?? '');
    setHomeName(home.name ?? '');
    setCountry(home.country ?? 'India');
    setStateName(home.state ?? 'Karnataka');
    setCity(home.city ?? '');
    setArea(home.area ?? '');
    setAddress(home.address ?? '');
  }, [home]);

  const saveHomeMutation = useMutation({
    mutationFn: async () => {
      if (!supabase || !home) return;
      const mapped = ZONE_BY_STATE[stateName] ?? {
        zone: home.grid_zone,
        lat: home.latitude,
        lng: home.longitude,
      };
      const { error } = await supabase
        .from('homes')
        .update({
          resident_name: residentName,
          name: homeName,
          country,
          state: stateName,
          city,
          area,
          address,
          grid_zone: mapped.zone,
          latitude: mapped.lat,
          longitude: mapped.lng,
        })
        .eq('id', home.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setSavedMsg('Home details saved.');
      queryClient.invalidateQueries({ queryKey: ['home'] });
      queryClient.invalidateQueries({ queryKey: ['grid-status'] });
    },
  });

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    saveHomeMutation.mutate();
  };

  const inputClass =
    'h-10 px-3.5 rounded-xl bg-[#121314] border border-white/[0.08] text-[13px] text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/25 transition-colors';
  const selectClass =
    'h-10 px-3.5 rounded-xl bg-[#121314] border border-white/[0.08] text-[13px] text-white focus:outline-none focus:border-white/25 transition-colors';

  return (
    <div className="flex flex-col gap-5 max-w-4xl">
      {/* Home details & location */}
      <Card variant="surface" className="p-6">
        <div className="flex items-start justify-between gap-3 mb-6">
          <div>
            <h2 className="text-[15px] font-semibold text-white">Home details &amp; location</h2>
            <p className="text-xs text-neutral-400 mt-1">
              Configure your home location, resident details, and local electricity grid connection.
            </p>
          </div>
          {home?.grid_zone && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-medium shrink-0">
              {home.country === 'India' && <span>🇮🇳</span>}
              <span>{home.grid_zone}</span>
            </span>
          )}
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
          <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
            Resident name
            <input
              value={residentName}
              onChange={(e) => setResidentName(e.target.value)}
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
            Home name
            <input
              value={homeName}
              onChange={(e) => setHomeName(e.target.value)}
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
            Country
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className={selectClass}
            >
              <option value="India">🇮🇳 India</option>
              <option value="United States">🇺🇸 United States</option>
              <option value="Germany">🇩🇪 Germany</option>
              <option value="United Kingdom">🇬🇧 United Kingdom</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
            State / Province
            <select
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              className={selectClass}
            >
              {Object.keys(ZONE_BY_STATE).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
            City / Region
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
            Colony / Area name
            <input
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className={inputClass}
            />
          </label>

          <label className="sm:col-span-2 flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
            Home address
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={inputClass}
            />
          </label>

          <div className="sm:col-span-2 flex items-center justify-between pt-4 mt-1 border-t border-white/[0.06]">
            <span className="text-xs text-neutral-400">
              {savedMsg ?? 'Changes update local grid emissions automatically.'}
            </span>
            <button
              type="submit"
              disabled={saveHomeMutation.isPending}
              className="px-5 py-2 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
            >
              Save details
            </button>
          </div>
        </form>
      </Card>

      {/* Grid-zone & carbon-intensity summary card */}
      <Card variant="surface" className="px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-base shrink-0">
            {home?.country === 'India' ? '🇮🇳' : <MapPin className="w-4 h-4 text-emerald-400" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">{home?.name ?? 'Home'}</span>
              {home?.resident_name && (
                <span className="px-2 py-0.5 rounded-full bg-white/[0.08] text-[11px] text-neutral-300">
                  {home.resident_name}
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-400 inline-flex items-center gap-1 mt-0.5">
              <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>
                {home ? `${home.city}, ${home.state}, ${home.country}` : 'Location not set'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-8">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-neutral-500">GRID ZONE</p>
            <p className="text-xs font-semibold text-white mt-0.5">
              {home ? `${home.state} (${home.grid_zone})` : '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-neutral-500">CARBON INTENSITY</p>
            <p className="text-xs font-semibold text-emerald-400 inline-flex items-center gap-1 tabular-nums mt-0.5">
              <Zap className="w-3.5 h-3.5" />
              {carbonIntensity !== null ? `${Math.round(carbonIntensity)} gCO₂/kWh` : 'Data unavailable'}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
