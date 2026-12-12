-- Device Connections with Vault secret isolation
CREATE TABLE public.device_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  home_id UUID NOT NULL REFERENCES public.homes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('inverter', 'meter')),
  brand TEXT NOT NULL,
  device_identifier TEXT NOT NULL DEFAULT '',
  endpoint_url TEXT,
  vault_secret_id UUID,
  consent_granted BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected', 'error')),
  last_synced_at TIMESTAMPTZ,
  UNIQUE (home_id, kind)
);

ALTER TABLE public.device_connections ENABLE ROW LEVEL SECURITY;

-- Column-level restriction: authenticated role can NEVER select vault_secret_id
REVOKE SELECT ON public.device_connections FROM anon, authenticated;
GRANT SELECT (id, home_id, kind, brand, device_identifier, endpoint_url, consent_granted, status, last_synced_at)
  ON public.device_connections TO authenticated;
GRANT DELETE ON public.device_connections TO authenticated;

CREATE POLICY "device_connections_select_own" ON public.device_connections
  FOR SELECT USING (public.is_home_owner(home_id));
CREATE POLICY "device_connections_delete_own" ON public.device_connections
  FOR DELETE USING (public.is_home_owner(home_id));

-- Server-only RPC for storing a secret in Vault (callable only by service_role)
CREATE OR REPLACE FUNCTION public.store_device_secret(p_name TEXT, p_secret TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = vault, public
AS $$
DECLARE
  v_id UUID;
BEGIN
  SELECT vault.create_secret(p_secret, p_name, 'HomeView device credential') INTO v_id;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.store_device_secret(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.store_device_secret(TEXT, TEXT) TO service_role;
