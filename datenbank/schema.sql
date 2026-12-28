-- Liegestütze 365: Online-Speicher. Im SQL Editor von Supabase einmal ausführen.
-- Die Tabellen liegen im Bereich „privat“, den die App nicht direkt erreicht.
-- Sie darf nur die vier Funktionen unten aufrufen.

create schema if not exists privat;
revoke all on schema privat from public;

create table if not exists privat.einstellungen (gruppencode_hash text not null);
create table if not exists privat.personen (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code_hash text not null unique,
  start date,
  angelegt timestamptz not null default now()
);
create unique index if not exists personen_name on privat.personen (lower(name));
create table if not exists privat.tage (
  person uuid not null references privat.personen on delete cascade,
  datum date not null,
  anzahl integer not null check (anzahl between 1 and 5000),
  primary key (person, datum)
);
alter table privat.einstellungen enable row level security;
alter table privat.personen enable row level security;
alter table privat.tage enable row level security;

create or replace function privat.heute() returns date
language sql stable set search_path = '' as
$$ select (now() at time zone 'Europe/Berlin')::date $$;

create or replace function privat.hash(code text) returns text
language sql immutable set search_path = '' as
$$ select encode(sha256(convert_to(upper(regexp_replace(coalesce(code, ''), '[^0-9A-Za-z]', '', 'g')), 'UTF8')), 'hex') $$;

create or replace function privat.wer(code text) returns uuid
language plpgsql stable set search_path = '' as $$
declare wer uuid;
begin
  select id into wer from privat.personen where code_hash = privat.hash(code);
  if wer is null then raise exception 'code_falsch'; end if;
  return wer;
end $$;

delete from privat.einstellungen;
insert into privat.einstellungen values (privat.hash('HIER_GRUPPENCODE'));

create or replace function public.beitreten(gruppe text, spitzname text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  n text := btrim(regexp_replace(coalesce(spitzname, ''), ' +', ' ', 'g'));
  c text := upper(left(replace(gen_random_uuid()::text, '-', ''), 16));
begin
  if not exists (select 1 from privat.einstellungen where gruppencode_hash = privat.hash(gruppe)) then
    raise exception 'gruppe_falsch';
  end if;
  if n !~ '^[[:alnum:]äöüÄÖÜß ._-]{2,20}$' then raise exception 'name_ungueltig'; end if;
  if (select count(*) from privat.personen) >= 1000 then raise exception 'voll'; end if;
  begin
    insert into privat.personen (name, code_hash) values (n, privat.hash(c));
  exception when unique_violation then raise exception 'name_vergeben';
  end;
  return regexp_replace(c, '(.{4})(.{4})(.{4})(.{4})', '\1-\2-\3-\4');
end $$;

-- Nimmt die Tage vom Handy an und gibt den gemeinsamen Stand zurück.
create or replace function public.abgleich(code text, neu jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  h date := privat.heute();
  k text; w jsonb; d date;
begin
  for k, w in select * from jsonb_each(case when jsonb_typeof(neu) = 'object' then neu else '{}'::jsonb end) limit 400 loop
    if k !~ '^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' or w::text !~ '^[1-9]\d{0,3}$' or w::text::int > 5000 then continue; end if;
    begin d := k::date; exception when others then continue; end;
    -- Bis zu sieben Tage nachreichen, falls das Handy kein Netz hatte.
    if d < date '2027-01-01' or d > h or d < h - 7 then continue; end if;
    insert into privat.tage values (p, d, w::text::int)
      on conflict (person, datum) do update set anzahl = greatest(privat.tage.anzahl, excluded.anzahl);
  end loop;
  update privat.personen set start = least(start, (select min(datum) from privat.tage where person = p)) where id = p;
  return (
    select jsonb_build_object('name', x.name, 'start', x.start, 'tage',
      coalesce((select jsonb_object_agg(datum, anzahl) from privat.tage where person = p), '{}'::jsonb))
    from privat.personen x where x.id = p);
end $$;

create or replace function public.rangliste(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  h date := privat.heute();
begin
  return (
    with fertig as (
      select t.person, t.datum, t.datum - (row_number() over (partition by t.person order by t.datum))::int as insel
      from privat.tage t join privat.personen x on x.id = t.person
      where t.anzahl >= t.datum - x.start + 1 and t.datum - x.start < 365
    ), serien as (
      -- Solange heute noch offen ist, gilt die Serie bis gestern.
      select person, count(*) as serie from fertig group by person, insel having max(datum) >= h - 1
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', x.name,
      'gruppe', case when coalesce(x.start, h) <= date '2027-01-01' then 'januar' else 'spaeter' end,
      'serie', coalesce(s.serie, 0),
      'gesamt', coalesce((select sum(anzahl) from privat.tage where person = x.id), 0),
      'heute', exists (select 1 from fertig f where f.person = x.id and f.datum = h),
      'ich', x.id = p) order by lower(x.name)), '[]'::jsonb)
    from privat.personen x left join serien s on s.person = x.id);
end $$;

create or replace function public.loeschen(code text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from privat.personen where id = privat.wer(code);
end $$;

revoke all on all tables in schema privat from public, anon, authenticated;
revoke all on all functions in schema privat from public, anon, authenticated;
revoke all on function public.beitreten(text, text), public.abgleich(text, jsonb), public.rangliste(text), public.loeschen(text) from public;
grant execute on function public.beitreten(text, text), public.abgleich(text, jsonb), public.rangliste(text), public.loeschen(text) to anon;
