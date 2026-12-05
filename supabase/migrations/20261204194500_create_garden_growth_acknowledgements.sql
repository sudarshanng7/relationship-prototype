-- Migration: create_garden_growth_acknowledgements (G.5d.2)
-- Description:
--   1. Tracks when a relationship_event becomes shared (`shared_at`) so previously private
--      positive moments that transition to `visibility = 'ours'` carry an accurate shared
--      introduction timestamp.
--   2. Establishes a single server-controlled rollout cutoff (`private.garden_discovery_config`)
--      identical for both partners so pre-rollout historical memories do not flood discovery
--      while post-rollout memories remain discoverable for both partners independently.
--   3. Creates `public.garden_growth_acknowledgements` with strict per-user RLS and
--      hardened `private.*` implementation functions exposed through least-privilege RPCs.

BEGIN;

-- 1. Track authoritative shared introduction timestamp on relationship_events
ALTER TABLE public.relationship_events
  ADD COLUMN IF NOT EXISTS shared_at timestamptz;

UPDATE public.relationship_events
SET shared_at = created_at
WHERE visibility = 'ours'
  AND shared_at IS NULL;

CREATE OR REPLACE FUNCTION private.sync_relationship_event_shared_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.visibility = 'ours' THEN
      NEW.shared_at := COALESCE(NEW.shared_at, NEW.created_at, now());
    ELSE
      NEW.shared_at := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.visibility = 'ours' AND OLD.visibility IS DISTINCT FROM 'ours' THEN
      NEW.shared_at := now();
    ELSIF NEW.visibility = 'mine' THEN
      NEW.shared_at := NULL;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_relationship_event_sync_shared_at ON public.relationship_events;
CREATE TRIGGER on_relationship_event_sync_shared_at
BEFORE INSERT OR UPDATE OF visibility ON public.relationship_events
FOR EACH ROW
EXECUTE FUNCTION private.sync_relationship_event_shared_at();

REVOKE ALL ON FUNCTION private.sync_relationship_event_shared_at() FROM PUBLIC, anon, authenticated;

-- 2. Stable, server-controlled rollout timestamp (identical for both partners)
CREATE TABLE IF NOT EXISTS private.garden_discovery_config (
  id smallint PRIMARY KEY CHECK (id = 1),
  rollout_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO private.garden_discovery_config (id, rollout_at)
VALUES (1, now())
ON CONFLICT (id) DO NOTHING;

REVOKE ALL ON TABLE private.garden_discovery_config FROM PUBLIC, anon, authenticated;

-- 3. Per-partner Garden new-growth acknowledgements table
CREATE TABLE IF NOT EXISTS public.garden_growth_acknowledgements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_kind text NOT NULL,
  source_id uuid NOT NULL,
  acknowledged_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT garden_growth_acknowledgements_unique UNIQUE (user_id, couple_id, event_kind, source_id),
  CONSTRAINT garden_growth_acknowledgements_event_kind_check CHECK (
    event_kind IN ('positive_moment', 'reconnection', 'important_date', 'completed_challenge')
  )
);

CREATE INDEX IF NOT EXISTS garden_growth_acknowledgements_couple_user_idx
  ON public.garden_growth_acknowledgements USING btree (couple_id, user_id, acknowledged_at DESC);

ALTER TABLE public.garden_growth_acknowledgements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own garden growth acknowledgements" ON public.garden_growth_acknowledgements;
CREATE POLICY "Users can read own garden growth acknowledgements"
  ON public.garden_growth_acknowledgements
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND couple_id IN (SELECT private.user_couple_ids())
  );

REVOKE ALL ON TABLE public.garden_growth_acknowledgements FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.garden_growth_acknowledgements TO authenticated;
GRANT ALL ON TABLE public.garden_growth_acknowledgements TO service_role;

-- 4. Privileged implementations in non-exposed private schema
CREATE OR REPLACE FUNCTION private.get_garden_discovery_rollout_at_impl()
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_rollout_at timestamptz;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT c.rollout_at
  INTO v_rollout_at
  FROM private.garden_discovery_config c
  WHERE c.id = 1;

  RETURN COALESCE(v_rollout_at, now());
