-- RigCheck automatic benchmark handling
-- New valid submissions are automatically published; existing pending reports are preserved and promoted.
-- Exact duplicate submissions are blocked for 24 hours. No visitor identity or IP address is stored.

begin;

create or replace function public.rigcheck_auto_publish_report()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  new.build_version := btrim(new.build_version);
  new.gpu_model := btrim(new.gpu_model);
  new.cpu_model := btrim(new.cpu_model);
  new.resolution := btrim(new.resolution);
  new.graphics_preset := btrim(new.graphics_preset);
  new.graphics_settings := nullif(btrim(coalesce(new.graphics_settings, '')), '');

  if new.personally_observed is not true then
    raise exception 'You must confirm that you personally observed this result.';
  end if;

  if new.build_version = '' or length(new.build_version) > 100
     or new.gpu_model = '' or length(new.gpu_model) > 120
     or new.cpu_model = '' or length(new.cpu_model) > 120
     or new.resolution = '' or length(new.resolution) > 40
     or new.graphics_preset = '' or length(new.graphics_preset) > 40
     or length(coalesce(new.graphics_settings, '')) > 1500 then
    raise exception 'One or more report fields are empty or too long.';
  end if;

  if exists (
    select 1
    from public.benchmark_reports r
    where r.project_id = new.project_id
      and lower(btrim(r.build_version)) = lower(new.build_version)
      and lower(btrim(r.gpu_model)) = lower(new.gpu_model)
      and lower(btrim(r.cpu_model)) = lower(new.cpu_model)
      and r.ram_gb = new.ram_gb
      and lower(btrim(r.resolution)) = lower(new.resolution)
      and lower(btrim(r.graphics_preset)) = lower(new.graphics_preset)
      and coalesce(r.graphics_settings, '') = coalesce(new.graphics_settings, '')
      and r.average_fps = new.average_fps
      and r.one_percent_low_fps is not distinct from new.one_percent_low_fps
      and r.created_at >= now() - interval '24 hours'
  ) then
    raise exception using
      errcode = '23505',
      message = 'Duplicate report: this same report was submitted recently.';
  end if;

  -- The client cannot set this column; the database makes the publication decision.
  new.status := 'approved';
  return new;
end;
$$;

drop trigger if exists rigcheck_auto_publish_report on public.benchmark_reports;
create trigger rigcheck_auto_publish_report
before insert on public.benchmark_reports
for each row execute function public.rigcheck_auto_publish_report();

drop policy if exists reports_public_pending_insert on public.benchmark_reports;
drop policy if exists reports_public_auto_insert on public.benchmark_reports;
create policy reports_public_auto_insert
on public.benchmark_reports
for insert to anon, authenticated
with check (status = 'approved' and personally_observed = true);

-- Previously submitted reports remain in the table. Promote existing valid pending reports
-- so the same automatic consensus rules can include them; no rows are deleted.
update public.benchmark_reports
set status = 'approved'
where status = 'pending'
  and personally_observed = true;

create index if not exists reports_recent_project_idx
on public.benchmark_reports(project_id, created_at desc);

commit;
