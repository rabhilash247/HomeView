import { z } from 'zod';

export const AssistantContextSchema = z.object({
  grid_zone: z.string().optional(),
  carbon_intensity: z.number().nullable().optional(),
  battery_percent: z.number().nullable().optional(),
  solar_kw: z.number().nullable().optional(),
  home_kw: z.number().nullable().optional(),
  active_appliances: z.number().optional(),
  total_appliances: z.number().optional(),
  active_flows_count: z.number().optional(),
  location_label: z.string().optional(),
});

export const AssistantRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      })
    )
    .max(20)
    .optional()
    .default([]),
  context: AssistantContextSchema.optional(),
  language: z.enum(['en', 'hi', 'te', 'kn']).optional().default('en'),
});

export const AssistantResponseSchema = z.object({
  status: z.enum(['ok', 'not_configured', 'error']),
  reply: z.string(),
  suggested_chips: z.array(z.string()).optional().default([]),
});

export type AssistantContext = z.infer<typeof AssistantContextSchema>;
export type AssistantRequest = z.infer<typeof AssistantRequestSchema>;
export type AssistantResponse = z.infer<typeof AssistantResponseSchema>;
