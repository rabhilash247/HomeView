-- Energy Readings & Grid Forecast
CREATE TABLE public.energy_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  home_id UUID NOT NULL REFERENCES public.homes(id) ON DELETE CASCADE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  solar_kw DOUBLE PRECISION NOT NULL DEFAULT 0,
  expected_solar_kw DOUBLE PRECISION NOT NULL DEFAULT 0,
  home_kw DOUBLE PRECISION NOT NULL DEFAULT 0,
  battery_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  battery_kw DOUBLE PRECISION NOT NULL DEFAULT 0,
  neighbours_kw DOUBLE PRECISION NOT NULL DEFAULT 0,
  ev_kw DOUBLE PRECISION NOT NULL DEFAULT 0,
  export_kw DOUBLE PRECISION NOT NULL DEFAULT 0,
  import_kw DOUBLE PRECISION NOT NULL DEFAULT 0,
  source TEXT NOT NULL CHECK (source IN ('device', 'estimated'))
);

CREATE INDEX idx_energy_readings_home_time ON public.energy_readings(home_id, recorded_at DESC);
ALTER TABLE public.energy_readings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "energy_readings_own_home" ON public.energy_readings
  FOR ALL USING (public.is_home_owner(home_id))
  WITH CHECK (public.is_home_owner(home_id));

CREATE TABLE public.grid_forecast (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grid_zone TEXT NOT NULL,
  hour TIMESTAMPTZ NOT NULL,
  carbon_intensity DOUBLE PRECISION NOT NULL,
  renewable_percent DOUBLE PRECISION NOT NULL,
  carbon_free_percent DOUBLE PRECISION NOT NULL,
  dominant_source TEXT,
  total_generation_gw DOUBLE PRECISION,
  is_preliminary BOOLEAN NOT NULL DEFAULT true,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (grid_zone, hour)
);

CREATE INDEX idx_grid_forecast_zone_hour ON public.grid_forecast(grid_zone, hour ASC);
ALTER TABLE public.grid_forecast ENABLE ROW LEVEL SECURITY;

-- Readable by any signed-in user; writes restricted to service role (grid-refresh)
CREATE POLICY "grid_forecast_authenticated_read" ON public.grid_forecast
  FOR SELECT TO authenticated USING (true);
