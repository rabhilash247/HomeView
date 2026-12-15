import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Gauge, HelpCircle, Sun } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

type HomeRow = Database['public']['Tables']['homes']['Row'];

const INVERTER_BRANDS = ['GoodWe (SEMS)', 'SolarEdge', 'Enphase', 'Growatt', 'Generic inverter'];
const METER_TYPES = ['Generic smart meter (web address / API)', 'Shelly EM', 'Sense Home'];

interface HomeLinkSettingsSectionProps {
  home: HomeRow | null | undefined;
}

export function HomeLinkSettingsSection({ home }: HomeLinkSettingsSectionProps) {
  const queryClient = useQueryClient();

  const [invBrand, setInvBrand] = useState(INVERTER_BRANDS[0]!);
  const [invKey, setInvKey] = useState('');
  const [invSiteId, setInvSiteId] = useState('');
  const [showInvKey, setShowInvKey] = useState(false);

  const [meterType, setMeterType] = useState(METER_TYPES[0]!);
  const [meterUrl, setMeterUrl] = useState('');
  const [meterKey, setMeterKey] = useState('');
  const [showMeterKey, setShowMeterKey] = useState(false);

  const [consent, setConsent] = useState(false);
  const [connectFeedback, setConnectFeedback] = useState<string | null>(null);

  const connectionsQuery = useQuery({
    queryKey: ['device-connections', home?.id],
    enabled: Boolean(supabase && home?.id),
    queryFn: async () => {
      if (!supabase || !home?.id) return [];
      const { data, error } = await supabase
        .from('device_connections')
        .select('id, kind, brand, device_identifier, endpoint_url, status, last_synced_at')
        .eq('home_id', home.id);
      if (error) throw error;
      return data ?? [];
    },
  });

  const connectDeviceMutation = useMutation({
    mutationFn: async (kind: 'inverter' | 'meter') => {
      if (!supabase || !home) throw new Error('Connect Supabase first.');
      if (!consent) throw new Error('Please tick the consent checkbox below before connecting.');
      const key = kind === 'inverter' ? invKey.trim() : meterKey.trim();
      if (!key) throw new Error(`Please enter your ${kind === 'inverter' ? 'inverter' : 'smart meter'} access key.`);

      const payload =
        kind === 'inverter'
          ? {
              home_id: home.id,
              kind: 'inverter',
              brand: invBrand,
              device_identifier: invSiteId,
              access_key: key,
              consent_granted: true,
            }
          : {
              home_id: home.id,
              kind: 'meter',
              brand: meterType,
              endpoint_url: meterUrl,
              access_key: key,
              consent_granted: true,
            };

      const { data, error } = await supabase.functions.invoke('device-connect', { body: payload });
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, kind) => {
      if (kind === 'inverter') setInvKey('');
      if (kind === 'meter') setMeterKey('');
      setConnectFeedback(`${kind === 'inverter' ? 'Solar inverter' : 'Smart meter'} connected securely via Vault.`);
      queryClient.invalidateQueries({ queryKey: ['device-connections', home?.id] });
    },
    onError: (err) => {
      setConnectFeedback(err instanceof Error ? err.message : 'Unable to connect device.');
    },
  });

  const inverterConn = connectionsQuery.data?.find((c) => c.kind === 'inverter');
  const meterConn = connectionsQuery.data?.find((c) => c.kind === 'meter');

  const inputClass =
    'h-10 px-3.5 rounded-xl bg-[#121314] border border-white/[0.08] text-[13px] text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/25 transition-colors';
  const selectClass =
    'h-10 px-3.5 rounded-xl bg-[#121314] border border-white/[0.08] text-[13px] text-white focus:outline-none focus:border-white/25 transition-colors';

  return (
    <div className="flex flex-col gap-5 max-w-4xl">
      <Card variant="surface" className="p-6 flex flex-col gap-5">
        <div>
          <h2 className="text-[15px] font-semibold text-white">HomeLink</h2>
          <p className="text-xs text-neutral-400 mt-1">
            Add the access key from your solar inverter and smart meter to see your own live energy.
          </p>
        </div>

        {/* Solar inverter */}
        <div className="p-5 rounded-2xl bg-[#131416] border border-white/[0.06] flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
              <Sun className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h3 className="text-[13.5px] font-semibold text-white">Solar inverter</h3>
              <p className="text-[11.5px] text-neutral-400 mt-0.5">
                Rooftop solar production and home battery storage
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
              Brand
              <select
                value={invBrand}
                onChange={(e) => setInvBrand(e.target.value)}
                className={selectClass}
              >
                {INVERTER_BRANDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
              <span className="flex items-center justify-between gap-2">
                <span>Access key</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-normal text-emerald-400">
                  <HelpCircle className="w-3 h-3" /> Where do I find my key?
                </span>
              </span>
              <div className="relative">
                <input
                  type={showInvKey ? 'text' : 'password'}
                  value={invKey}
                  onChange={(e) => setInvKey(e.target.value)}
                  placeholder="Enter inverter access key"
                  className={`${inputClass} w-full pr-14`}
                />
                <button
                  type="button"
                  onClick={() => setShowInvKey((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11.5px] text-neutral-400 hover:text-white cursor-pointer"
                >
                  {showInvKey ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>

            <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
              Plant / site ID
              <input
                value={invSiteId}
                onChange={(e) => setInvSiteId(e.target.value)}
                placeholder="Enter plant / site id"
                className={inputClass}
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11.5px] text-neutral-400">
              {inverterConn?.status === 'connected'
                ? 'Connected. Reading live inverter output.'
                : 'Not connected. Showing estimated data.'}
            </span>
            <button
              type="button"
              onClick={() => connectDeviceMutation.mutate('inverter')}
              disabled={connectDeviceMutation.isPending}
              className="px-4 py-1.5 rounded-full bg-[#10b981] hover:bg-[#0ea572] text-black text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
            >
              Connect
            </button>
          </div>
        </div>

        {/* Smart meter */}
        <div className="p-5 rounded-2xl bg-[#131416] border border-white/[0.06] flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center shrink-0">
              <Gauge className="w-4 h-4 text-teal-400" />
            </div>
            <div>
              <h3 className="text-[13.5px] font-semibold text-white">Smart meter</h3>
              <p className="text-[11.5px] text-neutral-400 mt-0.5">
                Total home electricity use and live grid import / export
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
              Type
              <select
                value={meterType}
                onChange={(e) => setMeterType(e.target.value)}
                className={selectClass}
              >
                {METER_TYPES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
              Meter web address
              <input
                value={meterUrl}
                onChange={(e) => setMeterUrl(e.target.value)}
                placeholder="https://meter.home.lan/api"
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-neutral-400">
              <span className="flex items-center justify-between gap-2">
                <span>Access key</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-normal text-emerald-400">
                  <HelpCircle className="w-3 h-3" /> Help
                </span>
              </span>
              <div className="relative">
                <input
                  type={showMeterKey ? 'text' : 'password'}
                  value={meterKey}
                  onChange={(e) => setMeterKey(e.target.value)}
                  placeholder="Enter access key"
                  className={`${inputClass} w-full pr-14`}
                />
                <button
                  type="button"
                  onClick={() => setShowMeterKey((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11.5px] text-neutral-400 hover:text-white cursor-pointer"
                >
                  {showMeterKey ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11.5px] text-neutral-400">
              {meterConn?.status === 'connected'
                ? 'Connected. Reading live meter telemetry.'
                : 'Not connected. Showing estimated data.'}
            </span>
            <button
              type="button"
              onClick={() => connectDeviceMutation.mutate('meter')}
              disabled={connectDeviceMutation.isPending}
              className="px-4 py-1.5 rounded-full bg-[#10b981] hover:bg-[#0ea572] text-black text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
            >
              Connect
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.06] flex flex-col gap-2.5">
          <p className="text-[11.5px] text-neutral-400">
            Your keys are stored safely on our server and are never shown again.
          </p>
          <label className="inline-flex items-center gap-2.5 text-xs text-neutral-200 cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="w-4 h-4 rounded accent-[#10b981]"
            />
            I allow HomeView to read my energy data from this device.
          </label>
          {connectFeedback && <p className="text-xs text-emerald-400 mt-1">{connectFeedback}</p>}
        </div>
      </Card>
    </div>
  );
}
