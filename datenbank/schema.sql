-- Liegestütze 365: Online-Speicher. Im SQL Editor von Supabase einmal ausführen.
-- Die Tabellen liegen im Bereich „privat“, den die App nicht direkt erreicht.
-- Sie darf nur die freigegebenen Funktionen unten aufrufen.

create schema if not exists privat;
revoke all on schema privat from public;

-- Für die Passwörter. Bei Supabase ist das schon da.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists privat.einstellungen (gruppencode_hash text not null);
alter table privat.einstellungen add column if not exists anmeldung_offen boolean not null default true;
create table if not exists privat.personen (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code_hash text not null unique,
  start date,
  angelegt timestamptz not null default now()
);
create unique index if not exists personen_name on privat.personen (lower(name));
-- Konten aus der Testphase haben noch keins.
alter table privat.personen add column if not exists passwort text;
-- Jedes Handy bekommt beim Anmelden einen eigenen Zugang.
create table if not exists privat.zugaenge (
  code_hash text primary key,
  person uuid not null references privat.personen on delete cascade,
  seit timestamptz not null default clock_timestamp()
);
create index if not exists zugaenge_person on privat.zugaenge (person);
create table if not exists privat.fehlversuche (name text not null, wann timestamptz not null default now());
alter table privat.zugaenge enable row level security;
alter table privat.fehlversuche enable row level security;
create table if not exists privat.tage (
  person uuid not null references privat.personen on delete cascade,
  datum date not null,
  anzahl integer not null check (anzahl between 1 and 5000),
  primary key (person, datum)
);
create table if not exists privat.bestwerte (
  person uuid not null references privat.personen on delete cascade,
  art text not null,
  wert integer not null,
  primary key (person, art)
);
create table if not exists privat.versuche (
  person uuid not null references privat.personen on delete cascade,
  start date not null,
  aus integer not null,
  primary key (person, start)
);
create table if not exists privat.saetze (
  id uuid primary key,
  person uuid not null references privat.personen on delete cascade,
  datum date not null,
  beginn timestamptz not null,
  dauer integer not null check (dauer between 0 and 86400),
  anzahl integer not null check (anzahl between 1 and 5000),
  art text
);
create index if not exists saetze_person on privat.saetze (person, datum);
create table if not exists privat.wettbewerbe (
  id uuid primary key,
  name text not null,
  art text not null,
  ziel integer not null,
  plus integer not null,
  start date not null,
  ende date not null,
  hoechstens integer,
  von uuid references privat.personen on delete set null
);
create table if not exists privat.teilnahmen (
  wettbewerb uuid not null references privat.wettbewerbe on delete cascade,
  person uuid not null references privat.personen on delete cascade,
  primary key (wettbewerb, person)
);
create table if not exists privat.gruppen (
  id uuid primary key,
  name text not null,
  einladung text not null unique,
  angelegt timestamptz not null default now()
);
create table if not exists privat.mitglieder (
  gruppe uuid not null references privat.gruppen on delete cascade,
  person uuid not null references privat.personen on delete cascade,
  leitung boolean not null default false,
  seit timestamptz not null default clock_timestamp(),
  primary key (gruppe, person)
);
create table if not exists privat.zurufe (
  von uuid not null references privat.personen on delete cascade,
  an uuid not null references privat.personen on delete cascade,
  datum date not null,
  zuruf integer not null check (zuruf between 1 and 8),
  primary key (von, an)
);
-- Früher gab es nur vier Zurufe.
alter table privat.zurufe drop constraint if exists zurufe_zuruf_check;
alter table privat.zurufe add constraint zurufe_zuruf_check check (zuruf between 1 and 8);
create table if not exists privat.feedback (
  id uuid primary key,
  person uuid not null references privat.personen on delete cascade,
  art text not null,
  inhalt text not null,
  geraet text not null,
  version text not null,
  am timestamptz not null default now(),
  gelesen boolean not null default false,
  antwort text,
  antwort_gelesen boolean not null default false,
  erledigt boolean not null default false
);
create index if not exists feedback_person on privat.feedback (person, am);
-- Tage, an denen die App schuld war. Sie gelten als geschafft, Liegestütze kommen keine dazu.
create table if not exists privat.gutschriften (
  person uuid not null references privat.personen on delete cascade,
  datum date not null,
  primary key (person, datum)
);
alter table privat.gutschriften enable row level security;
create table if not exists privat.postfach (person uuid primary key references privat.personen on delete cascade);
alter table privat.feedback enable row level security;
alter table privat.postfach enable row level security;
alter table privat.bestwerte enable row level security;
alter table privat.zurufe enable row level security;
alter table privat.versuche enable row level security;
alter table privat.saetze enable row level security;
alter table privat.wettbewerbe enable row level security;
alter table privat.teilnahmen enable row level security;
alter table privat.gruppen enable row level security;
alter table privat.mitglieder enable row level security;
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
  if wer is null then select person into wer from privat.zugaenge where code_hash = privat.hash(code); end if;
  if wer is null then raise exception 'code_falsch'; end if;
  return wer;
end $$;

-- Erster nicht geschaffter Tag eines Versuchs, der heute beginnt oder früher begann. Heute ist noch offen.
create or replace function privat.aus(wer uuid, von date) returns integer
language sql stable set search_path = '' as $$
  select min(i) from generate_series(1, case when von is null then 0 else least(365, privat.heute() - von) end) i
  left join privat.tage t on t.person = wer and t.datum = von + (i - 1)
  where coalesce(t.anzahl, 0) < i
    and not exists (select 1 from privat.gutschriften g where g.person = wer and g.datum = von + (i - 1))
$$;

-- Ohne Mitglieder verschwindet eine Gruppe. Fehlt die Leitung, übernimmt das älteste Mitglied.
create or replace function privat.aufraeumen() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from privat.mitglieder where gruppe = old.gruppe) then
    delete from privat.gruppen where id = old.gruppe;
  elsif not exists (select 1 from privat.mitglieder where gruppe = old.gruppe and leitung) then
    update privat.mitglieder set leitung = true where gruppe = old.gruppe and person =
      (select m.person from privat.mitglieder m where m.gruppe = old.gruppe order by m.seit, m.person limit 1);
  end if;
  return null;
