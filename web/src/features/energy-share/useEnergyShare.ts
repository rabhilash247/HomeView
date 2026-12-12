import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

export type ShareOfferRow = Database['public']['Tables']['share_offers']['Row'];
export type ShareRequestRow = Database['public']['Tables']['share_requests']['Row'];

function createLocalOffers(): ShareOfferRow[] {
  const now = Date.now();
  return [
    {
      id: 'local-o-1',
      home_id: 'local',
      counterparty_user_id: null,
      counterparty_label: 'Venu (House 8)',
      kw: 1.0,
      duration_min: 15,
      price_per_kwh: 3.4,
      allow_battery: false,
      note: '',
      status: 'done',
      delivered_kwh: 0.25,
      earned_rs: 0.85,
      created_at: new Date(now - 3_600_000).toISOString(),
    },
    {
      id: 'local-o-2',
      home_id: 'local',
      counterparty_user_id: null,
      counterparty_label: 'Sushanth (House 5)',
      kw: 1.0,
      duration_min: 60,
      price_per_kwh: 2.85,
      allow_battery: false,
      note: '',
      status: 'done',
      delivered_kwh: 1.0,
      earned_rs: 2.85,
      created_at: new Date(now - 3 * 3_600_000).toISOString(),
    },
    {
      id: 'local-o-3',
      home_id: 'local',
      counterparty_user_id: null,
      counterparty_label: 'Ganesh (House 1)',
      kw: 1.0,
      duration_min: 60,
      price_per_kwh: 2.85,
      allow_battery: false,
      note: '',
      status: 'cancelled',
      delivered_kwh: 0,
      earned_rs: 0,
      created_at: new Date(now - 5 * 3_600_000).toISOString(),
    },
    {
      id: 'local-o-4',
      home_id: 'local',
      counterparty_user_id: null,
      counterparty_label: 'Ganesh (House 1)',
      kw: 1.2,
      duration_min: 60,
      price_per_kwh: 3.3,
      allow_battery: false,
      note: '',
      status: 'done',
      delivered_kwh: 1.2,
      earned_rs: 3.96,
      created_at: new Date(now - 24 * 3_600_000).toISOString(),
    },
  ];
}

function createLocalRequests(): ShareRequestRow[] {
  return [
    {
      id: 'local-req-1',
      requester_home_id: null,
      target_home_id: 'local',
      counterparty_user_id: null,
      counterparty_label: 'Rehan (House 2)',
      direction: 'incoming',
      kw: 1.0,
      duration_min: 60,
      start_at: new Date().toISOString(),
      price_per_kwh: 2.9,
      note: '',
      status: 'pending',
      delivered_kwh: 0,
      paid_rs: 0,
      saved_rs: 4.1,
      auto_accepted: false,
      created_at: new Date(Date.now() - 12 * 60_000).toISOString(),
    },
  ];
}

