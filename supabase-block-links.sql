-- RigCheck: reject URLs in user-submitted benchmark text.
-- Existing reports are retained; any URL-like text in free-text columns is scrubbed.
begin;

create or replace function public.rigcheck_reject_report_links()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  submitted_text text;
begin
  submitted_text := concat_ws(' ',
    new.build_version,
    new.gpu_model,
    new.cpu_model,
    new.resolution,
    new.graphics_preset,
    new.graphics_settings
  );

  if submitted_text ~* '(https?://|ftp://|www\.|[[:alnum:]-]+\.(com|net|org|io|gg|dev|app|co|uk|us|info|biz|xyz|me|tv|site|online)(/|[[:space:]]|$))' then
    raise exception 'Links and website addresses are not accepted in benchmark reports.';
  end if;

  return new;
end;
$$;

drop trigger if exists rigcheck_reject_report_links on public.benchmark_reports;
create trigger rigcheck_reject_report_links
before insert or update on public.benchmark_reports
for each row execute function public.rigcheck_reject_report_links();

-- Scrub URL-like text from historical free-text fields without deleting reports.
update public.benchmark_reports
set
  build_version = regexp_replace(build_version, '(https?://|ftp://|www\.)[^[:space:]]+|[[:alnum:]-]+\.(com|net|org|io|gg|dev|app|co|uk|us|info|biz|xyz|me|tv|site|online)(/[^[:space:]]*)?', '[link removed]', 'gi'),
  gpu_model = regexp_replace(gpu_model, '(https?://|ftp://|www\.)[^[:space:]]+|[[:alnum:]-]+\.(com|net|org|io|gg|dev|app|co|uk|us|info|biz|xyz|me|tv|site|online)(/[^[:space:]]*)?', '[link removed]', 'gi'),
  cpu_model = regexp_replace(cpu_model, '(https?://|ftp://|www\.)[^[:space:]]+|[[:alnum:]-]+\.(com|net|org|io|gg|dev|app|co|uk|us|info|biz|xyz|me|tv|site|online)(/[^[:space:]]*)?', '[link removed]', 'gi'),
  graphics_settings = nullif(regexp_replace(coalesce(graphics_settings, ''), '(https?://|ftp://|www\.)[^[:space:]]+|[[:alnum:]-]+\.(com|net|org|io|gg|dev|app|co|uk|us|info|biz|xyz|me|tv|site|online)(/[^[:space:]]*)?', '[link removed]', 'gi'), '')
where concat_ws(' ', build_version, gpu_model, cpu_model, graphics_settings)
  ~* '(https?://|ftp://|www\.|[[:alnum:]-]+\.(com|net|org|io|gg|dev|app|co|uk|us|info|biz|xyz|me|tv|site|online)(/|[[:space:]]|$))';

commit;
