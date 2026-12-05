-- GIT.2b.1 / D.2: Require active couple membership for relationship_events DELETE and UPDATE.
-- Adapted from Lineage B PR #7 Finding 8 (20261106120000_ros03c_require_membership_for_event_deletion.sql)
-- without altering Lineage A's repair workflow columns or RPCs.

BEGIN;

DROP POLICY IF EXISTS "Creators can delete their events" ON public.relationship_events;
CREATE POLICY "Creators can delete their events"
  ON public.relationship_events
  FOR DELETE
  TO authenticated
  USING (
    creator_id = (SELECT auth.uid() AS uid)
    AND couple_id IN (SELECT private.user_couple_ids() AS user_couple_ids)
  );

DROP POLICY IF EXISTS "Creators can update their events" ON public.relationship_events;
CREATE POLICY "Creators can update their events"
  ON public.relationship_events
  FOR UPDATE
  TO authenticated
  USING (
    creator_id = (SELECT auth.uid() AS uid)
    AND couple_id IN (SELECT private.user_couple_ids() AS user_couple_ids)
  )
  WITH CHECK (
    creator_id = (SELECT auth.uid() AS uid)
    AND couple_id IN (SELECT private.user_couple_ids() AS user_couple_ids)
  );

COMMIT;
