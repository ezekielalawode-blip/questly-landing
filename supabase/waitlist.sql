-- Questly waitlist: run this once in Supabase → SQL Editor → New query → Run.
--
-- Design: the table is locked away from the public (RLS on, no policies, no grants).
-- Visitors can only call ONE function, join_waitlist(), which validates the email,
-- stores the signup, credits the referrer and returns the visitor's place in line.
-- Nobody visiting the site can read the list. You read it in Table Editor → waitlist.

create table if not exists public.waitlist (
  id          bigint generated always as identity primary key,
  email       text        not null unique
              check (length(email) <= 254 and email = lower(email)
                     and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'),
  role        text        check (role in ('founder', 'researcher', 'student', 'agency', 'other')),
  ref_code    text        not null unique,
  referred_by text        references public.waitlist (ref_code) on delete set null,
  source      text        check (length(source) <= 64),
  created_at  timestamptz not null default now()
);

create index if not exists waitlist_referred_by_idx on public.waitlist (referred_by);

alter table public.waitlist enable row level security;
revoke all on public.waitlist from anon, authenticated;

-- Place in line: people with more referrals move up; ties go to whoever joined first.
create or replace function public.waitlist_position(p_code text)
returns table (place bigint, referrals bigint, total bigint)
language sql stable security definer set search_path = public as $$
  with counts as (
    select w.ref_code, w.created_at, w.id, count(r.id) as refs
    from waitlist w
    left join waitlist r on r.referred_by = w.ref_code
    group by w.ref_code, w.created_at, w.id
  ),
  ranked as (
    select ref_code, refs,
           row_number() over (order by refs desc, created_at asc, id asc) as place,
           count(*) over () as total
    from counts
  )
  select place, refs, total from ranked where ref_code = p_code;
$$;

create or replace function public.join_waitlist(
  p_email       text,
  p_role        text default null,
  p_referred_by text default null,
  p_source      text default null
)
returns table (ref_code text, place bigint, referrals bigint, total bigint, already_joined boolean)
language plpgsql volatile security definer set search_path = public as $$
declare
  v_email    text := lower(trim(coalesce(p_email, '')));
  v_role     text := lower(trim(coalesce(p_role, '')));
  v_referrer text;
  v_code     text;
  v_existing boolean := false;
begin
  if length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  if v_role not in ('founder', 'researcher', 'student', 'agency', 'other') then
    v_role := null;
  end if;

  select w.ref_code into v_code from waitlist w where w.email = v_email;

  if v_code is not null then
    v_existing := true;
  else
    -- Only accept a referral code that really exists.
    select w.ref_code into v_referrer from waitlist w
     where w.ref_code = upper(trim(coalesce(p_referred_by, '')));

    loop
      v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 7));
      begin
        insert into waitlist (email, role, ref_code, referred_by, source)
        values (v_email, v_role, v_code, v_referrer, left(nullif(trim(coalesce(p_source, '')), ''), 64));
        exit;
      exception when unique_violation then
        -- Either the code collided (try a new one) or the same email joined a moment ago.
        select w.ref_code into v_code from waitlist w where w.email = v_email;
        if v_code is not null then
          v_existing := true;
          exit;
        end if;
      end;
    end loop;
  end if;

  return query
    select v_code, p.place, p.referrals, p.total, v_existing
    from waitlist_position(v_code) p;
end;
$$;

revoke all on function public.waitlist_position(text) from public, anon, authenticated;
revoke all on function public.join_waitlist(text, text, text, text) from public;
grant execute on function public.join_waitlist(text, text, text, text) to anon, authenticated;
