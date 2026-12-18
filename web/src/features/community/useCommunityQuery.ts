import { useQuery } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

export type CommunityLayoutRow = Database['public']['Tables']['community_layouts']['Row'];
export type CommunityNodeRow = Database['public']['Tables']['community_nodes']['Row'];

const LOCAL_PREVIEW_LAYOUT: CommunityLayoutRow = {
  id: 'local-layout',
  home_id: 'local-home',
  name: 'Mahalakshmi Layout',
  city: 'Bengaluru',
  houses_count: 8,
  ev_stations_count: 2,
  grids_count: 1,
};

const LOCAL_PREVIEW_NODES: CommunityNodeRow[] = [
  { id: 'cn-grid', layout_id: 'local-layout', node_key: 'grid', kind: 'grid', label: 'Grid', owner_name: null, x: -65, y: 0, z: -20.5, solar_kwp: 0, live_kw: 8.9, battery_percent: null, style_variant: 'substation' },
  { id: 'cn-h1', layout_id: 'local-layout', node_key: 'house-1', kind: 'house', label: 'House 1', owner_name: 'Ganesh', x: -39, y: 0, z: -20.5, solar_kwp: 6.0, live_kw: 0, battery_percent: 72, style_variant: 'tower' },
  { id: 'cn-h2', layout_id: 'local-layout', node_key: 'house-2', kind: 'house', label: 'House 2', owner_name: 'Rehan', x: -13, y: 0, z: -20.5, solar_kwp: 3.0, live_kw: 0, battery_percent: 54, style_variant: 'villa_modern' },
  { id: 'cn-h3', layout_id: 'local-layout', node_key: 'house-3', kind: 'house', label: 'My House', owner_name: 'Abhi lash', x: 13, y: 0, z: -20.5, solar_kwp: 5.2, live_kw: 0, battery_percent: 78, style_variant: 'my_house' },
  { id: 'cn-h4', layout_id: 'local-layout', node_key: 'house-4', kind: 'house', label: 'House 4', owner_name: 'Rahat', x: 39, y: 0, z: -20.5, solar_kwp: 5.0, live_kw: 0, battery_percent: 84, style_variant: 'terracotta' },
  { id: 'cn-ev-m', layout_id: 'local-layout', node_key: 'ev-maple', kind: 'ev_station', label: 'EV Maple', owner_name: null, x: 65, y: 0, z: -20.5, solar_kwp: 8.0, live_kw: 14.8, battery_percent: 60, style_variant: 'ev_maple' },
  { id: 'cn-ev-p', layout_id: 'local-layout', node_key: 'ev-palm', kind: 'ev_station', label: 'EV Palm', owner_name: null, x: -65, y: 0, z: 20.5, solar_kwp: 8.0, live_kw: 14.8, battery_percent: 55, style_variant: 'ev_palm' },
  { id: 'cn-h5', layout_id: 'local-layout', node_key: 'house-5', kind: 'house', label: 'House 5', owner_name: 'Sushanth', x: -39, y: 0, z: 20.5, solar_kwp: 2.5, live_kw: 0, battery_percent: 40, style_variant: 'gable' },
  { id: 'cn-h6', layout_id: 'local-layout', node_key: 'house-6', kind: 'house', label: 'House 6', owner_name: 'Ram Charan', x: -13, y: 0, z: 20.5, solar_kwp: 4.0, live_kw: 0, battery_percent: 68, style_variant: 'courtyard' },
  { id: 'cn-h7', layout_id: 'local-layout', node_key: 'house-7', kind: 'house', label: 'House 7', owner_name: 'Sunny', x: 13, y: 0, z: 20.5, solar_kwp: 3.6, live_kw: 0, battery_percent: 82, style_variant: 'shed' },
  { id: 'cn-h8', layout_id: 'local-layout', node_key: 'house-8', kind: 'house', label: 'House 8', owner_name: 'Venu', x: 39, y: 0, z: 20.5, solar_kwp: 3.2, live_kw: 0, battery_percent: 61, style_variant: 'stucco' },
  { id: 'cn-park', layout_id: 'local-layout', node_key: 'park', kind: 'park', label: 'Park', owner_name: null, x: 65, y: 0, z: 20.5, solar_kwp: 0, live_kw: 0, battery_percent: null, style_variant: 'park' },
];

export function useCommunityQuery(homeId: string | undefined) {
  const layoutQuery = useQuery<CommunityLayoutRow | null>({
    queryKey: ['community-layout', homeId],
    enabled: Boolean(supabase && homeId),
    queryFn: async () => {
      if (!supabase || !homeId) return null;
      const { data, error } = await supabase
        .from('community_layouts')
        .select('*')
        .eq('home_id', homeId)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const layoutId = layoutQuery.data?.id;

  const nodesQuery = useQuery<CommunityNodeRow[]>({
    queryKey: ['community-nodes', layoutId],
    enabled: Boolean(supabase && layoutId),
    queryFn: async () => {
      if (!supabase || !layoutId) return [];
      const { data, error } = await supabase
        .from('community_nodes')
        .select('*')
        .eq('layout_id', layoutId)
        .order('node_key', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  return {
    layoutQuery: {
      ...layoutQuery,
      data: isSupabaseConfigured ? layoutQuery.data : LOCAL_PREVIEW_LAYOUT,
    },
    nodesQuery: {
      ...nodesQuery,
      data: isSupabaseConfigured ? (nodesQuery.data ?? []) : LOCAL_PREVIEW_NODES,
    },
  };
}
