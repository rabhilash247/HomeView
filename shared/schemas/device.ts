import { z } from 'zod';

export const DeviceConnectRequestSchema = z.object({
  home_id: z.string().uuid(),
  kind: z.enum(['inverter', 'meter']),
  brand: z.string().min(1).max(64),
  device_identifier: z.string().max(128).optional().default(''),
  endpoint_url: z.string().url().optional().or(z.literal('')),
  access_key: z.string().min(4).max(512),
  consent_granted: z.literal(true),
});

export const DeviceConnectResponseSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(['inverter', 'meter']),
  brand: z.string(),
  device_identifier: z.string(),
  status: z.enum(['connected', 'disconnected', 'error']),
  last_synced_at: z.string().nullable(),
});

export const DeviceSyncRequestSchema = z.object({
  home_id: z.string().uuid(),
  fault_mode: z
    .enum(['none', 'cable_chewed', 'string_wire_chewed', 'partial_shading', 'dirty_panels'])
    .optional()
    .default('none'),
});

export const DeviceSyncResponseSchema = z.object({
  source: z.enum(['device', 'estimated']),
  recorded_at: z.string(),
  solar_kw: z.number(),
  expected_solar_kw: z.number(),
  home_kw: z.number(),
  battery_percent: z.number(),
  battery_kw: z.number(),
  export_kw: z.number(),
});

export type DeviceConnectRequest = z.infer<typeof DeviceConnectRequestSchema>;
export type DeviceConnectResponse = z.infer<typeof DeviceConnectResponseSchema>;
export type DeviceSyncRequest = z.infer<typeof DeviceSyncRequestSchema>;
export type DeviceSyncResponse = z.infer<typeof DeviceSyncResponseSchema>;
