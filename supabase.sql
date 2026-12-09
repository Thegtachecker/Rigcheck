-- RIGCHECK INITIAL DATABASE SCHEMA
create extension if not exists pgcrypto;
create table if not exists public.projects (
 id uuid primary key default gen_random_uuid(), slug text not null unique,
 name text not null, project_url text, source_url text,
 status text not null default 'needs_review' check(status in ('active_reported','unclear','inactive_reported','needs_review')),
 description text, last_checked timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.benchmark_reports (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete restrict,
 build_version text not null, gpu_model text not null, cpu_model text not null,
 ram_gb numeric(5,1) not null check(ram_gb>0 and ram_gb<=2048),
 resolution text not null, graphics_preset text not null, graphics_settings text,
 average_fps numeric(7,2) not null check(average_fps>0 and average_fps<=1000),
 one_percent_low_fps numeric(7,2) check(one_percent_low_fps is null or (one_percent_low_fps>0 and one_percent_low_fps<=average_fps)),
 evidence_url text check(evidence_url is null or evidence_url ~* '^https://'), status text not null default 'pending' check(status in ('pending','approved','rejected')),
 personally_observed boolean not null default false check(personally_observed=true),
 created_at timestamptz not null default now()
);
create index if not exists reports_match_idx on public.benchmark_reports(project_id,build_version,gpu_model,resolution,graphics_preset);
create index if not exists reports_approved_idx on public.benchmark_reports(created_at desc) where status='approved';
create table if not exists public.project_sources (
 id uuid primary key default gen_random_uuid(), project_id uuid references public.projects(id) on delete cascade,
 source_name text not null check(length(source_name)<=160), source_url text not null unique check(source_url ~* '^https://'),
 source_type text not null default 'website' check(source_type in ('official_repository','release_feed','community_discussion','news_article','website')),
 reliability text not null default 'unrated' check(reliability in ('high','medium','low','unrated')),
 enabled boolean not null default true,last_checked timestamptz,created_at timestamptz not null default now()
);
create table if not exists public.project_updates (
 id uuid primary key default gen_random_uuid(), project_id uuid references public.projects(id) on delete cascade,
 source_id uuid references public.project_sources(id) on delete set null, headline text not null, summary text,
 source_url text not null unique check(source_url ~* '^https://'), source_published_at timestamptz, discovered_at timestamptz not null default now(),
 content_fingerprint text, confidence text not null default 'unreviewed' check(confidence in ('confirmed','probable','unverified','contradicted','unreviewed')),
 published boolean not null default false
);
create index if not exists project_updates_project_date_idx on public.project_updates(project_id,discovered_at desc);

alter table public.projects enable row level security;
alter table public.benchmark_reports enable row level security;
alter table public.project_sources enable row level security;
alter table public.project_updates enable row level security;

drop policy if exists projects_public_read on public.projects;
create policy projects_public_read on public.projects for select to anon,authenticated using(true);
drop policy if exists reports_public_approved_read on public.benchmark_reports;
create policy reports_public_approved_read on public.benchmark_reports for select to anon,authenticated using(status='approved');
drop policy if exists reports_public_pending_insert on public.benchmark_reports;
create policy reports_public_pending_insert on public.benchmark_reports for insert to anon,authenticated with check(status='pending' and personally_observed=true);
drop policy if exists sources_public_read on public.project_sources;
create policy sources_public_read on public.project_sources for select to anon,authenticated using(enabled=true and reliability in ('high','medium'));
drop policy if exists updates_public_read on public.project_updates;
create policy updates_public_read on public.project_updates for select to anon,authenticated using(published=true and confidence in ('confirmed','probable'));

grant select on public.projects,public.project_sources,public.project_updates to anon,authenticated;
grant select on public.benchmark_reports to anon,authenticated;
grant insert(project_id,build_version,gpu_model,cpu_model,ram_gb,resolution,graphics_preset,graphics_settings,average_fps,one_percent_low_fps,evidence_url,personally_observed)
on public.benchmark_reports to anon,authenticated;

-- Starter project directory: statuses intentionally remain needs_review.
insert into public.projects(slug,name,status,description) values
 ('larp-cnf','LARP / CNF','needs_review','Community-mentioned project; current status and builds require verification.'),
 ('darner','Darner','needs_review','Community-mentioned project; current status and builds require verification.'),
 ('revictory','ReVIctory','needs_review','Community-mentioned project; current status and builds require verification.')
on conflict(slug) do nothing;

-- Private queue populated by the scheduled discovery job.
create table if not exists public.candidate_projects (
 id uuid primary key default gen_random_uuid(),
 repository_url text not null unique,
 repository_name text not null,
 description text,
 stars integer not null default 0,
 pushed_at timestamptz,
 discovered_from text not null default 'GitHub repository search',
 review_status text not null default 'needs_review'
   check(review_status in ('needs_review','accepted','rejected')),
 first_seen_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now()
);
alter table public.candidate_projects enable row level security;
-- Candidate queue is private. Only trusted server-side discovery/admin credentials may access it.
revoke all on public.candidate_projects from anon, authenticated;
revoke insert, update, delete on public.projects, public.project_sources, public.project_updates from anon, authenticated;
revoke update, delete on public.benchmark_reports from anon, authenticated;
-- The scheduled private discovery workflow authenticates with the service-role key.
grant all on public.candidate_projects to service_role;
