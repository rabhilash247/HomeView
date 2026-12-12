-- Restrict SECURITY DEFINER helper and trigger functions from direct public/anon RPC calls
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_home_owner(UUID) FROM anon;
