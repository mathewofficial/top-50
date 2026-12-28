-- Plak dit hele bestand in Supabase > SQL Editor en klik op Run.
create table public.stemmen (
  apparaat uuid primary key,
  naam text not null,
  liedjes jsonb not null,
  tijd timestamptz not null default now()
);
create table public.instellingen (
  id int primary key default 1 check (id = 1),
  stemmen_open boolean not null default true
);
insert into public.instellingen default values;

-- Niemand mag de tabellen rechtstreeks lezen of wijzigen; alleen via de functies hieronder.
alter table public.stemmen enable row level security;
alter table public.instellingen enable row level security;

create function public.stem(p_apparaat uuid, p_naam text, p_liedjes jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare schoon jsonb;
begin
  if not (select stemmen_open from public.instellingen) then
    raise exception 'De stembus is dicht.';
  end if;
  -- Maximaal 20 liedjes, dubbele tellen een keer, teksten ingekort.
  select jsonb_agg(l order by nr) into schoon from (
    select nr, jsonb_build_object(
      'sleutel', left(x->>'sleutel', 200), 'titel', left(x->>'titel', 100),
      'artiest', left(x->>'artiest', 100), 'hoes', left(coalesce(x->>'hoes', ''), 300)) as l
    from (
      select distinct on (x->>'sleutel') x, nr
      from jsonb_array_elements(p_liedjes) with ordinality as e(x, nr)
      where coalesce(x->>'sleutel', '') <> '' and coalesce(x->>'titel', '') <> ''
      order by x->>'sleutel', nr
    ) uniek
    order by nr limit 20
  ) s;
  if schoon is null or coalesce(trim(p_naam), '') = '' then
    raise exception 'Onvolledige stem.';
  end if;
  insert into public.stemmen (apparaat, naam, liedjes)
  values (p_apparaat, left(trim(p_naam), 30), schoon)
  on conflict (apparaat) do update set naam = excluded.naam, liedjes = excluded.liedjes, tijd = now();
end $$;

create function public.uitslag()
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'open', i.stemmen_open,
    'stemmers', (select count(*) from public.stemmen),
    'lijst', case when i.stemmen_open then '[]'::jsonb else coalesce((
      select jsonb_agg(to_jsonb(t) order by t.punten desc, t.stemmen desc, t.titel) from (
        select min(x->>'titel') as titel, min(x->>'artiest') as artiest, max(x->>'hoes') as hoes,
               sum(21 - nr) as punten, count(*) as stemmen
        from public.stemmen s, jsonb_array_elements(s.liedjes) with ordinality as e(x, nr)
        group by x->>'sleutel'
        order by punten desc, stemmen desc, titel
        limit 50
      ) t), '[]'::jsonb) end)
  from public.instellingen i
$$;

grant execute on function public.stem(uuid, text, jsonb), public.uitslag() to anon;
