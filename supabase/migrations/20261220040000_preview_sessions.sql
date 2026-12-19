-- Encrypted, time-limited preview sessions. No API table grants or lookup by UID.
do $migration$
begin
create table tap_private.preview_sessions (
  lookup_hash bytea primary key,
  sealed text not null check(octet_length(sealed) between 48 and 65536),
  expires_at timestamptz not null default clock_timestamp()+interval '8 hours',
  lease uuid,
  lease_until timestamptz
);
alter table tap_private.preview_sessions enable row level security;
revoke all on tap_private.preview_sessions from public,anon,authenticated,service_role;
create index preview_session_cleanup on tap_private.preview_sessions(expires_at);

-- Check the actual Auth session as well as the allowlist, even for unexpired JWTs.
create function public.preview_identity() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',p.id,'name',p.full_name,'role',public.preview_role(),'email',p.email)
  from public.profiles p join auth.sessions s on s.user_id=p.id
  where p.id=auth.uid() and s.id=(auth.jwt()->>'session_id')::uuid
    and (s.not_after is null or s.not_after>now()) and public.preview_role() is not null
$$;
revoke all on function public.preview_identity() from public,anon,authenticated,service_role;
grant execute on function public.preview_identity() to authenticated;

-- The browser never receives proof. Only the server can derive it from a cookie.
-- Expired JWTs cannot authenticate a refresh, so reads require the independent
-- 256-bit capability. A new vault always requires a live, allowlisted JWT.
create function public.preview_store(op text, proof text, owner_id uuid default null,
  ciphertext text default null, next_proof text default null) returns text
language plpgsql security definer set search_path='' as $$
declare
  k bytea:=sha256(convert_to(proof,'UTF8'));
  row_data tap_private.preview_sessions;
begin
  if proof is null or proof !~ '^[0-9a-f]{64}$' then return null; end if;
  if op='create' then
    if public.preview_identity() is null then raise insufficient_privilege; end if;
    delete from tap_private.preview_sessions where expires_at<=clock_timestamp();
    insert into tap_private.preview_sessions(lookup_hash,sealed) values(k,ciphertext);
    return 'ok';
  end if;

  if op='read' then
    select * into row_data from tap_private.preview_sessions where lookup_hash=k;
    if not found then return null; end if;
    if row_data.expires_at<=clock_timestamp() then
      delete from tap_private.preview_sessions where lookup_hash=k and expires_at<=clock_timestamp();
      return null;
    end if;
    if row_data.lease_until>clock_timestamp() then return 'busy'; end if;
    return row_data.sealed;
  end if;

  if owner_id is null then return null; end if;
  if op='claim' then
    update tap_private.preview_sessions set lease=owner_id,lease_until=clock_timestamp()+interval '45 seconds'
      where lookup_hash=k and expires_at>clock_timestamp() and (lease_until is null or lease_until<=clock_timestamp())
      returning * into row_data;
    if found then return row_data.sealed; end if;
    if exists(select from tap_private.preview_sessions where lookup_hash=k and expires_at>clock_timestamp()) then return 'busy'; end if;
    return null;
  elsif op='close' then
    delete from tap_private.preview_sessions where lookup_hash=k and lease=owner_id and lease_until>clock_timestamp();
  elsif op='save' then
    if next_proof is null or next_proof !~ '^[0-9a-f]{64}$' then return null; end if;
    update tap_private.preview_sessions set lookup_hash=sha256(convert_to(next_proof,'UTF8')),
      sealed=ciphertext,lease=null,lease_until=null
      where lookup_hash=k and lease=owner_id and lease_until>clock_timestamp() and expires_at>clock_timestamp();
  else return null;
  end if;
  if found then return 'ok'; end if;
  return null;
end $$;
revoke all on function public.preview_store(text,text,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.preview_store(text,text,uuid,text,text) to anon,authenticated;
end $migration$;
