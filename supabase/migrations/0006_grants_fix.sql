-- ============================================================================
-- Shivam Wood Works — Schema, Table, Sequence & Function Grants (Migration 0006)
-- Fixes 403 Forbidden on PostgREST when recreating a fresh Supabase project.
-- Row-Level Security (RLS) policies continue enforcing strict Owner vs Worker access.
-- ============================================================================

grant usage on schema public to anon, authenticated;

-- Authenticated users get table/sequence privileges; RLS restricts every row!
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_owner() to authenticated;

-- Anonymous visitors get ZERO direct table access — ONLY price-free public RPCs
revoke all on all tables in schema public from anon;
grant execute on function public.get_public_settings() to anon, authenticated;
grant execute on function public.get_public_catalog() to anon, authenticated;

-- Ensure any future tables/sequences created in public also inherit authenticated grants
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;
