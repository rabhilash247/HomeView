import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

export type EnergyReadingRow = Database['public']['Tables']['energy_readings']['Row'];
export type AutoSharingRow = Database['public']['Tables']['auto_sharing_settings']['Row'];
export type NeighbourRow = Database['public']['Tables']['neighbours']['Row'];

function createLocalReadings(): EnergyReadingRow[] {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  return Array.from({ length: 25 }, (_, h) => {
    const t = new Date(startOfDay.getTime() + h * 3_600_000).toISOString();
    const solar =
      h >= 7 && h <= 17 ? Number((4.1 * Math.sin((Math.PI * (h - 6)) / 12)).toFixed(2)) : 0;
    const home =
      solar > 0
        ? Number(Math.min(solar, Math.max(0.5, 1.5 - (h - 7) * 0.09)).toFixed(2))
        : 0;
    const surplus = Number(Math.max(0, solar - home).toFixed(2));
    return {
      id: `local-r-${h}`,
      home_id: 'local',
      recorded_at: t,
      solar_kw: solar,
      expected_solar_kw: solar,
      home_kw: home,
      battery_percent: 78,
      battery_kw: surplus,
      neighbours_kw: 0,
      ev_kw: 0,
      export_kw: 0,
      import_kw: 0,
      source: 'estimated',
    };
  });
}

function createLocalNeighbours(): NeighbourRow[] {
  return [
    { id: 'n-rehan', home_id: 'local', neighbour_home_id: null, display_name: 'Rehan', house_label: 'House 2', lane: 'Maple', is_favourite: false, distance_m: 25, current_need_kw: 0.8, current_extra_kw: 0 },
    { id: 'n-rahat', home_id: 'local', neighbour_home_id: null, display_name: 'Rahat', house_label: 'House 4', lane: 'Palm', is_favourite: false, distance_m: 30, current_need_kw: 0, current_extra_kw: 1.4 },
    { id: 'n-sunny', home_id: 'local', neighbour_home_id: null, display_name: 'Sunny', house_label: 'House 7', lane: 'Palm', is_favourite: false, distance_m: 45, current_need_kw: 0, current_extra_kw: 1.8 },
    { id: 'n-venu', home_id: 'local', neighbour_home_id: null, display_name: 'Venu', house_label: 'House 8', lane: 'Palm', is_favourite: false, distance_m: 65, current_need_kw: 0.9, current_extra_kw: 0 },
    { id: 'n-pavani', home_id: 'local', neighbour_home_id: null, display_name: 'Ram Charan', house_label: 'House 6', lane: 'Palm', is_favourite: false, distance_m: 70, current_need_kw: 0.4, current_extra_kw: 0 },
    { id: 'n-ganesh', home_id: 'local', neighbour_home_id: null, display_name: 'Ganesh', house_label: 'House 1', lane: 'Maple', is_favourite: false, distance_m: 85, current_need_kw: 1.2, current_extra_kw: 0 },
    { id: 'n-sushanth', home_id: 'local', neighbour_home_id: null, display_name: 'Sushanth', house_label: 'House 5', lane: 'Palm', is_favourite: false, distance_m: 110, current_need_kw: 1.5, current_extra_kw: 0 },
  ];
}

const DEFAULT_LOCAL_SETTINGS: AutoSharingRow = {
  home_id: 'local',
  enabled: true,
  share_with_neighbours: true,
  send_to_grid: true,
  send_to_ev_when_full: true,
  battery_reserve_percent: 25,
  accept_favourites_automatically: false,
  auto_accept_max_kw: 1.5,
  updated_at: new Date().toISOString(),
};

