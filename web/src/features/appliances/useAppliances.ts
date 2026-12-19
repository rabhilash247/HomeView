import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

export type ApplianceRow = Database['public']['Tables']['appliances']['Row'];
export type ActivityLogRow = Database['public']['Tables']['activity_log']['Row'];

function createLocalPreviewAppliances(): ApplianceRow[] {
  const now = new Date().toISOString();
  return [
    { id: 'local-ev', home_id: 'local', type: 'ev', name: 'EV Charger', rated_kw: 7.4, power_on: true, auto_mode: true, grid_responsive: true, updated_at: now },
    { id: 'local-heater', home_id: 'local', type: 'heater', name: 'Water Heater', rated_kw: 3, power_on: true, auto_mode: true, grid_responsive: true, updated_at: now },
    { id: 'local-washer', home_id: 'local', type: 'washer', name: 'Washing Machine', rated_kw: 1.8, power_on: false, auto_mode: false, grid_responsive: true, updated_at: now },
    { id: 'local-dishwasher', home_id: 'local', type: 'dishwasher', name: 'Dishwasher', rated_kw: 1.4, power_on: true, auto_mode: true, grid_responsive: true, updated_at: now },
    { id: 'local-ac', home_id: 'local', type: 'ac', name: 'Air Conditioner', rated_kw: 2.2, power_on: true, auto_mode: false, grid_responsive: false, updated_at: now },
    { id: 'local-pump', home_id: 'local', type: 'pump', name: 'Pool / Water Pump', rated_kw: 1.1, power_on: true, auto_mode: true, grid_responsive: true, updated_at: now },
    { id: 'local-light', home_id: 'local', type: 'light', name: 'Light', rated_kw: 0.15, power_on: true, auto_mode: true, grid_responsive: true, updated_at: now },
    { id: 'local-fan', home_id: 'local', type: 'fan', name: 'Fan', rated_kw: 0.08, power_on: true, auto_mode: true, grid_responsive: true, updated_at: now },
  ];
}

function createLocalActivities(): ActivityLogRow[] {
  const now = Date.now();
  return [
    { id: 'local-a-1', home_id: 'local', appliance_id: 'local-washer', action: 'Washing Machine manually switched Off', actor: 'user', carbon_intensity: 320, created_at: new Date(now - 10 * 60_000).toISOString() },
    { id: 'local-a-2', home_id: 'local', appliance_id: 'local-washer', action: 'Washing Machine manually switched On', actor: 'user', carbon_intensity: 320, created_at: new Date(now - 15 * 60_000).toISOString() },
    { id: 'local-a-3', home_id: 'local', appliance_id: 'local-ev', action: 'EV Charger shifted to low-carbon window', actor: 'auto', carbon_intensity: 145, created_at: new Date(now - 2 * 3_600_000).toISOString() },
    { id: 'local-a-4', home_id: 'local', appliance_id: 'local-ev', action: 'EV Charger manually switched On', actor: 'user', carbon_intensity: 320, created_at: new Date(now - 5 * 3_600_000).toISOString() },
  ];
}

const LOCAL_PREVIEW_SAVINGS = {
  home_id: 'local',
  co2_avoided_kg: 42.6,
  estimated_savings_rs: 1656,
  tree_offset: 2.1,
  energy_shifted_kwh: 38.5,
};

