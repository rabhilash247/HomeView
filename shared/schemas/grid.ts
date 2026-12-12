import { z } from 'zod';

export const GridForecastPointSchema = z.object({
  hour: z.string(),
  carbon_intensity: z.number(),
  renewable_percent: z.number(),
  carbon_free_percent: z.number(),
  dominant_source: z.string().nullable().optional(),
  total_generation_gw: z.number().nullable().optional(),
  is_preliminary: z.boolean().optional(),
  fetched_at: z.string(),
});

export const GridStatusRequestSchema = z.object({
  grid_zone: z.string().min(2).max(16),
});

export const GridStatusResponseSchema = z.object({
  status: z.enum(['ok', 'unavailable']),
  grid_zone: z.string(),
  zone_name: z.string(),
  current: GridForecastPointSchema.nullable(),
  forecast: z.array(GridForecastPointSchema),
  message: z.string().optional(),
});

export type GridForecastPoint = z.infer<typeof GridForecastPointSchema>;
export type GridStatusRequest = z.infer<typeof GridStatusRequestSchema>;
export type GridStatusResponse = z.infer<typeof GridStatusResponseSchema>;
