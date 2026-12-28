-- Mailbox profiles: profile picture, job title, short bio.
-- Run once in the Supabase SQL editor (BEFORE deploying the matching code).
--
-- Photos live in a PUBLIC bucket called "avatars". Public on purpose: email
-- apps (Gmail, Outlook, other Vertex Mail inboxes) have to be able to load the
-- picture from a plain link. Files are uploaded/removed only through the
-- /api/mail/profile routes, which check the signed-in user owns the mailbox,
-- so no storage write policies are needed.

alter table mailboxes
  add column if not exists avatar_path text,
  add column if not exists job_title text,
  add column if not exists about text,
  add column if not exists share_profile_in_emails boolean not null default true;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])  -- 1 MB
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
