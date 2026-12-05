-- Fix ambiguous column references (id, couple_id, user_id) against RETURNS TABLE variables
-- in public.get_challenge_memories(p_reframe_id uuid).

CREATE OR REPLACE FUNCTION public.get_challenge_memories(p_reframe_id uuid)
RETURNS TABLE(
  id uuid,
  reframe_id uuid,
  couple_id uuid,
  user_id uuid,
  reaction text,
  memory_note text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_user_id uuid;
    v_reframe record;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT ar.* INTO v_reframe
    FROM public.annoyance_reframes ar
    WHERE ar.id = p_reframe_id;

    IF v_reframe.id IS NULL THEN
        RETURN;
    END IF;

    -- Verify membership in couple
    IF NOT EXISTS (
        SELECT 1 FROM public.couple_members cm
        WHERE cm.couple_id = v_reframe.couple_id
          AND cm.user_id = v_user_id
    ) THEN
        RAISE EXCEPTION 'Forbidden: not a member of this couple';
    END IF;

    RETURN QUERY
    SELECT cm.id, cm.reframe_id, cm.couple_id, cm.user_id, cm.reaction, cm.memory_note, cm.created_at, cm.updated_at
    FROM public.challenge_memories cm
    WHERE cm.reframe_id = p_reframe_id
    ORDER BY cm.created_at ASC;
END;
$function$;
