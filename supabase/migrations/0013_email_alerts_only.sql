-- 0013_email_alerts_only.sql
-- Switch alert_preferences and alert_delivery_log from SMS to Email notifications only.

drop table if exists public.phone_otp_challenges cascade;

alter table public.alert_preferences
  add column if not exists email text not null default '',
  add column if not exists email_enabled boolean not null default true;

alter table public.alert_preferences
  drop column if exists phone_e164,
  drop column if exists phone_verified,
  drop column if exists sms_enabled;

alter table public.alert_delivery_log
  drop constraint if exists alert_delivery_log_channel_check;

update public.alert_delivery_log set channel = 'email' where channel <> 'email';

alter table public.alert_delivery_log
  alter column channel set default 'email',
  add constraint alert_delivery_log_channel_check check (channel = 'email');