export function useHomeFlow(homeId: string | undefined) {
  const queryClient = useQueryClient();
  const [localReadings] = useState<EnergyReadingRow[]>(createLocalReadings);
  const [localNeighbours, setLocalNeighbours] = useState<NeighbourRow[]>(createLocalNeighbours);
  const [localSettings, setLocalSettings] = useState<AutoSharingRow>(DEFAULT_LOCAL_SETTINGS);

  useEffect(() => {
    const client = supabase;
    if (!client || !homeId) return;
    const channel = client
      .channel(`home-readings-${homeId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'energy_readings', filter: `home_id=eq.${homeId}` },
        () => queryClient.invalidateQueries({ queryKey: ['energy-readings', homeId] })
      )
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  }, [homeId, queryClient]);

  const readingsQuery = useQuery<EnergyReadingRow[]>({
    queryKey: ['energy-readings', homeId],
    enabled: Boolean(supabase && homeId),
    queryFn: async () => {
      if (!supabase || !homeId) return [];
      const { data, error } = await supabase
        .from('energy_readings')
        .select('*')
        .eq('home_id', homeId)
        .order('recorded_at', { ascending: true })
        .limit(48);
      if (error) throw error;
      return data ?? [];
    },
  });

  const settingsQuery = useQuery<AutoSharingRow | null>({
    queryKey: ['auto-sharing-settings', homeId],
    enabled: Boolean(supabase && homeId),
    queryFn: async () => {
      if (!supabase || !homeId) return null;
      const { data, error } = await supabase
        .from('auto_sharing_settings')
        .select('*')
        .eq('home_id', homeId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const neighboursQuery = useQuery<NeighbourRow[]>({
    queryKey: ['neighbours', homeId],
    enabled: Boolean(supabase && homeId),
    queryFn: async () => {
      if (!supabase || !homeId) return [];
      const { data, error } = await supabase
        .from('neighbours')
        .select('*')
        .eq('home_id', homeId)
        .order('distance_m', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (patch: Partial<AutoSharingRow>) => {
      if (!isSupabaseConfigured || !supabase || !homeId) {
        setLocalSettings((prev) => ({ ...prev, ...patch, updated_at: new Date().toISOString() }));
        return;
      }
      const { error } = await supabase
        .from('auto_sharing_settings')
        .upsert({ home_id: homeId, ...patch, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSettled: () => {
      if (!isSupabaseConfigured || !homeId) return;
      queryClient.invalidateQueries({ queryKey: ['auto-sharing-settings', homeId] });
    },
  });

  const renameNeighbourMutation = useMutation({
    mutationFn: async (params: { id: string; display_name: string }) => {
      const cleanName = params.display_name.trim();
      if (!cleanName) return;
      if (!isSupabaseConfigured || !supabase) {
        setLocalNeighbours((prev) =>
          prev.map((n) => (n.id === params.id ? { ...n, display_name: cleanName } : n))
        );
        return;
      }
      const { error } = await (
        supabase as unknown as {
          rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: Error | null }>;
        }
      ).rpc('rename_neighbour_atomic', {
        p_neighbour_id: params.id,
        p_new_name: cleanName,
      });
      if (error) {
        // Fallback if RPC isn't available
        const { error: fallbackErr } = await supabase
          .from('neighbours')
          .update({ display_name: cleanName })
          .eq('id', params.id);
        if (fallbackErr) throw fallbackErr;
      }
    },
    onMutate: async (params) => {
      if (!isSupabaseConfigured || !homeId) return;
      const cleanName = params.display_name.trim();
      if (!cleanName) return;
      await queryClient.cancelQueries({ queryKey: ['neighbours', homeId] });
      const prev = queryClient.getQueryData<NeighbourRow[]>(['neighbours', homeId]);
      if (prev) {
        queryClient.setQueryData<NeighbourRow[]>(
          ['neighbours', homeId],
          prev.map((n) => (n.id === params.id ? { ...n, display_name: cleanName } : n))
        );
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev && homeId) {
        queryClient.setQueryData(['neighbours', homeId], ctx.prev);
      }
    },
    onSettled: () => {
      if (!isSupabaseConfigured || !homeId) return;
      // Atomically refresh every view that displays neighbour names across the app
      queryClient.invalidateQueries({ queryKey: ['neighbours', homeId] });
      queryClient.invalidateQueries({ queryKey: ['community-nodes'] });
      queryClient.invalidateQueries({ queryKey: ['share-offers'] });
      queryClient.invalidateQueries({ queryKey: ['share-requests'] });
      queryClient.invalidateQueries({ queryKey: ['incoming-requests'] });
    },
  });

  const toggleLocalFavourite = (id: string, is_favourite: boolean) => {
    setLocalNeighbours((prev) => prev.map((n) => (n.id === id ? { ...n, is_favourite } : n)));
  };

  return {
    readingsQuery: {
      ...readingsQuery,
      data: isSupabaseConfigured ? (readingsQuery.data ?? []) : localReadings,
    },
    settingsQuery: {
      ...settingsQuery,
      data: isSupabaseConfigured ? settingsQuery.data : localSettings,
    },
    neighboursQuery: {
      ...neighboursQuery,
      data: isSupabaseConfigured ? (neighboursQuery.data ?? []) : localNeighbours,
    },
    updateSettingsMutation,
    renameNeighbourMutation,
    toggleLocalFavourite,
  };
}
