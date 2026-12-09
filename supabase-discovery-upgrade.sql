-- Run once in Supabase SQL Editor after deploying the updated discovery workflow.
-- Adds review-only classification and duplicate hints; does not delete or publish rows.
alter table public.candidate_projects
  add column if not exists candidate_type text not null default 'unknown',
  add column if not exists classification_reason text,
  add column if not exists classification_confidence numeric(4,3),
  add column if not exists duplicate_group text,
  add column if not exists duplicate_count integer not null default 1,
  add column if not exists duplicate_reason text;

alter table public.candidate_projects
  drop constraint if exists candidate_projects_candidate_type_check;
alter table public.candidate_projects
  add constraint candidate_projects_candidate_type_check
  check (candidate_type in ('runtime_candidate','launcher','tracker','archive','documentation','unrelated','unknown'));

create index if not exists candidate_projects_candidate_type_idx
  on public.candidate_projects(candidate_type);
create index if not exists candidate_projects_duplicate_group_idx
  on public.candidate_projects(duplicate_group)
  where duplicate_group is not null;