END;
$$;

CREATE OR REPLACE FUNCTION private.acknowledge_garden_growth_impl(
  p_event_kind text,
  p_source_id uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_couple_id uuid := NULL;
  v_ack_at timestamptz;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_event_kind IS NULL OR p_source_id IS NULL THEN
    RAISE EXCEPTION 'Garden element unavailable';
  END IF;

  -- Source-first couple derivation & full G.5b/c eligibility enforcement
  CASE p_event_kind
    WHEN 'positive_moment' THEN
      SELECT e.couple_id
      INTO v_couple_id
      FROM public.relationship_events e
      WHERE e.id = p_source_id
        AND e.visibility = 'ours'
        AND e.event_type = 'positive';

    WHEN 'reconnection' THEN
      SELECT e.couple_id
      INTO v_couple_id
      FROM public.relationship_events e
      WHERE e.id = p_source_id
        AND e.visibility = 'ours'
        AND e.event_type = 'friction'
        AND e.status = 'reconnected'
        AND e.reconnected_at IS NOT NULL;

    WHEN 'important_date' THEN
      SELECT d.couple_id
      INTO v_couple_id
      FROM public.couple_important_dates d
      WHERE d.id = p_source_id
        AND d.event_date <= (now() AT TIME ZONE 'UTC')::date;

    WHEN 'completed_challenge' THEN
      SELECT r.couple_id
      INTO v_couple_id
      FROM public.annoyance_reframes r
      WHERE r.id = p_source_id
        AND r.shared_with_partner = true
        AND r.completed_at IS NOT NULL
        AND (
          r.status IS NULL
          OR lower(r.status) NOT IN (
            'cancelled', 'canceled', 'declined', 'open', 'active', 'draft', 'pending', 'unresolved'
          )
        );

    ELSE
      RAISE EXCEPTION 'Garden element unavailable';
  END CASE;

  IF v_couple_id IS NULL THEN
    RAISE EXCEPTION 'Garden element unavailable';
  END IF;

  -- Validate active couple membership for caller
  IF NOT EXISTS (
    SELECT 1
    FROM public.couple_members cm
    WHERE cm.couple_id = v_couple_id
      AND cm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Garden element unavailable';
  END IF;

  INSERT INTO public.garden_growth_acknowledgements (
    couple_id,
    user_id,
    event_kind,
    source_id,
    acknowledged_at
  )
  VALUES (
    v_couple_id,
    v_user_id,
    p_event_kind,
    p_source_id,
    now()
  )
  ON CONFLICT (user_id, couple_id, event_kind, source_id) DO NOTHING;

  SELECT a.acknowledged_at
  INTO v_ack_at
  FROM public.garden_growth_acknowledgements a
  WHERE a.user_id = v_user_id
    AND a.couple_id = v_couple_id
    AND a.event_kind = p_event_kind
    AND a.source_id = p_source_id;

  RETURN v_ack_at;
END;
$$;

REVOKE ALL ON FUNCTION private.get_garden_discovery_rollout_at_impl() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.acknowledge_garden_growth_impl(text, uuid) FROM PUBLIC, anon, authenticated;

-- 5. Secured public API wrappers (authenticated only)
CREATE OR REPLACE FUNCTION public.get_garden_discovery_rollout_at()
RETURNS timestamptz
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.get_garden_discovery_rollout_at_impl();
$$;

CREATE OR REPLACE FUNCTION public.acknowledge_garden_growth(
  p_event_kind text,
  p_source_id uuid
)
RETURNS timestamptz
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.acknowledge_garden_growth_impl(p_event_kind, p_source_id);
$$;

REVOKE ALL ON FUNCTION public.get_garden_discovery_rollout_at() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_garden_discovery_rollout_at() TO authenticated;

REVOKE ALL ON FUNCTION public.acknowledge_garden_growth(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acknowledge_garden_growth(text, uuid) TO authenticated;

COMMIT;