export function useEnergyShare(
  homeId: string | undefined,
  onToggleLocalFavourite?: (id: string, is_favourite: boolean) => void
) {
  const queryClient = useQueryClient();
  const [localOffers, setLocalOffers] = useState<ShareOfferRow[]>(createLocalOffers);
  const [localRequests, setLocalRequests] = useState<ShareRequestRow[]>(createLocalRequests);

  const offersQuery = useQuery<ShareOfferRow[]>({
    queryKey: ['share-offers', homeId],
    enabled: Boolean(supabase && homeId),
    queryFn: async () => {
      if (!supabase || !homeId) return [];
      const { data, error } = await supabase
        .from('share_offers')
        .select('*')
        .eq('home_id', homeId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const requestsQuery = useQuery<ShareRequestRow[]>({
    queryKey: ['share-requests', homeId],
    enabled: Boolean(supabase && homeId),
    queryFn: async () => {
      if (!supabase || !homeId) return [];
      const { data, error } = await supabase
        .from('share_requests')
        .select('*')
        .eq('target_home_id', homeId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const createOfferMutation = useMutation({
    mutationFn: async (payload: Database['public']['Tables']['share_offers']['Insert']) => {
      if (!isSupabaseConfigured || !supabase) {
        const delivered = Number((payload.kw * (payload.duration_min / 60)).toFixed(2));
        setLocalOffers((prev) => [
          {
            id: `local-o-${Date.now()}`,
            home_id: 'local',
            counterparty_user_id: null,
            counterparty_label: payload.counterparty_label,
            kw: payload.kw,
            duration_min: payload.duration_min,
            price_per_kwh: payload.price_per_kwh,
            allow_battery: payload.allow_battery ?? false,
            note: payload.note ?? '',
            status: 'pending',
            delivered_kwh: delivered,
            earned_rs: Number((delivered * payload.price_per_kwh).toFixed(2)),
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
        return;
      }
      const { error } = await supabase.from('share_offers').insert(payload);
      if (error) throw error;
    },
    onSettled: () => {
      if (!isSupabaseConfigured || !homeId) return;
      queryClient.invalidateQueries({ queryKey: ['share-offers', homeId] });
    },
  });

  const cancelOfferMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!isSupabaseConfigured || !supabase) {
        setLocalOffers((prev) => prev.map((o) => (o.id === id ? { ...o, status: 'cancelled' } : o)));
        return;
      }
      const { error } = await supabase
        .from('share_offers')
        .update({ status: 'cancelled' })
        .eq('id', id);
      if (error) throw error;
    },
    onSettled: () => {
      if (!isSupabaseConfigured || !homeId) return;
      queryClient.invalidateQueries({ queryKey: ['share-offers', homeId] });
    },
  });

  const createRequestMutation = useMutation({
    mutationFn: async (payload: Database['public']['Tables']['share_requests']['Insert']) => {
      if (!isSupabaseConfigured || !supabase) {
        const delivered = Number((payload.kw * (payload.duration_min / 60)).toFixed(2));
        setLocalRequests((prev) => [
          {
            id: `local-req-${Date.now()}`,
            requester_home_id: 'local',
            target_home_id: 'local',
            counterparty_user_id: null,
            counterparty_label: payload.counterparty_label,
            direction: payload.direction ?? 'outgoing',
            kw: payload.kw,
            duration_min: payload.duration_min,
            start_at: payload.start_at ?? new Date().toISOString(),
            price_per_kwh: payload.price_per_kwh,
            note: payload.note ?? '',
            status: 'pending',
            delivered_kwh: delivered,
            paid_rs: Number((delivered * payload.price_per_kwh).toFixed(2)),
            saved_rs: payload.saved_rs ?? 0,
            auto_accepted: false,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
        return;
      }
      const { error } = await supabase.from('share_requests').insert(payload);
      if (error) throw error;
    },
    onSettled: () => {
      if (!isSupabaseConfigured || !homeId) return;
      queryClient.invalidateQueries({ queryKey: ['share-requests', homeId] });
    },
  });

  const updateRequestStatusMutation = useMutation({
    mutationFn: async (params: { id: string; status: 'accepted' | 'cancelled' | 'done' }) => {
      if (!isSupabaseConfigured || !supabase) {
        setLocalRequests((prev) =>
          prev.map((r) => (r.id === params.id ? { ...r, status: params.status } : r))
        );
        return;
      }
      const { error } = await supabase
        .from('share_requests')
        .update({ status: params.status })
        .eq('id', params.id);
      if (error) throw error;
    },
    onSettled: () => {
      if (!isSupabaseConfigured || !homeId) return;
      queryClient.invalidateQueries({ queryKey: ['share-requests', homeId] });
      queryClient.invalidateQueries({ queryKey: ['incoming-requests', homeId] });
    },
  });

  const toggleFavouriteMutation = useMutation({
    mutationFn: async (params: { id: string; is_favourite: boolean }) => {
      if (!isSupabaseConfigured || !supabase) {
        onToggleLocalFavourite?.(params.id, params.is_favourite);
        return;
      }
      const { error } = await supabase
        .from('neighbours')
        .update({ is_favourite: params.is_favourite })
        .eq('id', params.id);
      if (error) throw error;
    },
    onSettled: () => {
      if (!isSupabaseConfigured || !homeId) return;
      queryClient.invalidateQueries({ queryKey: ['neighbours', homeId] });
    },
  });

  return {
    offersQuery: {
      ...offersQuery,
      data: isSupabaseConfigured ? (offersQuery.data ?? []) : localOffers,
    },
    requestsQuery: {
      ...requestsQuery,
      data: isSupabaseConfigured ? (requestsQuery.data ?? []) : localRequests,
    },
    createOfferMutation,
    cancelOfferMutation,
    createRequestMutation,
    updateRequestStatusMutation,
    toggleFavouriteMutation,
  };
}
