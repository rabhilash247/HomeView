-- Appliances & Activity Log
CREATE TABLE public.appliances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  home_id UUID NOT NULL REFERENCES public.homes(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  rated_kw DOUBLE PRECISION NOT NULL CHECK (rated_kw >= 0),
  power_on BOOLEAN NOT NULL DEFAULT false,
  auto_mode BOOLEAN NOT NULL DEFAULT false,
  grid_responsive BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_appliances_home_id ON public.appliances(home_id);
ALTER TABLE public.appliances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "appliances_own_home" ON public.appliances
  FOR ALL USING (public.is_home_owner(home_id))
  WITH CHECK (public.is_home_owner(home_id));

CREATE TABLE public.activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  home_id UUID NOT NULL REFERENCES public.homes(id) ON DELETE CASCADE,
  appliance_id UUID REFERENCES public.appliances(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  actor TEXT NOT NULL CHECK (actor IN ('user', 'auto')),
  carbon_intensity DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_activity_log_home_created ON public.activity_log(home_id, created_at DESC);
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "activity_log_own_home" ON public.activity_log
  FOR ALL USING (public.is_home_owner(home_id))
  WITH CHECK (public.is_home_owner(home_id));
