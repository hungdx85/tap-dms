-- Keep directory assets under the same per-record private Storage paths.
alter table public.categories add column image_path text
  check (image_path ~ ('^' || id::text || '/[0-9a-f-]{36}[.](webp|png|jpg)$'));
alter table public.brands add column logo_path text
  check (logo_path ~ ('^' || id::text || '/[0-9a-f-]{36}[.](webp|png|jpg)$'));

-- Existing preview policies still apply to reads and writes.
grant update(image_path) on public.categories to authenticated;
grant update(logo_path) on public.brands to authenticated;
