export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          organisation: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          organisation?: string;
          updated_at?: string;
        };
        Update: {
          full_name?: string;
          organisation?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      homes: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          resident_name: string;
          country: string;
          state: string;
          city: string;
          area: string;
          address: string;
          latitude: number;
          longitude: number;
          grid_zone: string;
          solar_capacity_kw: number;
          battery_capacity_kwh: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          resident_name?: string;
          country: string;
          state: string;
          city: string;
          area: string;
          address: string;
          latitude: number;
          longitude: number;
          grid_zone: string;
          solar_capacity_kw?: number;
          battery_capacity_kwh?: number;
        };
        Update: Partial<Database['public']['Tables']['homes']['Insert']>;
        Relationships: [];
      };
      appliances: {
        Row: {
          id: string;
          home_id: string;
          type: string;
          name: string;
          rated_kw: number;
          power_on: boolean;
          auto_mode: boolean;
          grid_responsive: boolean;
          updated_at: string;
        };
        Insert: {
          id?: string;
          home_id: string;
          type: string;
          name: string;
          rated_kw: number;
          power_on?: boolean;
          auto_mode?: boolean;
          grid_responsive?: boolean;
        };
        Update: Partial<Database['public']['Tables']['appliances']['Insert']> & { updated_at?: string };
        Relationships: [];
      };
      activity_log: {
        Row: {
          id: string;
          home_id: string;
          appliance_id: string | null;
          action: string;
          actor: 'user' | 'auto';
          carbon_intensity: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          home_id: string;
          appliance_id?: string | null;
          action: string;
          actor: 'user' | 'auto';
          carbon_intensity?: number | null;
        };
        Update: Partial<Database['public']['Tables']['activity_log']['Insert']>;
        Relationships: [];
      };
      neighbours: {
        Row: {
          id: string;
          home_id: string;
          neighbour_home_id: string | null;
          display_name: string;
          house_label: string;
          lane: string;
          is_favourite: boolean;
          distance_m: number;
          current_need_kw: number;
          current_extra_kw: number;
        };
        Insert: {
          id?: string;
          home_id: string;
          neighbour_home_id?: string | null;
          display_name: string;
          house_label: string;
          lane?: string;
          is_favourite?: boolean;
          distance_m: number;
          current_need_kw?: number;
          current_extra_kw?: number;
        };
        Update: Partial<Database['public']['Tables']['neighbours']['Insert']>;
        Relationships: [];
      };
      community_layouts: {
        Row: {
          id: string;
          home_id: string;
          name: string;
          city: string;
          houses_count: number;
          ev_stations_count: number;
          grids_count: number;
        };
        Insert: {
          id?: string;
          home_id: string;
          name: string;
          city: string;
          houses_count?: number;
          ev_stations_count?: number;
          grids_count?: number;
        };
        Update: Partial<Database['public']['Tables']['community_layouts']['Insert']>;
        Relationships: [];
      };
      community_nodes: {
        Row: {
          id: string;
          layout_id: string;
          node_key: string;
          kind: 'house' | 'ev_station' | 'grid' | 'park';
          label: string;
          owner_name: string | null;
          x: number;
          y: number;
          z: number;
          solar_kwp: number;
          live_kw: number;
          battery_percent: number | null;
          style_variant: string;
        };
        Insert: {
          id?: string;
          layout_id: string;
          node_key: string;
          kind: 'house' | 'ev_station' | 'grid' | 'park';
          label: string;
          owner_name?: string | null;
          x: number;
          y?: number;
          z: number;
          solar_kwp?: number;
          live_kw?: number;
          battery_percent?: number | null;
          style_variant?: string;
        };
        Update: Partial<Database['public']['Tables']['community_nodes']['Insert']>;
        Relationships: [];
      };
      share_offers: {
        Row: {
          id: string;
          home_id: string;
          counterparty_user_id: string | null;
          counterparty_label: string;
          kw: number;
          duration_min: number;
          price_per_kwh: number;
          allow_battery: boolean;
          note: string;
          status: 'pending' | 'accepted' | 'done' | 'cancelled';
          delivered_kwh: number;
          earned_rs: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          home_id: string;
          counterparty_user_id?: string | null;
          counterparty_label: string;
          kw: number;
          duration_min: number;
          price_per_kwh: number;
          allow_battery?: boolean;
          note?: string;
          status?: 'pending' | 'accepted' | 'done' | 'cancelled';
          delivered_kwh?: number;
          earned_rs?: number;
        };
        Update: Partial<Database['public']['Tables']['share_offers']['Insert']>;
        Relationships: [];
      };
      share_requests: {
        Row: {
          id: string;
          requester_home_id: string | null;
          target_home_id: string;
          counterparty_user_id: string | null;
          counterparty_label: string;
          direction: 'incoming' | 'outgoing';
          kw: number;
          duration_min: number;
          start_at: string;
          price_per_kwh: number;
          note: string;
          status: 'pending' | 'accepted' | 'done' | 'cancelled';
          delivered_kwh: number;
          paid_rs: number;
          saved_rs: number;
          auto_accepted: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          requester_home_id?: string | null;
          target_home_id: string;
          counterparty_user_id?: string | null;
          counterparty_label: string;
          direction?: 'incoming' | 'outgoing';
          kw: number;
          duration_min: number;
          start_at?: string;
          price_per_kwh: number;
          note?: string;
          status?: 'pending' | 'accepted' | 'done' | 'cancelled';
          delivered_kwh?: number;
          paid_rs?: number;
          saved_rs?: number;
          auto_accepted?: boolean;
        };
        Update: Partial<Database['public']['Tables']['share_requests']['Insert']>;
        Relationships: [];
      };
      auto_sharing_settings: {
        Row: {
          home_id: string;
          enabled: boolean;
          share_with_neighbours: boolean;
          send_to_grid: boolean;
          send_to_ev_when_full: boolean;
          battery_reserve_percent: number;
          accept_favourites_automatically: boolean;
          auto_accept_max_kw: number;
          updated_at: string;
        };
        Insert: {
          home_id: string;
          enabled?: boolean;
          share_with_neighbours?: boolean;
          send_to_grid?: boolean;
          send_to_ev_when_full?: boolean;
          battery_reserve_percent?: number;
          accept_favourites_automatically?: boolean;
          auto_accept_max_kw?: number;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['auto_sharing_settings']['Insert']>;
        Relationships: [];
      };
      energy_readings: {
        Row: {
          id: string;
          home_id: string;
          recorded_at: string;
          solar_kw: number;
          expected_solar_kw: number;
          home_kw: number;
          battery_percent: number;
          battery_kw: number;
          neighbours_kw: number;
          ev_kw: number;
          export_kw: number;
          import_kw: number;
          source: 'device' | 'estimated';
        };
        Insert: {
          id?: string;
          home_id: string;
          recorded_at?: string;
          solar_kw: number;
          expected_solar_kw?: number;
          home_kw: number;
          battery_percent: number;
          battery_kw: number;
          neighbours_kw?: number;
          ev_kw?: number;
          export_kw?: number;
          import_kw?: number;
          source: 'device' | 'estimated';
        };
        Update: Partial<Database['public']['Tables']['energy_readings']['Insert']>;
        Relationships: [];
      };
      grid_forecast: {
        Row: {
          id: string;
          grid_zone: string;
          hour: string;
          carbon_intensity: number;
          renewable_percent: number;
          carbon_free_percent: number;
          dominant_source: string | null;
          total_generation_gw: number | null;
          is_preliminary: boolean;
          fetched_at: string;
        };
        Insert: {
          id?: string;
          grid_zone: string;
          hour: string;
          carbon_intensity: number;
          renewable_percent: number;
          carbon_free_percent: number;
          dominant_source?: string | null;
          total_generation_gw?: number | null;
          is_preliminary?: boolean;
          fetched_at?: string;
        };
        Update: Partial<Database['public']['Tables']['grid_forecast']['Insert']>;
        Relationships: [];
      };
      device_connections: {
        Row: {
          id: string;
          home_id: string;
          kind: 'inverter' | 'meter';
          brand: string;
          device_identifier: string;
          endpoint_url: string | null;
          consent_granted: boolean;
          status: 'connected' | 'disconnected' | 'error';
          last_synced_at: string | null;
        };
        Insert: {
          id?: string;
          home_id: string;
          kind: 'inverter' | 'meter';
          brand: string;
          device_identifier?: string;
          endpoint_url?: string | null;
          consent_granted?: boolean;
          status?: 'connected' | 'disconnected' | 'error';
          last_synced_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['device_connections']['Insert']>;
        Relationships: [];
      };
    };
    Views: {
      home_weekly_savings: {
        Row: {
          home_id: string;
          co2_avoided_kg: number;
          estimated_savings_rs: number;
          tree_offset: number;
          energy_shifted_kwh: number;
          events_helped: number;
        };
        Relationships: [];
      };
    };
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
