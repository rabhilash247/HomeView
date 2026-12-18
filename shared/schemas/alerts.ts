import { z } from 'zod';

export const EmailAlertPreferencesSchema = z.object({
  home_id: z.string().uuid(),
  email: z.string().email(),
  email_enabled: z.boolean(),
});

export const TestEmailAlertSchema = z.object({
  home_id: z.string().uuid(),
  subject: z.string().min(3).max(160).optional(),
  message: z.string().min(4).max(500).optional(),
});

export type EmailAlertPreferences = z.infer<typeof EmailAlertPreferencesSchema>;
export type TestEmailAlertRequest = z.infer<typeof TestEmailAlertSchema>;
