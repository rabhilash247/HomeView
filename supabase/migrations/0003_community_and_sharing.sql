-- Neighbours, Community Layouts & Nodes, Share Offers & Requests, Auto Sharing Settings
CREATE TABLE public.neighbours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  home_id UUID NOT NULL REFERENCES public.homes(id) ON DELETE CASCADE,
  neighbour_home_id UUID REFERENCES public.homes(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL,
  house_label TEXT NOT NULL,
  lane TEXT NOT NULL DEFAULT 'Maple',
  is_favourite BOOLEAN NOT NULL DEFAULT false,
  distance_m INTEGER NOT NULL CHECK (distance_m >= 0),
  current_need_kw DOUBLE PRECISION NOT NULL DEFAULT 0,
  current_extra_kw DOUBLE PRECISION NOT NULL DEFAULT 0
);

CREATE INDEX idx_neighbours_home_id ON public.neighbours(home_id);
ALTER TABLE public.neighbours ENABLE ROW LEVEL SECURITY;

CREATE POLICY "neighbours_own_home" ON public.neighbours
  FOR ALL USING (public.is_home_owner(home_id))
  WITH CHECK (public.is_home_owner(home_id));

CREATE TABLE public.community_layouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  home_id UUID NOT NULL REFERENCES public.homes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  houses_count INTEGER NOT NULL DEFAULT 8,
  ev_stations_count INTEGER NOT NULL DEFAULT 2,
  grids_count INTEGER NOT NULL DEFAULT 1
);

ALTER TABLE public.community_layouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "community_layouts_own_home" ON public.community_layouts
  FOR ALL USING (public.is_home_owner(home_id))
  WITH CHECK (public.is_home_owner(home_id));

CREATE TABLE public.community_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  layout_id UUID NOT NULL REFERENCES public.community_layouts(id) ON DELETE CASCADE,
  node_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('house', 'ev_station', 'grid', 'park')),
  label TEXT NOT NULL,
  owner_name TEXT,
  x DOUBLE PRECISION NOT NULL,
  y DOUBLE PRECISION NOT NULL DEFAULT 0,
  z DOUBLE PRECISION NOT NULL,
  solar_kwp DOUBLE PRECISION NOT NULL DEFAULT 0,
  live_kw DOUBLE PRECISION NOT NULL DEFAULT 0,
  battery_percent DOUBLE PRECISION,
  style_variant TEXT NOT NULL DEFAULT 'villa'
);

CREATE INDEX idx_community_nodes_layout ON public.community_nodes(layout_id);
ALTER TABLE public.community_nodes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "community_nodes_via_layout" ON public.community_nodes
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.community_layouts cl
      WHERE cl.id = layout_id AND public.is_home_owner(cl.home_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.community_layouts cl
      WHERE cl.id = layout_id AND public.is_home_owner(cl.home_id)
    )
  );

CREATE TABLE public.share_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  home_id UUID NOT NULL REFERENCES public.homes(id) ON DELETE CASCADE,
  counterparty_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  counterparty_label TEXT NOT NULL,
  kw DOUBLE PRECISION NOT NULL CHECK (kw > 0),
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  price_per_kwh DOUBLE PRECISION NOT NULL CHECK (price_per_kwh > 0),
  allow_battery BOOLEAN NOT NULL DEFAULT false,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'done', 'cancelled')),
  delivered_kwh DOUBLE PRECISION NOT NULL DEFAULT 0,
  earned_rs DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_share_offers_home ON public.share_offers(home_id, created_at DESC);
ALTER TABLE public.share_offers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "share_offers_parties_select" ON public.share_offers
  FOR SELECT USING (
    public.is_home_owner(home_id) OR counterparty_user_id = auth.uid()
  );
CREATE POLICY "share_offers_owner_insert" ON public.share_offers
  FOR INSERT WITH CHECK (public.is_home_owner(home_id));
CREATE POLICY "share_offers_parties_update" ON public.share_offers
  FOR UPDATE USING (
    public.is_home_owner(home_id) OR counterparty_user_id = auth.uid()
  );

CREATE TABLE public.share_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_home_id UUID REFERENCES public.homes(id) ON DELETE SET NULL,
  target_home_id UUID NOT NULL REFERENCES public.homes(id) ON DELETE CASCADE,
  counterparty_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  counterparty_label TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'incoming' CHECK (direction IN ('incoming', 'outgoing')),
  kw DOUBLE PRECISION NOT NULL CHECK (kw > 0),
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  start_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  price_per_kwh DOUBLE PRECISION NOT NULL CHECK (price_per_kwh > 0),
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'done', 'cancelled')),
  delivered_kwh DOUBLE PRECISION NOT NULL DEFAULT 0,
  paid_rs DOUBLE PRECISION NOT NULL DEFAULT 0,
  saved_rs DOUBLE PRECISION NOT NULL DEFAULT 0,
  auto_accepted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_share_requests_target ON public.share_requests(target_home_id, created_at DESC);
ALTER TABLE public.share_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "share_requests_parties_select" ON public.share_requests
  FOR SELECT USING (
    public.is_home_owner(target_home_id)
    OR (requester_home_id IS NOT NULL AND public.is_home_owner(requester_home_id))
    OR counterparty_user_id = auth.uid()
  );
CREATE POLICY "share_requests_parties_insert" ON public.share_requests
  FOR INSERT WITH CHECK (
    public.is_home_owner(target_home_id)
    OR (requester_home_id IS NOT NULL AND public.is_home_owner(requester_home_id))
  );
CREATE POLICY "share_requests_parties_update" ON public.share_requests
  FOR UPDATE USING (
    public.is_home_owner(target_home_id)
    OR (requester_home_id IS NOT NULL AND public.is_home_owner(requester_home_id))
    OR counterparty_user_id = auth.uid()
  );

CREATE TABLE public.auto_sharing_settings (
  home_id UUID PRIMARY KEY REFERENCES public.homes(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT true,
  share_with_neighbours BOOLEAN NOT NULL DEFAULT true,
  send_to_grid BOOLEAN NOT NULL DEFAULT true,
  send_to_ev_when_full BOOLEAN NOT NULL DEFAULT true,
  battery_reserve_percent INTEGER NOT NULL DEFAULT 25 CHECK (battery_reserve_percent BETWEEN 0 AND 90),
  accept_favourites_automatically BOOLEAN NOT NULL DEFAULT false,
  auto_accept_max_kw DOUBLE PRECISION NOT NULL DEFAULT 1.5,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.auto_sharing_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auto_sharing_own_home" ON public.auto_sharing_settings
  FOR ALL USING (public.is_home_owner(home_id))
  WITH CHECK (public.is_home_owner(home_id));
