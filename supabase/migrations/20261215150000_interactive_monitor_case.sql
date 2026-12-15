-- Register the Interactive Monitor so its session events are accepted.
-- The session id is the room code. Name, email, hospital, and participant
-- count travel in checkpoint metadata (personName, personEmail, and the
-- other person* keys). The shared validator rejects the bare keys name and email.

insert into public.cases (case_key, display_name, active, app_version)
values ('SimBox_Interactive_Monitor', 'SimBox Interactive Monitor', true, '1.0.0')
on conflict (case_key) do update
set display_name = excluded.display_name,
    active = true,
    app_version = excluded.app_version,
    updated_at = now();
