-- =============================================================================
-- HomeView Local Development Seed Data ONLY
-- NEVER run against a live/production Supabase project!
-- =============================================================================
DO $$
BEGIN
  IF current_setting('app.environment', true) = 'production' THEN
    RAISE EXCEPTION 'Refusing to run seed.sql in production environment';
  END IF;
END $$;

-- Create local dev user (email: dev@homeview.local / password: devpassword123)
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'dev@homeview.local',
  crypt('devpassword123', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Abhi lash"}'::jsonb,
  now(),
  now()
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, full_name, organisation)
VALUES ('11111111-1111-1111-1111-111111111111', 'Abhi lash', 'HomeView')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.homes (
  id, owner_id, name, resident_name, country, state, city, area, address,
  latitude, longitude, grid_zone, solar_capacity_kw, battery_capacity_kwh
)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111',
  'Blue House',
  'Abhi lash',
  'India',
  'Karnataka',
  'Bengaluru',
  'Mahalakshmi Layout',
  '#142, 2nd Main Road, West Stage, Mahalakshmi Layout',
  12.9716,
  77.5946,
  'IN-KA',
  5.2,
  10.0
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.auto_sharing_settings (
  home_id, enabled, share_with_neighbours, send_to_grid, send_to_ev_when_full,
  battery_reserve_percent, accept_favourites_automatically, auto_accept_max_kw
)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  true, true, true, true, 25, false, 1.5
)
ON CONFLICT (home_id) DO NOTHING;

INSERT INTO public.appliances (home_id, type, name, rated_kw, power_on, auto_mode, grid_responsive)
VALUES
  ('22222222-2222-2222-2222-222222222222', 'ev', 'EV Charger', 7.4, true, true, true),
  ('22222222-2222-2222-2222-222222222222', 'heater', 'Water Heater', 3.0, true, true, true),
  ('22222222-2222-2222-2222-222222222222', 'washer', 'Washing Machine', 1.8, false, false, true),
  ('22222222-2222-2222-2222-222222222222', 'dishwasher', 'Dishwasher', 1.4, true, true, true),
  ('22222222-2222-2222-2222-222222222222', 'ac', 'Air Conditioner', 2.2, true, false, false),
  ('22222222-2222-2222-2222-222222222222', 'pump', 'Pool / Water Pump', 1.1, true, true, true),
  ('22222222-2222-2222-2222-222222222222', 'light', 'Light', 0.15, true, true, true),
  ('22222222-2222-2222-2222-222222222222', 'fan', 'Fan', 0.08, true, true, true);

INSERT INTO public.activity_log (home_id, action, actor, carbon_intensity, created_at)
VALUES
  ('22222222-2222-2222-2222-222222222222', 'Washing Machine manually switched Off', 'user', 320, now() - INTERVAL '10 minutes'),
  ('22222222-2222-2222-2222-222222222222', 'Washing Machine manually switched On', 'user', 320, now() - INTERVAL '15 minutes'),
  ('22222222-2222-2222-2222-222222222222', 'EV Charger shifted to low-carbon window', 'auto', 145, now() - INTERVAL '2 hours'),
  ('22222222-2222-2222-2222-222222222222', 'EV Charger manually switched On', 'user', 320, now() - INTERVAL '5 hours');

INSERT INTO public.neighbours (home_id, display_name, house_label, lane, is_favourite, distance_m, current_need_kw, current_extra_kw)
VALUES
  ('22222222-2222-2222-2222-222222222222', 'Rehan', 'House 2', 'Maple', false, 25, 0.8, 0.0),
  ('22222222-2222-2222-2222-222222222222', 'Rahat', 'House 4', 'Palm', false, 30, 0.0, 1.4),
  ('22222222-2222-2222-2222-222222222222', 'Sunny', 'House 7', 'Palm', false, 45, 0.0, 1.8),
  ('22222222-2222-2222-2222-222222222222', 'Venu', 'House 8', 'Palm', false, 65, 0.9, 0.0),
  ('22222222-2222-2222-2222-222222222222', 'Ram Charan', 'House 6', 'Palm', false, 70, 0.4, 0.0),
  ('22222222-2222-2222-2222-222222222222', 'Ganesh', 'House 1', 'Maple', false, 85, 1.2, 0.0),
  ('22222222-2222-2222-2222-222222222222', 'Sushanth', 'House 5', 'Palm', false, 110, 1.5, 0.0);

