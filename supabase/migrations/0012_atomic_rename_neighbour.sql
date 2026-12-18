-- 0012_atomic_rename_neighbour.sql
-- Atomically renames a neighbour across neighbours, 3D community_nodes,
-- share_offers, and share_requests in a single transaction.

create or replace function public.rename_neighbour_atomic(
  p_neighbour_id uuid,
  p_new_name text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_home_id uuid;
  v_house_label text;
  v_old_name text;
  v_clean_name text;
  v_old_full text;
  v_new_full text;
begin
  v_clean_name := trim(p_new_name);
  if v_clean_name = '' then
    raise exception 'Nickname cannot be empty';
  end if;

  select n.home_id, n.house_label, n.display_name
    into v_home_id, v_house_label, v_old_name
  from public.neighbours n
  join public.homes h on h.id = n.home_id
  where n.id = p_neighbour_id
    and h.owner_id = auth.uid()
  for update;

  if not found then
    raise exception 'Neighbour not found or unauthorized';
  end if;

  v_old_full := v_old_name || ' (' || v_house_label || ')';
  v_new_full := v_clean_name || ' (' || v_house_label || ')';

  -- 1. Update neighbours list (Home Flow, Energy Share Share/Ask chips)
  update public.neighbours
  set display_name = v_clean_name
  where id = p_neighbour_id;

  -- 2. Update 3D Colony node owner_name (3D tooltips & selected building card)
  update public.community_nodes cn
  set owner_name = v_clean_name
  from public.community_layouts cl
  where cn.layout_id = cl.id
    and cl.home_id = v_home_id
    and cn.label = v_house_label;

  -- 3. Update Energy Share offers & history labels
  update public.share_offers
  set counterparty_label = v_new_full
  where home_id = v_home_id
    and (counterparty_label = v_old_full or counterparty_label = v_old_name);

  -- 4. Update Energy Share requests & Notification Bell labels
  update public.share_requests
  set counterparty_label = v_new_full
  where (requester_home_id = v_home_id or target_home_id = v_home_id)
    and (counterparty_label = v_old_full or counterparty_label = v_old_name);
end;
$$;

revoke all on function public.rename_neighbour_atomic(uuid, text) from public;
grant execute on function public.rename_neighbour_atomic(uuid, text) to authenticated;