end $$;
create or replace trigger aufraeumen after delete on privat.mitglieder
  for each row execute function privat.aufraeumen();

create or replace function privat.neue_einladung() returns text
language sql volatile set search_path = '' as
$$ select upper(left(replace(gen_random_uuid()::text, '-', ''), 12) || right(gen_random_uuid()::text, 4)) $$;

create or replace function privat.gruppe_zu(einladung text) returns uuid
language sql stable set search_path = '' as
$$ select g.id from privat.gruppen g where g.einladung = upper(regexp_replace($1, '[^0-9A-Za-z]', '', 'g')) $$;

create or replace function privat.aufnehmen(g uuid, p uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform 1 from privat.gruppen where id = g for update;
  if exists (select 1 from privat.mitglieder where gruppe = g and person = p) then return; end if;
  if (select count(*) from privat.mitglieder where person = p) >= 10 then raise exception 'zu_viele_gruppen'; end if;
  if (select count(*) from privat.mitglieder where gruppe = g) >= 200 then raise exception 'voll'; end if;
  insert into privat.mitglieder (gruppe, person) values (g, p);
end $$;

-- Steht hier noch der Platzhalter, bleibt der bisherige Gruppencode gültig.
do $$ begin
  if 'HIER_GRUPPENCODE' <> 'HIER_' || 'GRUPPENCODE' then
    delete from privat.einstellungen;
    insert into privat.einstellungen values (privat.hash('HIER_GRUPPENCODE'));
  end if;
end $$;

-- Wer die Rückmeldungen liest. Mit dem Platzhalter bleibt es, wie es ist.
do $$
declare p uuid;
begin
  if 'HIER_POSTFACH_NAME' <> 'HIER_' || 'POSTFACH_NAME' then
    select id into p from privat.personen where lower(name) = lower('HIER_POSTFACH_NAME');
    if p is null then raise exception 'Spitzname für das Postfach nicht gefunden'; end if;
    delete from privat.postfach;
    insert into privat.postfach values (p);
  end if;
end $$;

-- Fängt das Gröbste ab, den Rest entfernt die Verwaltung.
create or replace function privat.unerlaubt(n text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  -- Ziffern als Buchstaben lesen und lange Wiederholungen kürzen.
  t text := regexp_replace(translate(lower(n), '013457', 'oieast'), '(.)\1{2,}', '\1', 'g');
  alles text := regexp_replace(t, '[^[:alpha:]äöüß]', '', 'g');
begin
  return alles ~ '(hitler|siegheil|holocaust|hurensohn|wichser|fotze|schlampe|missgeburt|arschloch|schwuchtel|kanake|nigger|nigga|faggot|fuck|bitch|vergewaltig|porno|kinderfick)'
    or alles in ('onemore', 'onemoreteam')
    or exists (select 1 from regexp_split_to_table(t, '[^[:alpha:]äöüß]+') w where w in
      ('arsch', 'nazi', 'nazis', 'hure', 'nutte', 'fick', 'ficken', 'ficker', 'penis', 'neger', 'spast', 'sex',
       'admin', 'administrator', 'moderator', 'support'));
end $$;

create or replace function privat.name_pruefen(roh text) returns text
language plpgsql immutable set search_path = '' as $$
declare n text := btrim(regexp_replace(coalesce(roh, ''), ' +', ' ', 'g'));
begin
  if n !~ '^[[:alnum:]äöüÄÖÜß ._-]{2,20}$' then raise exception 'name_ungueltig'; end if;
  if privat.unerlaubt(n) then raise exception 'name_unerlaubt'; end if;
  return n;
end $$;

create or replace function privat.platz_pruefen() returns void
language plpgsql stable set search_path = '' as $$
begin
  if exists (select 1 from privat.einstellungen where not anmeldung_offen) then raise exception 'anmeldung_zu'; end if;
  if (select count(*) from privat.personen) >= 1000 then raise exception 'voll'; end if;
  if (select count(*) from privat.personen where angelegt > now() - interval '1 hour') >= 100 then
    raise exception 'zu_viele';
  end if;
end $$;

-- Mehr als 72 Bytes wertet die Verschlüsselung nicht aus.
create or replace function privat.verschluesselt(passwort text) returns text
language plpgsql volatile set search_path = '' as $$
begin
  if (length(passwort) >= 8 and octet_length(passwort) <= 72) is not true then raise exception 'passwort_ungueltig'; end if;
  return extensions.crypt(passwort, extensions.gen_salt('bf', 10));
end $$;

-- Liefert den Fehler oder null. Kein „raise“, sonst ginge der gemerkte Fehlversuch wieder verloren.
create or replace function privat.passwort_fehler(wessen text, gespeichert text, passwort text) returns text
language plpgsql volatile set search_path = '' as $$
declare k text := left(lower(coalesce(wessen, '')), 40);
begin
  perform pg_advisory_xact_lock(hashtextextended(k, 0));
  delete from privat.fehlversuche where wann < now() - interval '15 minutes';
  if (select count(*) from privat.fehlversuche f where f.name = k) >= 10 then return 'zu_oft'; end if;
  if octet_length(passwort) <= 72 and extensions.crypt(passwort, gespeichert) = gespeichert then
    delete from privat.fehlversuche f where f.name = k;
    return null;
  end if;
  insert into privat.fehlversuche (name) values (k);
  return 'anmeldung_falsch';
end $$;

-- Neues Konto. „code“ ist der Zugang dieses Handys, er entsteht dort und wird nie angezeigt.
create or replace function public.registrieren(benutzer text, passwort text, code text, einladung text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  n text := privat.name_pruefen(benutzer);
  w text := privat.verschluesselt($2);
  h text := privat.hash(code);
  g uuid := privat.gruppe_zu(einladung);
  p uuid;
begin
  if length(regexp_replace(coalesce(code, ''), '[^0-9A-Za-z]', '', 'g')) < 16 then raise exception 'code_falsch'; end if;
  -- In alten Links steht noch der allgemeine Code. Er wird nicht mehr gebraucht, stört aber nicht.
  if g is null and btrim(coalesce(einladung, '')) <> ''
    and not exists (select 1 from privat.einstellungen where gruppencode_hash = privat.hash(einladung)) then
    raise exception 'einladung_falsch';
  end if;
  begin
    -- Kam beim ersten Versuch nur die Antwort nicht an, ist das Konto schon da.
    update privat.personen x set name = n, passwort = w
      where x.code_hash = h and x.angelegt > now() - interval '1 hour' returning x.id into p;
    if p is null then
      if exists (select 1 from privat.personen x where x.code_hash = h) then raise exception 'code_falsch'; end if;
      perform privat.platz_pruefen();
      insert into privat.personen (name, code_hash, passwort) values (n, h, w) returning id into p;
    end if;
    if g is not null then perform privat.aufnehmen(g, p); end if;
  exception when unique_violation then raise exception 'name_vergeben';
  end;
end $$;

create or replace function public.anmelden(benutzer text, passwort text, code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  n text := btrim(regexp_replace(coalesce(benutzer, ''), ' +', ' ', 'g'));
  x privat.personen;
  f text;
begin
  if length(regexp_replace(coalesce(code, ''), '[^0-9A-Za-z]', '', 'g')) < 16 then raise exception 'code_falsch'; end if;
  select * into x from privat.personen y where lower(y.name) = lower(n);
  f := privat.passwort_fehler(n, x.passwort, $2);
  if f is not null then return jsonb_build_object('fehler', f); end if;
  insert into privat.zugaenge (code_hash, person) values (privat.hash(code), x.id) on conflict do nothing;
  delete from privat.zugaenge z where z.person = x.id and z.code_hash not in
    (select y.code_hash from privat.zugaenge y where y.person = x.id order by y.seit desc limit 10);
  return jsonb_build_object('name', x.name);
end $$;

-- Danach sind alle anderen Handys abgemeldet.
create or replace function public.passwort_setzen(code text, alt text, neu text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  h text := privat.hash(code);
  x privat.personen;
  f text;
  w text := privat.verschluesselt(neu);
begin
  select * into x from privat.personen where id = privat.wer(code) for update;
  if x.passwort is not null then
    f := privat.passwort_fehler(x.name, x.passwort, alt);
    if f is not null then return jsonb_build_object('fehler', f); end if;
  end if;
  update privat.personen set passwort = w,
    code_hash = case when code_hash = h then h else privat.hash(gen_random_uuid()::text) end where id = x.id;
  delete from privat.zugaenge where person = x.id and code_hash <> h;
  return '{}'::jsonb;
end $$;

-- Nur für alte, noch offene Fassungen der App. Der Code entsteht auf dem Handy. Geht die Antwort verloren, darf es mit demselben Code noch mal fragen.
drop function if exists public.beitreten(text, text);
create or replace function public.beitreten(gruppe text, spitzname text, code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  n text;
  h text := privat.hash(code);
  g uuid := privat.gruppe_zu(gruppe);
  p uuid;
begin
  -- Der allgemeine Code und die Einladung einer Gruppe gelten beide.
  if g is null and not exists (select 1 from privat.einstellungen where gruppencode_hash = privat.hash(gruppe)) then
    raise exception 'gruppe_falsch';
  end if;
  n := privat.name_pruefen(spitzname);
  if length(regexp_replace(coalesce(code, ''), '[^0-9A-Za-z]', '', 'g')) < 16 then raise exception 'code_falsch'; end if;
  begin
    update privat.personen set name = n where code_hash = h returning id into p;
    if found then
      if g is not null then perform privat.aufnehmen(g, p); end if;
      return;
    end if;
    perform privat.platz_pruefen();
    insert into privat.personen (name, code_hash) values (n, h) returning id into p;
    if g is not null then perform privat.aufnehmen(g, p); end if;
  exception when unique_violation then raise exception 'name_vergeben';
  end;
end $$;

-- Nimmt die Tage vom Handy an und gibt den gemeinsamen Stand zurück.
create or replace function public.abgleich(code text, neu jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  h date := privat.heute();
  s date;
  k text; w jsonb; d date;
begin
  -- Der Start steht nach dem ersten Abgleich fest. Frühere Tage zählen dann nicht mehr.
  select start into s from privat.personen where id = p;
  for k, w in select * from jsonb_each(case when jsonb_typeof(neu) = 'object' then neu else '{}'::jsonb end) limit 400 loop
    if k !~ '^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' or w::text !~ '^[1-9]\d{0,3}$' or w::text::int > 5000 then continue; end if;
    begin d := k::date; exception when others then continue; end;
    if d < coalesce(s, date '2027-01-01') or d > h then continue; end if;
    insert into privat.tage values (p, d, w::text::int)
      on conflict (person, datum) do update set anzahl = greatest(privat.tage.anzahl, excluded.anzahl);
  end loop;
  update privat.personen set start = coalesce(start, (select min(datum) from privat.tage where person = p)) where id = p;
  return (
    select jsonb_build_object('name', x.name, 'passwort', x.passwort is not null, 'start', x.start, 'tage',
      coalesce((select jsonb_object_agg(datum, anzahl) from privat.tage where person = p), '{}'::jsonb),
      'versuche', coalesce((select jsonb_agg(jsonb_build_object('start', v.start, 'aus', v.aus) order by v.start) from privat.versuche v where v.person = p), '[]'::jsonb),
      'gutschriften', coalesce((select jsonb_agg(g.datum order by g.datum) from privat.gutschriften g where g.person = p), '[]'::jsonb))
    from privat.personen x where x.id = p);
end $$;

create or replace function public.rangliste(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  h date := privat.heute();
begin
  return (
    with stand as (
      select x.id, x.name, x.start, privat.aus(x.id, x.start) as aus,
        coalesce((select sum(anzahl) from privat.tage where person = x.id), 0) as gesamt,
        coalesce(h - x.start < 365 and (select t.anzahl from privat.tage t where t.person = x.id and t.datum = h) > h - x.start, false) as heute,
        z.tag, z.woche, z.monat,
        coalesce((select jsonb_agg(g.datum - x.start + 1 order by g.datum) from privat.gutschriften g
          where g.person = x.id and g.datum between x.start and x.start + 364), '[]'::jsonb) as gut,
        greatest((select b.wert from privat.bestwerte b where b.person = x.id and b.art = 'satz'),
          (select max(s.anzahl) from privat.saetze s where s.person = x.id), 0) as satz
      from privat.personen x
      cross join lateral (
        select coalesce(sum(t.anzahl) filter (where t.datum = h), 0) as tag,
          coalesce(sum(t.anzahl) filter (where t.datum >= date_trunc('week', h)::date), 0) as woche,
          coalesce(sum(t.anzahl) filter (where t.datum >= date_trunc('month', h)::date), 0) as monat
        from privat.tage t where t.person = x.id and t.datum between h - 31 and h) z
    ), zeilen as (
      select id, name, gesamt, tag, woche, monat, satz, gut, aus, aus is null and heute as heute,
        case when coalesce(start, h) <= date '2027-01-01' then 'januar' else 'spaeter' end as gruppe,
        case when start is null then 0 when aus is not null then aus - 1
          else least(365, h - start) + heute::int end as serie
      from stand
      union all
      -- Wer neu gestartet ist, bleibt mit dem ersten Versuch in der Januar-Liste.
      select s.id, s.name, s.gesamt, s.tag, s.woche, s.monat, s.satz, '[]'::jsonb, v.aus, false, 'januar', v.aus - 1
      from privat.versuche v join stand s on s.id = v.person where v.start <= date '2027-01-01'
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', name, 'gruppe', gruppe, 'serie', serie, 'gesamt', gesamt, 'heute', heute, 'aus', aus,
      'tag', tag, 'woche', woche, 'monat', monat, 'satz', satz, 'gut', gut,
      'ich', id = p) order by lower(name), gruppe), '[]'::jsonb)
    from zeilen);
end $$;

-- Nach dem Ausscheiden heute wieder bei Tag 1 anfangen. Der alte Versuch bleibt stehen.
create or replace function public.neustart(code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  s date; a int;
begin
  select start into s from privat.personen where id = p for update;
  a := privat.aus(p, s);
  if a is null then raise exception 'noch_dabei'; end if;
  insert into privat.versuche values (p, s, a);
  update privat.personen set start = privat.heute() where id = p;
end $$;

-- Nimmt einzelne Sätze an. Dieselbe Kennung zählt nur einmal, darum ergibt die Summe auch bei zwei Handys den richtigen Tag.
create or replace function public.saetze(code text, neu jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  s date; x jsonb; i uuid; d date; b timestamptz; sek int; n int; k text;
begin
  select start into s from privat.personen where id = p;
  for x in select * from jsonb_array_elements(case when jsonb_typeof(neu) = 'array' then neu else '[]'::jsonb end) limit 400 loop
    begin
      i := (x->>'id')::uuid; d := (x->>'datum')::date; b := (x->>'beginn')::timestamptz;
      sek := (x->>'dauer')::int; n := (x->>'anzahl')::int;
    exception when others then continue; end;
    if i is null or d is null or b is null or sek is null or n is null then continue; end if;
    if d < date '2027-01-01' or d > privat.heute() or n not between 1 and 5000 or sek not between 0 and 86400 then continue; end if;
    k := case when x->>'art' in ('minute', 'pausenlos', 'zeit50', 'zeit100') then x->>'art' end;
    if (select count(*) from privat.saetze where person = p and datum = d and id <> i) >= 200 then continue; end if;
    insert into privat.saetze as alt values (i, p, d, b, sek, n, k)
      on conflict (id) do update set anzahl = greatest(alt.anzahl, excluded.anzahl), dauer = greatest(alt.dauer, excluded.dauer)
      where alt.person = p;
    if not found or d < coalesce(s, d) then continue; end if;
    insert into privat.tage as t
      select p, d, least(5000, sum(anzahl)) from privat.saetze where person = p and datum = d
      on conflict (person, datum) do update set anzahl = greatest(t.anzahl, excluded.anzahl);
  end loop;
end $$;

-- Nur die eigenen Sätze, je Tag zusammengezählt.
create or replace function public.training(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p uuid := privat.wer(code);
begin
  return (
    select coalesce(jsonb_object_agg(q.datum, jsonb_build_object('saetze', q.n, 'dauer', q.dauer)), '{}'::jsonb)
    from (select datum, count(*) as n, sum(dauer) as dauer from privat.saetze where person = p group by datum) q);
end $$;

-- Challenges. Der Stand wird immer aus den gespeicherten Tagen berechnet, so zählt jeder Satz überall und nie doppelt.
create or replace function privat.leute(w privat.wettbewerbe, p uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'ich', x.id = p, 'heute', s.heute, 'aus', a.aus,
    'wert', case when w.art <> 'taeglich' then s.summe when a.aus is not null then a.aus - 1
      else greatest(0, least(w.ende - w.start + 1, privat.heute() - w.start))
        + (privat.heute() between w.start and w.ende and s.heute >= w.ziel + (privat.heute() - w.start) * w.plus)::int end,
    'wann', case when w.art = 'zuerst' and s.summe >= w.ziel then coalesce((
      select min(q.fertig) from (
        select t.beginn + t.dauer * interval '1 second' as fertig, sum(t.anzahl) over (order by t.beginn, t.id) as bisher
        from privat.saetze t where t.person = x.id and t.datum between w.start and w.ende) q
      where q.bisher >= w.ziel), (w.ende + 1)::timestamptz) end) order by lower(x.name)), '[]'::jsonb)
  from privat.teilnahmen n join privat.personen x on x.id = n.person
  cross join lateral (
    select coalesce(sum(t.anzahl), 0) as summe, coalesce(sum(t.anzahl) filter (where t.datum = privat.heute()), 0) as heute
    from privat.tage t where t.person = x.id and t.datum between w.start and w.ende) s
  cross join lateral (
    select min(i) as aus
    from generate_series(1, case when w.art = 'taeglich' then least(w.ende - w.start + 1, privat.heute() - w.start) else 0 end) i
    left join privat.tage t on t.person = x.id and t.datum = w.start + (i - 1)
    where coalesce(t.anzahl, 0) < w.ziel + (i - 1) * w.plus) a
  where n.wettbewerb = w.id
$$;

create or replace function public.wettbewerbe(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p uuid := privat.wer(code);
begin
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'name', w.name, 'art', w.art, 'ziel', w.ziel, 'plus', w.plus,
      'start', w.start, 'ende', w.ende, 'max', w.hoechstens, 'von', v.name, 'meins', coalesce(w.von = p, false),
      'dabei', exists (select 1 from privat.teilnahmen n where n.wettbewerb = w.id and n.person = p),
      'leute', privat.leute(w, p)) order by w.start, w.name), '[]'::jsonb)
    from privat.wettbewerbe w left join privat.personen v on v.id = w.von
    where w.ende >= privat.heute() - 30);
end $$;

-- Die Regeln stehen danach fest, eine Funktion zum Ändern gibt es absichtlich nicht.
create or replace function public.erstellen(code text, neu jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  i uuid; n text; a text; z int; pl int; s date; t int; m int;
begin
  begin
    i := (neu->>'id')::uuid; n := btrim(regexp_replace(neu->>'name', ' +', ' ', 'g')); a := neu->>'art';
    z := (neu->>'ziel')::int; pl := (neu->>'plus')::int; s := (neu->>'start')::date; t := (neu->>'tage')::int; m := (neu->>'max')::int;
  exception when others then raise exception 'angaben_falsch'; end;
  if (i is not null and n ~ '^[[:alnum:]äöüÄÖÜß !?&+.,:_-]{2,30}$' and a in ('meiste', 'zuerst', 'taeglich', 'gemeinsam')
    and z between 1 and 1000000 and pl between 0 and 100 and (a <> 'taeglich' or z <= 1000)
    and s >= greatest(privat.heute(), date '2027-01-01') and s <= privat.heute() + 366 and t between 1 and 366
    and (m is null or m between 2 and 1000)) is not true then raise exception 'angaben_falsch'; end if;
  if privat.unerlaubt(n) then raise exception 'name_unerlaubt'; end if;
  if exists (select 1 from privat.wettbewerbe where id = i and von = p) then return; end if;
  if (select count(*) from privat.wettbewerbe where von = p and ende >= privat.heute()) >= 10 then raise exception 'zu_viele_challenges'; end if;
  begin
    insert into privat.wettbewerbe values (i, n, a, z, pl, s, s + t - 1, m, p);
  exception when unique_violation then raise exception 'angaben_falsch'; end;
  insert into privat.teilnahmen values (i, p);
end $$;

create or replace function public.mitmachen(code text, welche uuid, dabei boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  h date := privat.heute();
  w privat.wettbewerbe;
begin
  select * into w from privat.wettbewerbe where id = welche for update;
  if w.id is null then raise exception 'challenge_weg'; end if;
  if not dabei then
    if h >= w.start then raise exception 'schon_begonnen'; end if;
    delete from privat.teilnahmen where wettbewerb = w.id and person = p;
    return;
  end if;
  if exists (select 1 from privat.teilnahmen where wettbewerb = w.id and person = p) then return; end if;
  if h > w.ende or (w.art = 'taeglich' and h > w.start) then raise exception 'zu_spaet'; end if;
  if (select count(*) from privat.teilnahmen where wettbewerb = w.id) >= w.hoechstens then raise exception 'challenge_voll'; end if;
  insert into privat.teilnahmen values (w.id, p);
end $$;

create or replace function public.entfernen(code text, welche uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  w privat.wettbewerbe;
begin
  select * into w from privat.wettbewerbe where id = welche for update;
  if w.id is null then return; end if;
  if w.von is distinct from p then raise exception 'nicht_erlaubt'; end if;
  if privat.heute() >= w.start and exists (select 1 from privat.teilnahmen where wettbewerb = w.id and person <> p) then
    raise exception 'schon_begonnen';
  end if;
  delete from privat.wettbewerbe where id = w.id;
end $$;

-- Gruppen: Nur Mitglieder sehen sie. Die Einladung ist der Schlüssel zum Beitreten.
create or replace function public.gruppen(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p uuid := privat.wer(code);
begin
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name,
      'einladung', regexp_replace(g.einladung, '(.{4})(?=.)', '\1-', 'g'), 'leitung', ich.leitung,
      'leute', (select jsonb_agg(jsonb_build_object('name', x.name, 'ich', x.id = p, 'leitung', m.leitung) order by lower(x.name))
        from privat.mitglieder m join privat.personen x on x.id = m.person where m.gruppe = g.id),
      'rekorde', jsonb_build_object(
        'satz', (select jsonb_build_object('name', q.name, 'wert', q.wert) from (
          select x.name, greatest((select b.wert from privat.bestwerte b where b.person = x.id and b.art = 'satz'),
            (select max(s.anzahl) from privat.saetze s where s.person = x.id)) as wert
          from privat.mitglieder m join privat.personen x on x.id = m.person where m.gruppe = g.id) q
          where q.wert is not null order by q.wert desc, lower(q.name) limit 1),
        'tag', (select jsonb_build_object('name', x.name, 'wert', t.anzahl, 'datum', t.datum)
          from privat.mitglieder m join privat.personen x on x.id = m.person join privat.tage t on t.person = x.id
          where m.gruppe = g.id order by t.anzahl desc, t.datum, lower(x.name) limit 1),
        'gemeinsam', (select jsonb_build_object('wert', sum(t.anzahl), 'datum', t.datum)
          from privat.mitglieder m join privat.tage t on t.person = m.person
          where m.gruppe = g.id group by t.datum order by sum(t.anzahl) desc, t.datum limit 1))
      ) order by lower(g.name), g.id), '[]'::jsonb)
    from privat.gruppen g join privat.mitglieder ich on ich.gruppe = g.id and ich.person = p);
end $$;

-- Zeigt vor dem Beitreten, um welche Gruppe es geht.
create or replace function public.einladung(code text, einladung text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  i uuid := privat.gruppe_zu(einladung);
begin
  return (
    select jsonb_build_object('name', g.name,
      'leute', (select count(*) from privat.mitglieder m where m.gruppe = g.id),
      'dabei', exists (select 1 from privat.mitglieder m where m.gruppe = g.id and m.person = p))
    from privat.gruppen g where g.id = i);
end $$;

create or replace function privat.gruppenname(name text) returns text
language plpgsql immutable set search_path = '' as $$
declare n text := btrim(regexp_replace(name, ' +', ' ', 'g'));
begin
  if (n ~ '^[[:alnum:]äöüÄÖÜß !?&+.,:_-]{2,30}$') is not true then raise exception 'angaben_falsch'; end if;
  if privat.unerlaubt(n) then raise exception 'name_unerlaubt'; end if;
  return n;
end $$;

create or replace function public.gruppe_erstellen(code text, id uuid, name text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  n text := privat.gruppenname(name);
begin
  if $2 is null then raise exception 'angaben_falsch'; end if;
  if exists (select 1 from privat.mitglieder m where m.gruppe = $2 and m.person = p) then return; end if;
  if exists (select 1 from privat.gruppen g where g.id = $2) then raise exception 'angaben_falsch'; end if;
  insert into privat.gruppen (id, name, einladung) values ($2, n, privat.neue_einladung());
  perform privat.aufnehmen($2, p);
  update privat.mitglieder m set leitung = true where m.gruppe = $2 and m.person = p;
end $$;

create or replace function public.gruppe_beitreten(code text, einladung text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  g uuid := privat.gruppe_zu(einladung);
begin
  if g is null then raise exception 'einladung_falsch'; end if;
  perform privat.aufnehmen(g, p);
end $$;

create or replace function public.gruppe_verlassen(code text, welche uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p uuid := privat.wer(code);
begin
  perform 1 from privat.gruppen where id = welche for update;
  delete from privat.mitglieder where gruppe = welche and person = p;
end $$;

-- was: name, einladung (neuer Link), raus, leitung (weitere Person) oder loeschen.
create or replace function public.gruppe_verwalten(code text, welche uuid, was text, wert text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  z uuid;
begin
  perform 1 from privat.gruppen where id = welche for update;
  if not exists (select 1 from privat.mitglieder where gruppe = welche and person = p and leitung) then
    raise exception 'nicht_erlaubt';
  end if;
  if was in ('raus', 'leitung') then
    select m.person into z from privat.mitglieder m join privat.personen x on x.id = m.person
      where m.gruppe = welche and lower(x.name) = lower(wert);
    if z is null then raise exception 'name_unbekannt'; end if;
    if z = p then raise exception 'nicht_erlaubt'; end if;
  end if;
  case was
    when 'name' then update privat.gruppen set name = privat.gruppenname(wert) where id = welche;
    when 'einladung' then update privat.gruppen set einladung = privat.neue_einladung() where id = welche;
    when 'leitung' then update privat.mitglieder set leitung = true where gruppe = welche and person = z;
    when 'loeschen' then delete from privat.gruppen where id = welche;
    when 'raus' then
      delete from privat.mitglieder where gruppe = welche and person = z;
      -- Sonst käme man mit dem alten Link gleich wieder herein.
      update privat.gruppen set einladung = privat.neue_einladung() where id = welche;
    else raise exception 'angaben_falsch';
  end case;
end $$;

-- Nimmt die eigenen Bestwerte an und gibt die der Gruppe zurück. Zeiten in Zehntelsekunden.
create or replace function public.bestwerte(code text, neu jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  k text; w jsonb; n int;
begin
  for k, w in select * from jsonb_each(case when jsonb_typeof(neu) = 'object' then neu else '{}'::jsonb end) limit 20 loop
    if w::text !~ '^[1-9]\d{0,4}$' then continue; end if;
    n := w::text::int;
    if not coalesce(case k
      when 'minute' then n <= 150
      when 'pausenlos' then n <= 5000
      when 'satz' then n <= 5000
      when 'zeit50' then n between 200 and 36000
      when 'zeit100' then n between 400 and 36000
    end, false) then continue; end if;
    insert into privat.bestwerte as b values (p, k, n)
      on conflict (person, art) do update
      set wert = case when k in ('zeit50', 'zeit100') then least(b.wert, excluded.wert) else greatest(b.wert, excluded.wert) end;
  end loop;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('art', b.art, 'name', x.name, 'wert', b.wert, 'ich', x.id = p)
      order by b.art, lower(x.name)), '[]'::jsonb)
    from privat.bestwerte b join privat.personen x on x.id = b.person
    where b.art <> 'satz' or x.id = p);
end $$;

-- Ein Zuruf je Person und Tag. Alte werden dabei aufgeräumt.
create or replace function public.anfeuern(code text, wen text, was integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  h date := privat.heute();
  z uuid;
begin
  if was is null or was not between 1 and 8 then raise exception 'zuruf_ungueltig'; end if;
  select id into z from privat.personen where lower(name) = lower(wen) and id <> p;
  if z is null then raise exception 'name_unbekannt'; end if;
  delete from privat.zurufe where datum < h;
  insert into privat.zurufe values (p, z, h, was)
    on conflict (von, an) do update set zuruf = excluded.zuruf, datum = excluded.datum;
end $$;

create or replace function public.zurufe(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  h date := privat.heute();
begin
  return jsonb_build_object(
    -- So weiß die App, welche Zurufe sie anbieten darf.
    'sorten', 8,
    'bekommen', (select coalesce(jsonb_agg(jsonb_build_object('von', x.name, 'zuruf', z.zuruf) order by lower(x.name)), '[]'::jsonb)
      from privat.zurufe z join privat.personen x on x.id = z.von where z.an = p and z.datum = h),
    'gesendet', (select coalesce(jsonb_object_agg(x.name, z.zuruf), '{}'::jsonb)
      from privat.zurufe z join privat.personen x on x.id = z.an where z.von = p and z.datum = h));
end $$;

-- Rückmeldungen aus der App. Lesen und beantworten kann sie nur, wem das Postfach gehört.
create or replace function privat.nur_postfach(p uuid) returns void
language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from privat.postfach where person = p) then raise exception 'nicht_erlaubt'; end if;
end $$;

create or replace function public.feedback_senden(code text, neu jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  i uuid; t text := btrim(neu->>'inhalt', E' \n\r\t');
begin
  begin i := (neu->>'id')::uuid; exception when others then raise exception 'angaben_falsch'; end;
  if (i is not null and neu->>'art' in ('problem', 'idee', 'sonstiges') and length(t) between 1 and 1000) is not true then
    raise exception 'feedback_ungueltig';
  end if;
  if exists (select 1 from privat.feedback where id = i and person = p) then return; end if;
  if (select count(*) from privat.feedback where person = p and am > now() - interval '1 day') >= 20 then
    raise exception 'zu_viel_feedback';
  end if;
  begin
    insert into privat.feedback (id, person, art, inhalt, geraet, version)
      values (i, p, neu->>'art', t, left(coalesce(neu->>'geraet', ''), 300), left(coalesce(neu->>'version', ''), 60));
  exception when unique_violation then raise exception 'angaben_falsch'; end;
end $$;

create or replace function public.feedback(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p uuid := privat.wer(code);
begin
  return jsonb_build_object(
    'postfach', case when exists (select 1 from privat.postfach where person = p) then (
      select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'von', x.name, 'art', f.art, 'inhalt', f.inhalt, 'geraet', f.geraet,
        'version', f.version, 'am', f.am, 'gelesen', f.gelesen, 'antwort', f.antwort, 'erledigt', f.erledigt) order by f.am desc), '[]'::jsonb)
      from (select * from privat.feedback order by erledigt, am desc limit 500) f join privat.personen x on x.id = f.person) end,
    'meine', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'art', f.art, 'inhalt', f.inhalt, 'am', f.am,
        'antwort', f.antwort, 'neu', f.antwort is not null and not f.antwort_gelesen, 'erledigt', f.erledigt) order by f.am desc), '[]'::jsonb)
      from (select * from privat.feedback where person = p order by am desc limit 50) f));
end $$;

create or replace function public.feedback_bearbeiten(code text, welche uuid, was text, wert text) returns void
language plpgsql security definer set search_path = '' as $$
declare t text := btrim(coalesce(wert, ''), E' \n\r\t');
begin
  perform privat.nur_postfach(privat.wer(code));
  if was = 'antwort' then
    if length(t) not between 1 and 1000 then raise exception 'feedback_ungueltig'; end if;
    update privat.feedback set antwort = t, antwort_gelesen = false, gelesen = true where id = welche;
  elsif was in ('erledigt', 'offen') then
    update privat.feedback set erledigt = was = 'erledigt', gelesen = true where id = welche;
  else raise exception 'angaben_falsch'; end if;
end $$;

-- Im Postfach gilt die Rückmeldung als gelesen, bei den Absendern die Antwort.
create or replace function public.feedback_gelesen(code text, welche jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := privat.wer(code);
  l text[];
begin
  if jsonb_typeof(welche) is distinct from 'array' then raise exception 'angaben_falsch'; end if;
  l := array(select jsonb_array_elements_text(welche));
  update privat.feedback set antwort_gelesen = true where person = p and antwort is not null and id::text = any (l);
  if exists (select 1 from privat.postfach where person = p) then
    update privat.feedback set gelesen = true where id::text = any (l);
  end if;
end $$;

-- Was sich gutschreiben lässt: die ersten fünf Lücken, der Tag vor dem eigenen Anfang
-- und nach einem Neustart der Tag, an dem der Versuch davor endete.
create or replace function privat.luecken(wer uuid) returns table (datum date, tag integer, anzahl integer, art text)
language sql stable set search_path = '' as $$
  with x as (select p.start as s, privat.heute() as h from privat.personen p where p.id = wer),
  letzter as (select v.start, v.aus from privat.versuche v where v.person = wer order by v.start desc limit 1),
  q as (
    (select x.s + (i - 1) as datum, i as tag, 'luecke' as art
      from x cross join lateral generate_series(1, least(365, x.h - x.s)) i
      left join privat.tage t on t.person = wer and t.datum = x.s + (i - 1)
      where x.s is not null and coalesce(t.anzahl, 0) < i
        and not exists (select 1 from privat.gutschriften g where g.person = wer and g.datum = x.s + (i - 1))
      order by i limit 5)
    union all
    select coalesce(x.s, x.h) - 1, 1, 'start' from x
      where coalesce(x.s, x.h) > date '2027-01-01' and not exists (select 1 from letzter)
    union all
    select l.start + (l.aus - 1), l.aus, 'zurueck' from letzter l)
  select q.datum, q.tag, coalesce(t.anzahl, 0), q.art
  from q left join privat.tage t on t.person = wer and t.datum = q.datum
$$;

create or replace function public.gutschriften(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform privat.nur_postfach(privat.wer(code));
  return (
    select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'gut', g.liste, 'offen', o.liste) order by lower(x.name)), '[]'::jsonb)
    from privat.personen x
    cross join lateral (select coalesce(jsonb_agg(jsonb_build_object('datum', y.datum,
        'tag', y.datum - coalesce((select v.start from privat.versuche v where v.person = x.id and v.start <= y.datum and y.datum < x.start
          order by v.start desc limit 1), x.start) + 1) order by y.datum), '[]'::jsonb) as liste
      from privat.gutschriften y where y.person = x.id) g
    cross join lateral (select coalesce(jsonb_agg(jsonb_build_object('datum', l.datum, 'tag', l.tag, 'anzahl', l.anzahl, 'art', l.art)
        order by l.datum), '[]'::jsonb) as liste
      from privat.luecken(x.id) l) o
    where g.liste <> '[]'::jsonb or o.liste <> '[]'::jsonb);
end $$;

create or replace function public.tag_gutschreiben(code text, wen text, datum date, gut boolean) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  d date := $3;
  p uuid; a text; v date;
begin
  perform privat.nur_postfach(privat.wer(code));
  select x.id into p from privat.personen x where lower(x.name) = lower(wen) for update;
  if p is null then raise exception 'name_unbekannt'; end if;
  if gut then
    select l.art into a from privat.luecken(p) l where l.datum = d;
    if a is null then raise exception 'tag_ungueltig'; end if;
    if a = 'start' then
      update privat.personen set start = d where id = p;
    elsif a = 'zurueck' then
      select x.start into v from privat.versuche x where x.person = p order by x.start desc limit 1;
      delete from privat.versuche where person = p and start = v;
      update privat.personen set start = v where id = p;
    end if;
    insert into privat.gutschriften values (p, d) on conflict do nothing;
  else
    delete from privat.gutschriften g where g.person = p and g.datum = d;
    if not found then return; end if;
    -- War es ein vorgezogener Anfang, gilt wieder der erste gezählte Tag.
    update privat.personen set start = (select min(t.datum) from privat.tage t where t.person = p and t.datum > d)
      where id = p and start = d and not exists (select 1 from privat.tage t where t.person = p and t.datum = d);
  end if;
end $$;

create or replace function public.verwaltung(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p uuid := privat.wer(code);
begin
  perform privat.nur_postfach(p);
  return jsonb_build_object(
    'offen', not exists (select 1 from privat.einstellungen where not anmeldung_offen),
    'leute', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'ich', x.id = p, 'seit', x.angelegt,
      'gesamt', coalesce((select sum(t.anzahl) from privat.tage t where t.person = x.id), 0)) order by lower(x.name)), '[]'::jsonb)
      from privat.personen x));
