-- Realtime publications & computed views (respecting invoker RLS)
ALTER PUBLICATION supabase_realtime ADD TABLE public.share_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.energy_readings;
ALTER PUBLICATION supabase_realtime ADD TABLE public.activity_log;
ALTER PUBLICATION supabase_realtime ADD TABLE public.appliances;

CREATE OR REPLACE VIEW public.home_weekly_savings
WITH (security_invoker = true) AS
SELECT
  h.id AS home_id,
  ROUND(COALESCE(SUM(er.solar_kw) * 0.72, 0)::numeric, 1)::double precision AS co2_avoided_kg,
  ROUND(COALESCE(SUM(er.solar_kw) * 7.0, 0)::numeric, 2)::double precision AS estimated_savings_rs,
  ROUND(COALESCE(SUM(er.solar_kw) * 0.72 / 20.0, 0)::numeric, 1)::double precision AS tree_offset,
  ROUND(COALESCE(SUM(er.solar_kw), 0)::numeric, 1)::double precision AS energy_shifted_kwh,
  (
    SELECT COUNT(*)::integer
    FROM public.activity_log al
    WHERE al.home_id = h.id
      AND al.actor = 'auto'
      AND al.created_at >= now() - INTERVAL '7 days'
  ) AS events_helped
FROM public.homes h
LEFT JOIN public.energy_readings er
  ON er.home_id = h.id
  AND er.recorded_at >= now() - INTERVAL '7 days'
GROUP BY h.id;

GRANT SELECT ON public.home_weekly_savings TO authenticated;
