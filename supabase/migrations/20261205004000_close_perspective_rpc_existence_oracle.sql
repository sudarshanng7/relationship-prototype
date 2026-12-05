-- GIT.2b.1 / D.3: Close existence and visibility oracle on submit_event_perspective.
-- Adapted from Lineage B PR #7 Finding 5 (20261105100000_ros03c_perspective_rpc_privacy.sql).
-- Authorizes active couple membership BEFORE inspecting visibility or validating input text,
-- raising a uniform 'Event unavailable' error for both non-existent and foreign-couple events.

BEGIN;

CREATE OR REPLACE FUNCTION public.submit_event_perspective(
  p_event_id uuid,
  p_perspective_text text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_user_id uuid;
    v_event_couple_id uuid;
    v_visibility text;
    v_text text;
    v_perspective_id uuid;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    -- Authorize active couple membership FIRST (uniform 'Event unavailable' on miss or non-member)
    -- so unauthorized callers cannot distinguish non-existent, private, or foreign-couple events.
    SELECT e.couple_id, e.visibility
    INTO v_event_couple_id, v_visibility
    FROM public.relationship_events e
    JOIN public.couple_members cm
      ON cm.couple_id = e.couple_id
     AND cm.user_id = v_user_id
    WHERE e.id = p_event_id
    FOR SHARE OF e;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Event unavailable';
    END IF;

    IF v_visibility <> 'ours' THEN
        RAISE EXCEPTION 'Event is not shared';
    END IF;

    v_text := NULLIF(btrim(p_perspective_text), '');

    IF v_text IS NULL THEN
        RAISE EXCEPTION 'Perspective text is required';
    END IF;

    -- Insert or explicitly replace the CURRENT USER's perspective with newly supplied text.
    INSERT INTO public.event_perspectives (
        event_id,
        author_id,
        perspective_text,
        sharing_status
    )
    VALUES (
        p_event_id,
        v_user_id,
        v_text,
        'submitted'
    )
    ON CONFLICT (event_id, author_id)
    DO UPDATE SET
        perspective_text = EXCLUDED.perspective_text,
        sharing_status = 'submitted',
        updated_at = now()
    RETURNING id INTO v_perspective_id;

    RETURN v_perspective_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_event_perspective(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_event_perspective(uuid, text) TO authenticated;

COMMIT;
