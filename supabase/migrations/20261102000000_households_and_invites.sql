-- =============================================================================
-- Chunk 1: profiles, households, membership and invitations.
--
-- Security model
--   * Row-level security (RLS) is enabled on every table.
--   * Signed-in users can only READ rows for households where they are an
--     ACTIVE member. Removed members lose access immediately.
--   * All multi-step WRITES go through the functions at the bottom of this file.
--     Each one re-checks who is calling (auth.uid()) and what they may do,
--     so the browser is never trusted.
--   * Helper functions live in the `private` schema, which the Supabase API
--     does not expose.
-- =============================================================================

create schema if not exists private;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  created_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  -- IANA time zone name. All due/overdue maths uses this (see docs/decisions.md).
  timezone text not null default 'Europe/Helsinki',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('creator', 'member')),
  status text not null default 'active' check (status in ('active', 'removed')),
  joined_at timestamptz not null default now(),
  removed_at timestamptz,
  unique (household_id, user_id),
  check ((status = 'removed') = (removed_at is not null))
);

-- MVP: a user can be an active member of only one household.
create unique index household_members_one_active_household
  on public.household_members (user_id) where status = 'active';
-- Exactly one creator per household.
create unique index household_members_one_creator
  on public.household_members (household_id) where role = 'creator';
create index household_members_household_idx on public.household_members (household_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and email like '%_@_%'),
  -- SHA-256 of the secret token in the invite link. The raw token is never stored.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index invites_household_idx on public.invites (household_id);

-- -----------------------------------------------------------------------------
-- Helper functions used by policies (SECURITY DEFINER so they can look at
-- household_members without being blocked by its own RLS policy).
-- -----------------------------------------------------------------------------

