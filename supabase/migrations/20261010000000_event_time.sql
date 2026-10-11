-- Migration: optional start time for events
--
-- Multiple events can already share a day; this adds an optional, free-form
-- start time so admins can distinguish them (e.g. "09:00 am" vs "06:30 pm").
alter table public.events
  add column if not exists time text;
