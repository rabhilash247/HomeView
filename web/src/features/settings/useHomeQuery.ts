import { useQuery } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useAuth } from '@/app/AuthProvider';
import type { Database } from '@/lib/database.types';

type HomeRow = Database['public']['Tables']['homes']['Row'];
type ProfileRow = Database['public']['Tables']['profiles']['Row'];

const LOCAL_PREVIEW_HOME: HomeRow = {
  id: 'local-home',
  owner_id: 'local-user',
  name: 'Blue House',
  resident_name: 'Abhi lash',
  country: 'India',
  state: 'Karnataka',
  city: 'Bengaluru',
  area: 'Mahalakshmi Layout',
  address: '#142, 2nd Main Road, West Stage, Mahalakshmi Layout',
  latitude: 12.9716,
  longitude: 77.5946,
  grid_zone: 'IN-KA',
  solar_capacity_kw: 5.2,
  battery_capacity_kwh: 10.0,
  created_at: new Date().toISOString(),
};

const LOCAL_PREVIEW_PROFILE: ProfileRow = {
  id: 'local-user',
  full_name: 'Abhi lash',
  organisation: 'HomeView',
  updated_at: new Date().toISOString(),
};

export function useHomeQuery() {
  const { user } = useAuth();

  const query = useQuery<HomeRow | null>({
    queryKey: ['home', user?.id],
    enabled: Boolean(supabase && user?.id),
    queryFn: async () => {
      if (!supabase || !user) return null;
      const { data, error } = await supabase
        .from('homes')
        .select('*')
        .eq('owner_id', user.id)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  return {
    ...query,
    data: isSupabaseConfigured ? query.data : LOCAL_PREVIEW_HOME,
  };
}

export function useProfileQuery() {
  const { user } = useAuth();

  const query = useQuery<ProfileRow | null>({
    queryKey: ['profile', user?.id],
    enabled: Boolean(supabase && user?.id),
    queryFn: async () => {
      if (!supabase || !user) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  return {
    ...query,
    data: isSupabaseConfigured ? query.data : LOCAL_PREVIEW_PROFILE,
  };
}