INSERT INTO public.community_layouts (id, home_id, name, city, houses_count, ev_stations_count, grids_count)
VALUES (
  '33333333-3333-3333-3333-333333333333',
  '22222222-2222-2222-2222-222222222222',
  'Mahalakshmi Layout',
  'Bengaluru',
  8, 2, 1
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.community_nodes (layout_id, node_key, kind, label, owner_name, x, y, z, solar_kwp, live_kw, battery_percent, style_variant)
VALUES
  ('33333333-3333-3333-3333-333333333333', 'grid', 'grid', 'Grid', NULL, -65, 0, -20.5, 0, 8.9, NULL, 'substation'),
  ('33333333-3333-3333-3333-333333333333', 'house-1', 'house', 'House 1', 'Ganesh', -39, 0, -20.5, 6.0, 2.4, 72, 'tower'),
  ('33333333-3333-3333-3333-333333333333', 'house-2', 'house', 'House 2', 'Rehan', -13, 0, -20.5, 3.0, 1.8, 54, 'villa_modern'),
  ('33333333-3333-3333-3333-333333333333', 'house-3', 'house', 'My House', 'Abhi lash', 13, 0, -20.5, 5.2, 5.2, 78, 'my_house'),
  ('33333333-3333-3333-3333-333333333333', 'house-4', 'house', 'House 4', 'Rahat', 39, 0, -20.5, 5.0, 3.1, 84, 'terracotta'),
  ('33333333-3333-3333-3333-333333333333', 'ev-maple', 'ev_station', 'EV Maple', NULL, 65, 0, -20.5, 8.0, 14.8, 60, 'ev_maple'),
  ('33333333-3333-3333-3333-333333333333', 'ev-palm', 'ev_station', 'EV Palm', NULL, -65, 0, 20.5, 8.0, 14.8, 55, 'ev_palm'),
  ('33333333-3333-3333-3333-333333333333', 'house-5', 'house', 'House 5', 'Sushanth', -39, 0, 20.5, 2.5, 1.5, 40, 'gable'),
  ('33333333-3333-3333-3333-333333333333', 'house-6', 'house', 'House 6', 'Ram Charan', -13, 0, 20.5, 4.0, 2.1, 68, 'courtyard'),
  ('33333333-3333-3333-3333-333333333333', 'house-7', 'house', 'House 7', 'Sunny', 13, 0, 20.5, 3.6, 2.6, 82, 'shed'),
  ('33333333-3333-3333-3333-333333333333', 'house-8', 'house', 'House 8', 'Venu', 39, 0, 20.5, 3.2, 1.9, 61, 'stucco'),
  ('33333333-3333-3333-3333-333333333333', 'park', 'park', 'Park', NULL, 65, 0, 20.5, 0, 0, NULL, 'park');

INSERT INTO public.share_offers (home_id, counterparty_label, kw, duration_min, price_per_kwh, status, delivered_kwh, earned_rs, created_at)
VALUES
  ('22222222-2222-2222-2222-222222222222', 'Venu (House 8)', 1.0, 15, 3.40, 'done', 0.25, 0.85, now() - INTERVAL '1 hour'),
  ('22222222-2222-2222-2222-222222222222', 'Sushanth (House 5)', 1.0, 60, 2.85, 'done', 1.0, 2.85, now() - INTERVAL '3 hours'),
  ('22222222-2222-2222-2222-222222222222', 'Ganesh (House 1)', 1.0, 60, 2.85, 'cancelled', 0.0, 0.0, now() - INTERVAL '5 hours'),
  ('22222222-2222-2222-2222-222222222222', 'Ganesh (House 1)', 1.2, 60, 3.30, 'done', 1.2, 3.96, now() - INTERVAL '1 day');

INSERT INTO public.share_requests (target_home_id, counterparty_label, direction, kw, duration_min, price_per_kwh, status, saved_rs, created_at)
VALUES
  ('22222222-2222-2222-2222-222222222222', 'Rehan (House 2)', 'incoming', 1.0, 60, 2.90, 'pending', 4.10, now() - INTERVAL '12 minutes');

-- Seed 24h estimated energy readings for local development charts
INSERT INTO public.energy_readings (
  home_id, recorded_at, solar_kw, expected_solar_kw, home_kw,
  battery_percent, battery_kw, neighbours_kw, ev_kw, export_kw, import_kw, source
)
SELECT
  '22222222-2222-2222-2222-222222222222',
  date_trunc('day', now()) + (h || ' hours')::interval,
  CASE WHEN h BETWEEN 7 AND 17 THEN ROUND((4.2 * sin(pi() * (h - 6) / 12.0))::numeric, 2)::double precision ELSE 0 END,
  CASE WHEN h BETWEEN 7 AND 17 THEN ROUND((4.2 * sin(pi() * (h - 6) / 12.0))::numeric, 2)::double precision ELSE 0 END,
  CASE WHEN h BETWEEN 8 AND 21 THEN 1.4 ELSE 0.7 END,
  78,
  CASE WHEN h BETWEEN 9 AND 15 THEN 3.5 ELSE 0 END,
  CASE WHEN h BETWEEN 10 AND 15 THEN 0.3 ELSE 0 END,
  CASE WHEN h BETWEEN 11 AND 14 THEN 0.3 ELSE 0 END,
  0,
  CASE WHEN h NOT BETWEEN 7 AND 17 THEN 0.7 ELSE 0 END,
  'estimated'
FROM generate_series(0, 23) AS h;

-- Seed 24h grid forecast for IN-KA (local dev only)
INSERT INTO public.grid_forecast (
  grid_zone, hour, carbon_intensity, renewable_percent, carbon_free_percent,
  dominant_source, total_generation_gw, is_preliminary, fetched_at
)
SELECT
  'IN-KA',
  date_trunc('hour', now()) + (h || ' hours')::interval,
  CASE
    WHEN (EXTRACT(HOUR FROM date_trunc('hour', now()) + (h || ' hours')::interval))::int BETWEEN 11 AND 14 THEN 130
    WHEN (EXTRACT(HOUR FROM date_trunc('hour', now()) + (h || ' hours')::interval))::int BETWEEN 18 AND 22 THEN 320
    ELSE 245
  END,
  44,
  48,
  'Solar',
  18.2,
  true,
  now()
FROM generate_series(0, 23) AS h
ON CONFLICT (grid_zone, hour) DO NOTHING;