end $$;

create or replace function public.anmeldung_schalten(code text, offen boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privat.nur_postfach(privat.wer(code));
  update privat.einstellungen set anmeldung_offen = coalesce(offen, true);
end $$;

-- Liefert nur beim Zurücksetzen etwas: das neue Passwort zum Weitergeben.
create or replace function public.benutzer_verwalten(code text, wen text, was text, wert text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  ich uuid := privat.wer(code);
  p uuid;
  neu text;
begin
  perform privat.nur_postfach(ich);
  select id into p from privat.personen where lower(name) = lower(wen) for update;
  if p is null then raise exception 'name_unbekannt'; end if;
  if was = 'entfernen' then
    if p = ich then raise exception 'nicht_erlaubt'; end if;
    delete from privat.personen where id = p;
  elsif was = 'umbenennen' then
    begin
      update privat.personen set name = privat.name_pruefen(wert) where id = p;
    exception when unique_violation then raise exception 'name_vergeben'; end;
  elsif was = 'passwort' then
    neu := regexp_replace(right(gen_random_uuid()::text, 12), '(.{4})(.{4})(.{4})', '\1-\2-\3');
    update privat.personen set passwort = privat.verschluesselt(neu) where id = p;
    delete from privat.fehlversuche f where f.name = lower(wen);
  else raise exception 'angaben_falsch'; end if;
  return neu;
end $$;

create or replace function public.loeschen(code text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from privat.personen where id = privat.wer(code);
end $$;

revoke all on all tables in schema privat from public, anon, authenticated;
revoke all on all functions in schema privat from public, anon, authenticated;
revoke all on function public.beitreten(text, text, text), public.abgleich(text, jsonb), public.rangliste(text), public.loeschen(text), public.bestwerte(text, jsonb), public.anfeuern(text, text, integer), public.zurufe(text), public.neustart(text), public.saetze(text, jsonb), public.wettbewerbe(text), public.erstellen(text, jsonb), public.mitmachen(text, uuid, boolean), public.entfernen(text, uuid), public.training(text), public.gruppen(text), public.einladung(text, text), public.gruppe_erstellen(text, uuid, text), public.gruppe_beitreten(text, text), public.gruppe_verlassen(text, uuid), public.gruppe_verwalten(text, uuid, text, text), public.feedback_senden(text, jsonb), public.feedback(text), public.feedback_bearbeiten(text, uuid, text, text), public.feedback_gelesen(text, jsonb), public.gutschriften(text), public.tag_gutschreiben(text, text, date, boolean), public.registrieren(text, text, text, text), public.anmelden(text, text, text), public.passwort_setzen(text, text, text), public.verwaltung(text), public.anmeldung_schalten(text, boolean), public.benutzer_verwalten(text, text, text, text) from public;
grant execute on function public.beitreten(text, text, text), public.abgleich(text, jsonb), public.rangliste(text), public.loeschen(text), public.bestwerte(text, jsonb), public.anfeuern(text, text, integer), public.zurufe(text), public.neustart(text), public.saetze(text, jsonb), public.wettbewerbe(text), public.erstellen(text, jsonb), public.mitmachen(text, uuid, boolean), public.entfernen(text, uuid), public.training(text), public.gruppen(text), public.einladung(text, text), public.gruppe_erstellen(text, uuid, text), public.gruppe_beitreten(text, text), public.gruppe_verlassen(text, uuid), public.gruppe_verwalten(text, uuid, text, text), public.feedback_senden(text, jsonb), public.feedback(text), public.feedback_bearbeiten(text, uuid, text, text), public.feedback_gelesen(text, jsonb), public.gutschriften(text), public.tag_gutschreiben(text, text, date, boolean), public.registrieren(text, text, text, text), public.anmelden(text, text, text), public.passwort_setzen(text, text, text), public.verwaltung(text), public.anmeldung_schalten(text, boolean), public.benutzer_verwalten(text, text, text, text) to anon;

-- Die Schnittstelle soll die neuen Funktionen sofort kennen.
notify pgrst, 'reload schema';
