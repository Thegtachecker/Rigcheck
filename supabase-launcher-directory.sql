-- RigCheck: add separately classified launcher/manager and runner entries.
-- All entries remain unverified until their current status is checked.
begin;

insert into public.projects(slug,name,status,description) values
('vice-launcher','Vice Launcher','needs_review','Launcher / manager. Community reports describe support for Windows, Linux and SteamOS; current features and compatibility require verification. Not a GTA VI runner/build.'),
('americas-launcher','Americas Launcher','needs_review','Launcher / manager for selecting and managing community runners. Current features and compatibility require verification. Not a GTA VI runner/build.'),
('cnf-launcher','CNF Launcher','needs_review','Launcher / manager associated with the CNF / LARP community project. Current features and compatibility require verification.'),
('larp-city','LarpCity','needs_review','Community runner / project. Current build status and compatibility require verification.'),
('larp-amd','Larp-AMD','needs_review','Community runner / build variant reported for AMD graphics. Current build status and compatibility require verification.')
on conflict (slug) do nothing;

update public.projects
set description='Community runner / project family. Kept separate from launcher/manager applications; current build status requires verification.'
where slug='larp-cnf';

update public.projects
set description='Community runner / project. Current build status and compatibility require verification.'
where slug in ('darner','revictory');

commit;