create function private.is_member(hid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

create function private.is_creator(hid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = auth.uid()
      and m.status = 'active' and m.role = 'creator'
  );
$$;

-- True for yourself, and for anyone (current or former) in a household where
-- you are an active member, so names still show in completion history.
create function private.shares_household(other uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select other = auth.uid() or exists (
    select 1
    from public.household_members me
    join public.household_members them on them.household_id = me.household_id
    where me.user_id = auth.uid() and me.status = 'active' and them.user_id = other
  );
$$;

revoke all on function private.is_member(uuid), private.is_creator(uuid),
  private.shares_household(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_member(uuid), private.is_creator(uuid),
  private.shares_household(uuid) to authenticated;

-- Every new auth user gets an (empty) profile.
create function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Row-level security
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.invites enable row level security;

-- Start from nothing, then grant only what is needed. Writes not granted here
-- can only happen through the functions below.
revoke all on public.profiles, public.households, public.household_members, public.invites
  from anon, authenticated;
grant select on public.profiles, public.households, public.household_members, public.invites
  to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant update (name) on public.households to authenticated;

create policy "profiles: read self and housemates" on public.profiles
  for select to authenticated using (private.shares_household(id));
create policy "profiles: update self" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "households: members read" on public.households
  for select to authenticated using (private.is_member(id));
create policy "households: creator renames" on public.households
  for update to authenticated
  using (private.is_creator(id)) with check (private.is_creator(id));

create policy "members: members read" on public.household_members
  for select to authenticated using (private.is_member(household_id));

create policy "invites: creator reads" on public.invites
  for select to authenticated using (private.is_creator(household_id));

-- -----------------------------------------------------------------------------
-- Actions. Errors meant for the user use SQLSTATE codes starting with 'HK'
-- so the app can show their message; anything else shows a generic error.
-- -----------------------------------------------------------------------------

create function public.create_household(p_name text, p_display_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  hid uuid;
begin
  if uid is null then
    raise exception 'Please sign in first.' using errcode = 'HK401';
  end if;
  if char_length(btrim(coalesce(p_display_name, ''))) not between 1 and 60 then
    raise exception 'Please enter your name (up to 60 characters).' using errcode = 'HK400';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 60 then
    raise exception 'Please enter a household name (up to 60 characters).' using errcode = 'HK400';
  end if;
  if exists (select 1 from public.household_members where user_id = uid and status = 'active') then
    raise exception 'You already belong to a household.' using errcode = 'HK409';
  end if;

  insert into public.households (name, created_by) values (btrim(p_name), uid) returning id into hid;
  insert into public.household_members (household_id, user_id, role) values (hid, uid, 'creator');
  insert into public.profiles (id, display_name) values (uid, btrim(p_display_name))
    on conflict (id) do update set display_name = excluded.display_name;
  return hid;
end;
$$;

create function public.create_invite(p_household uuid, p_email text, p_token_hash text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_id uuid;
begin
  if not private.is_creator(p_household) then
    raise exception 'Only the person who created the household can invite people.' using errcode = 'HK403';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address.' using errcode = 'HK400';
  end if;
  if exists (
    select 1 from public.household_members m join auth.users u on u.id = m.user_id
    where m.household_id = p_household and m.status = 'active' and lower(u.email) = v_email
  ) then
    raise exception 'That person is already in your household.' using errcode = 'HK409';
  end if;
  if (select count(*) from public.invites
      where household_id = p_household and accepted_at is null and revoked_at is null
        and expires_at > now()) >= 20 then
    raise exception 'Too many open invites. Cancel some first.' using errcode = 'HK429';
  end if;

  -- A new invite replaces any earlier open invite to the same address.
  update public.invites set revoked_at = now()
  where household_id = p_household and email = v_email
    and accepted_at is null and revoked_at is null;

  insert into public.invites (household_id, email, token_hash, expires_at, created_by)
  values (p_household, v_email, p_token_hash, now() + interval '7 days', auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

create function public.revoke_invite(p_invite uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  hid uuid;
begin
  select household_id into hid from public.invites where id = p_invite;
  if hid is null or not private.is_creator(hid) then
    raise exception 'Invite not found.' using errcode = 'HK404';
  end if;
  update public.invites set revoked_at = now()
  where id = p_invite and accepted_at is null and revoked_at is null;
end;
$$;

-- Lets the invite page show who invited you before you sign in.
-- Only someone holding the secret link can look an invite up.
create function public.get_invite(p_token_hash text)
returns table (household_name text, invited_by text, email text, status text)
language sql stable security definer set search_path = ''
as $$
  select h.name,
         coalesce(nullif(p.display_name, ''), 'A housemate'),
         i.email,
         case
           when i.revoked_at is not null then 'revoked'
           when i.accepted_at is not null then 'used'
           when i.expires_at <= now() then 'expired'
           else 'valid'
         end
  from public.invites i
  join public.households h on h.id = i.household_id
  left join public.profiles p on p.id = i.created_by
  where i.token_hash = p_token_hash;
$$;

create function public.accept_invite(p_token_hash text, p_display_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_email text;
  inv public.invites%rowtype;
begin
  if uid is null then
    raise exception 'Please sign in first.' using errcode = 'HK401';
  end if;
  select lower(email) into v_email from auth.users where id = uid;

  select * into inv from public.invites where token_hash = p_token_hash for update;
  if not found then
    raise exception 'This invite link is not valid.' using errcode = 'HK404';
  elsif inv.revoked_at is not null then
    raise exception 'This invite was cancelled. Ask for a new one.' using errcode = 'HK410';
  elsif inv.accepted_at is not null then
    raise exception 'This invite has already been used.' using errcode = 'HK410';
  elsif inv.expires_at <= now() then
    raise exception 'This invite has expired. Ask for a new one.' using errcode = 'HK410';
  elsif inv.email is distinct from v_email then
    raise exception 'This invite was sent to %. Sign in with that email address to accept it.', inv.email
      using errcode = 'HK403';
  end if;

  if exists (select 1 from public.household_members where user_id = uid and status = 'active') then
    raise exception 'You already belong to a household.' using errcode = 'HK409';
  end if;

  -- Re-joining after removal reactivates the old membership row, keeping history.
  insert into public.household_members (household_id, user_id, role)
  values (inv.household_id, uid, 'member')
  on conflict (household_id, user_id) do update
    set status = 'active', removed_at = null, joined_at = now();

  update public.invites set accepted_at = now(), accepted_by = uid where id = inv.id;

  if char_length(btrim(coalesce(p_display_name, ''))) between 1 and 60 then
    insert into public.profiles (id, display_name) values (uid, btrim(p_display_name))
      on conflict (id) do update set display_name = excluded.display_name;
  end if;
  return inv.household_id;
end;
$$;

create function public.remove_member(p_household uuid, p_user uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_creator(p_household) then
    raise exception 'Only the person who created the household can remove members.' using errcode = 'HK403';
  end if;
  if p_user = auth.uid() then
    raise exception 'You can''t remove yourself.' using errcode = 'HK400';
  end if;
  update public.household_members set status = 'removed', removed_at = now()
  where household_id = p_household and user_id = p_user and status = 'active';
  if not found then
    raise exception 'That person is not an active member.' using errcode = 'HK404';
  end if;
  -- Chunk 3 will also return the removed member's future chores to the rotation here.
end;
$$;

create function public.delete_household(p_household uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_creator(p_household) then
    raise exception 'Only the person who created the household can delete it.' using errcode = 'HK403';
  end if;
  delete from public.households where id = p_household;
end;
$$;

-- Functions are executable by PUBLIC by default; lock them down.
revoke all on function
  public.create_household(text, text),
  public.create_invite(uuid, text, text),
  public.revoke_invite(uuid),
  public.get_invite(text),
  public.accept_invite(text, text),
  public.remove_member(uuid, uuid),
  public.delete_household(uuid)
from public, anon;

grant execute on function
  public.create_household(text, text),
  public.create_invite(uuid, text, text),
  public.revoke_invite(uuid),
  public.get_invite(text),
  public.accept_invite(text, text),
  public.remove_member(uuid, uuid),
  public.delete_household(uuid)
to authenticated;

grant execute on function public.get_invite(text) to anon;