export function useAppliances(homeId: string | undefined, currentCarbon: number | null) {
  const queryClient = useQueryClient();
  const [localAppliances, setLocalAppliances] = useState<ApplianceRow[]>(createLocalPreviewAppliances);
  const [localActivities, setLocalActivities] = useState<ActivityLogRow[]>(createLocalActivities);

  useEffect(() => {
    const client = supabase;
    if (!client || !homeId) return;
    const channel = client
      .channel(`home-appliances-${homeId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'appliances', filter: `home_id=eq.${homeId}` },
        () => queryClient.invalidateQueries({ queryKey: ['appliances', homeId] })
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'activity_log', filter: `home_id=eq.${homeId}` },
        () => queryClient.invalidateQueries({ queryKey: ['activity-log', homeId] })
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [homeId, queryClient]);

  const appliancesQuery = useQuery<ApplianceRow[]>({
    queryKey: ['appliances', homeId],
    enabled: Boolean(supabase && homeId),
    queryFn: async () => {
      if (!supabase || !homeId) return [];
      const { data, error } = await supabase
        .from('appliances')
        .select('*')
        .eq('home_id', homeId)
        .order('name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const activityQuery = useQuery<ActivityLogRow[]>({
    queryKey: ['activity-log', homeId],
    enabled: Boolean(supabase && homeId),
    queryFn: async () => {
      if (!supabase || !homeId) return [];
      const { data, error } = await supabase
        .from('activity_log')
        .select('*')
        .eq('home_id', homeId)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });

  const savingsQuery = useQuery({
    queryKey: ['weekly-savings', homeId],
    enabled: Boolean(supabase && homeId),
    queryFn: async () => {
      if (!supabase || !homeId) return null;
      const { data, error } = await supabase
        .from('home_weekly_savings')
        .select('*')
        .eq('home_id', homeId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async (params: {
      appliance: ApplianceRow;
      field: 'power_on' | 'auto_mode' | 'grid_responsive';
      value: boolean;
    }) => {
      if (!isSupabaseConfigured || !supabase || !homeId) {
        setLocalAppliances((prev) =>
          prev.map((item) =>
            item.id === params.appliance.id
              ? { ...item, [params.field]: params.value, updated_at: new Date().toISOString() }
              : item
          )
        );
        if (params.field === 'power_on') {
          setLocalActivities((prev) => [
            {
              id: `local-log-${Date.now()}`,
              home_id: 'local',
              appliance_id: params.appliance.id,
              action: `${params.appliance.name} manually switched ${params.value ? 'On' : 'Off'}`,
              actor: 'user',
              carbon_intensity: currentCarbon,
              created_at: new Date().toISOString(),
            },
            ...prev,
          ]);
        }
        return;
      }

      const patch: Database['public']['Tables']['appliances']['Update'] = {
        updated_at: new Date().toISOString(),
      };
      patch[params.field] = params.value;
      const { error } = await supabase
        .from('appliances')
        .update(patch)
        .eq('id', params.appliance.id);
      if (error) throw error;

      if (params.field === 'power_on') {
        await supabase.from('activity_log').insert({
          home_id: homeId,
          appliance_id: params.appliance.id,
          action: `${params.appliance.name} manually switched ${params.value ? 'On' : 'Off'}`,
          actor: 'user',
          carbon_intensity: currentCarbon,
        });
      }
    },
    onMutate: async (params) => {
      if (!isSupabaseConfigured || !homeId) return { previous: undefined };
      await queryClient.cancelQueries({ queryKey: ['appliances', homeId] });
      const previous = queryClient.getQueryData<ApplianceRow[]>(['appliances', homeId]);
      queryClient.setQueryData<ApplianceRow[]>(['appliances', homeId], (old) =>
        (old ?? []).map((item) =>
          item.id === params.appliance.id ? { ...item, [params.field]: params.value } : item
        )
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous && homeId) {
        queryClient.setQueryData(['appliances', homeId], ctx.previous);
      }
    },
    onSettled: () => {
      if (!isSupabaseConfigured || !homeId) return;
      queryClient.invalidateQueries({ queryKey: ['appliances', homeId] });
      queryClient.invalidateQueries({ queryKey: ['activity-log', homeId] });
    },
  });

  const resolvedAppliances = isSupabaseConfigured ? (appliancesQuery.data ?? []) : localAppliances;
  const resolvedActivities = isSupabaseConfigured ? (activityQuery.data ?? []) : localActivities;

  return {
    appliancesQuery: { ...appliancesQuery, data: resolvedAppliances },
    activityQuery: { ...activityQuery, data: resolvedActivities },
    savingsQuery: {
      ...savingsQuery,
      data: isSupabaseConfigured ? savingsQuery.data : LOCAL_PREVIEW_SAVINGS,
    },
    toggleMutation,
  };
}
