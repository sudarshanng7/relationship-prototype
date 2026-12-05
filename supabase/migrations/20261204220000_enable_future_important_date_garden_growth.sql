-- ============================================================================
-- G.5g.2: Enable Past, Present, and Future Shared Important Dates in Garden
-- ============================================================================
-- Updates private.acknowledge_garden_growth_impl so shared couple_important_dates
-- are eligible for Garden growth and independent partner acknowledgement
-- immediately upon creation, regardless of whether event_date is past, present,
-- or future. All couple membership validation, per-user isolation, and
-- privilege hardening remain strictly enforced.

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
  v_couple_id uuid;
  v_ack_at timestamptz;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_event_kind IS NULL OR p_source_id IS NULL THEN
    RAISE EXCEPTION 'Garden element unavailable';
  END IF;

  -- Resolve authoritative couple_id and enforce complete G.5b/c + G.5g.2 eligibility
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
      -- G.5g.2: Past, present, and future shared important dates are immediately eligible
      SELECT d.couple_id
      INTO v_couple_id
      FROM public.couple_important_dates d
      WHERE d.id = p_source_id;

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

  -- Strictly validate caller is an authorized member of the element's couple
  IF NOT EXISTS (
    SELECT 1
    FROM public.couple_members cm
    WHERE cm.couple_id = v_couple_id
      AND cm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Garden element unavailable';
  END IF;

  -- Idempotent per-user insert preserving original acknowledged_at timestamp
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

  SELECT g.acknowledged_at
  INTO v_ack_at
  FROM public.garden_growth_acknowledgements g
  WHERE g.user_id = v_user_id
    AND g.couple_id = v_couple_id
    AND g.event_kind = p_event_kind
    AND g.source_id = p_source_id;

  RETURN v_ack_at;
END;
$$;

REVOKE ALL ON FUNCTION private.acknowledge_garden_growth_impl(text, uuid) FROM PUBLIC, anon, authenticated;
