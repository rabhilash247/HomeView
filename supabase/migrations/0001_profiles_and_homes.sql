-- Profiles & Homes (with strict RLS)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  organisation TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_delete_own" ON public.profiles
  FOR DELETE USING (auth.uid() = id);

CREATE TABLE public.homes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  resident_name TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'India',
  state TEXT NOT NULL DEFAULT 'Karnataka',
  city TEXT NOT NULL DEFAULT 'Bengaluru',
  area TEXT NOT NULL DEFAULT 'Mahalakshmi Layout',
  address TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION NOT NULL DEFAULT 12.9716,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 77.5946,
  grid_zone TEXT NOT NULL DEFAULT 'IN-KA',
  solar_capacity_kw DOUBLE PRECISION NOT NULL DEFAULT 5.0,
  battery_capacity_kwh DOUBLE PRECISION NOT NULL DEFAULT 10.0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_homes_owner_id ON public.homes(owner_id);
CREATE INDEX idx_homes_grid_zone ON public.homes(grid_zone);

ALTER TABLE public.homes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "homes_select_own" ON public.homes
  FOR SELECT USING (auth.uid() = owner_id);
CREATE POLICY "homes_insert_own" ON public.homes
  FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "homes_update_own" ON public.homes
  FOR UPDATE USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "homes_delete_own" ON public.homes
  FOR DELETE USING (auth.uid() = owner_id);

-- Helper to check home ownership cleanly in RLS policies
CREATE OR REPLACE FUNCTION public.is_home_owner(target_home_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.homes
    WHERE id = target_home_id AND owner_id = auth.uid()
  );
$$;
