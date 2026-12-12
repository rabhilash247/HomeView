import { z } from 'zod';

export const ShareStatusSchema = z.enum(['pending', 'accepted', 'done', 'cancelled']);

export const CreateShareOfferSchema = z.object({
  home_id: z.string().uuid(),
  counterparty_home_id: z.string().uuid().nullable().optional(),
  counterparty_label: z.string().min(1).max(80),
  kw: z.number().min(0.5).max(15),
  duration_min: z.number().int().min(15).max(240),
  price_per_kwh: z.number().min(2.85).max(6.5),
  allow_battery: z.boolean().default(false),
  note: z.string().max(80).optional().default(''),
});

export const CreateShareRequestSchema = z.object({
  requester_home_id: z.string().uuid(),
  target_home_id: z.string().uuid().nullable().optional(),
  counterparty_label: z.string().min(1).max(80),
  kw: z.number().min(0.5).max(10),
  duration_min: z.number().int().min(15).max(240),
  start_at: z.string(),
  price_per_kwh: z.number().min(2.85).max(6.5),
  note: z.string().max(80).optional().default(''),
});

export type ShareStatus = z.infer<typeof ShareStatusSchema>;
export type CreateShareOffer = z.infer<typeof CreateShareOfferSchema>;
export type CreateShareRequest = z.infer<typeof CreateShareRequestSchema>;
