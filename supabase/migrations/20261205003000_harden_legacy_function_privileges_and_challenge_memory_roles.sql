-- GIT.2b.1 / D.1: Harden legacy function EXECUTE privileges and scope challenge_memories policies to authenticated.
-- Adapted from Lineage B commit 95aa286 (20261116190000_ros03c_revoke_anon_execute_on_couple_rpcs.sql)
-- and G.6.2 security audit findings.
-- Additive, idempotent, preserves all existing RPC signatures, owners, and service_role access.

BEGIN;

-- 1. Revoke PUBLIC and anon EXECUTE on 5 user-facing RPCs; keep authenticated EXECUTE.
REVOKE ALL ON FUNCTION public.accept_couple_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_couple_invite(text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_active_partner_annoyance_challenges(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_active_partner_annoyance_challenges(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.get_partner_display_name() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_partner_display_name() TO authenticated;

REVOKE ALL ON FUNCTION public.get_shared_annoyance_challenge_by_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shared_annoyance_challenge_by_id(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.save_annoyance_reframe(
  uuid, text, text, boolean, text, text, boolean, text, boolean,
  text, text, text, text, text, uuid, uuid, boolean, boolean,
  text, text, text, text, text, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_annoyance_reframe(
  uuid, text, text, boolean, text, text, boolean, text, boolean,
  text, text, text, text, text, uuid, uuid, boolean, boolean,
  text, text, text, text, text, text, text, text
) TO authenticated;

-- 2. Revoke PUBLIC, anon, and authenticated EXECUTE on 8 internal trigger functions.
-- Triggers execute internally via PostgreSQL and never require direct client RPC privileges.
REVOKE ALL ON FUNCTION public.annoyance_reframes_validate() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friction_moment_relations_protect_identity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friction_moment_relations_set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friction_repair_memory_suppressions_protect_identity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friction_repair_memory_suppressions_set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friction_repair_memory_suppressions_validate() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.suspend_event_perspectives() FROM PUBLIC, anon, authenticated;

-- 3. Scope challenge_memories RLS policies explicitly to authenticated (instead of public)
-- while preserving couple-membership and ownership checks.
DROP POLICY IF EXISTS "Couple members can view challenge memories" ON public.challenge_memories;
CREATE POLICY "Couple members can view challenge memories"
  ON public.challenge_memories
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.couple_members cm
      WHERE cm.couple_id = challenge_memories.couple_id
        AND cm.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can insert own challenge memories" ON public.challenge_memories;
CREATE POLICY "Users can insert own challenge memories"
  ON public.challenge_memories
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.couple_members cm
      WHERE cm.couple_id = challenge_memories.couple_id
        AND cm.user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM public.annoyance_reframes ar
      WHERE ar.id = challenge_memories.reframe_id
        AND ar.couple_id = challenge_memories.couple_id
    )
  );

DROP POLICY IF EXISTS "Users can update own challenge memories" ON public.challenge_memories;
CREATE POLICY "Users can update own challenge memories"
  ON public.challenge_memories
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.couple_members cm
      WHERE cm.couple_id = challenge_memories.couple_id
        AND cm.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.couple_members cm
      WHERE cm.couple_id = challenge_memories.couple_id
        AND cm.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can delete own challenge memories" ON public.challenge_memories;
CREATE POLICY "Users can delete own challenge memories"
  ON public.challenge_memories
  FOR DELETE
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.couple_members cm
      WHERE cm.couple_id = challenge_memories.couple_id
        AND cm.user_id = (SELECT auth.uid())
    )
  );

COMMIT;
