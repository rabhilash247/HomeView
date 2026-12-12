-- Automatically provision profile, default home, and auto_sharing_settings on auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_home_id UUID;
BEGIN
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, ''), '@', 1),
    'Resident'
  );

  INSERT INTO public.profiles (id, full_name, organisation)
  VALUES (NEW.id, v_full_name, 'HomeView')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.homes (owner_id, name, resident_name)
  VALUES (NEW.id, 'My Home', v_full_name)
  RETURNING id INTO v_home_id;

  INSERT INTO public.auto_sharing_settings (home_id)
  VALUES (v_home_id)
  ON CONFLICT (home_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
