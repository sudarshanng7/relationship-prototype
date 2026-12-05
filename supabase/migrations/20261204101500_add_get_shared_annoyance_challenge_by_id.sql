-- Narrowly scoped, authorized shared-challenge lookup by ID for recipient/creator lifecycle sync.
BEGIN;

DROP FUNCTION IF EXISTS public.get_shared_annoyance_challenge_by_id(uuid);

CREATE OR REPLACE FUNCTION public.get_shared_annoyance_challenge_by_id(p_reframe_id uuid)
RETURNS TABLE (
    id uuid,
    couple_id uuid,
    author_id uuid,
    topic_key text,
    custom_topic_label text,
    is_playful boolean,
    reframe_tone text,
    reframe_text text,
    include_reframe_with_partner boolean,
    status text,
    shared_with_partner boolean,
    challenge_idea text,
    challenge_participant text,
    challenge_timeframe text,
    challenge_reward text,
    fallback_reward text,
    challenge_outcome text,
    outcome_recorded_at timestamptz,
    outcome_recorded_by uuid,
    completed_at timestamptz,
    completed_by uuid,
    gif_provider text,
    gif_id text,
    gif_slug text,
    gif_media_url text,
    gif_preview_url text,
    gif_title text,
    created_at timestamptz,
    updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_user_id uuid := auth.uid();
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    RETURN QUERY
    SELECT
        ar.id,
        ar.couple_id,
        ar.author_id,
        ar.topic_key,
        CASE WHEN (ar.author_id = v_user_id OR ar.include_reframe_with_partner) THEN ar.custom_topic_label ELSE NULL END AS custom_topic_label,
        ar.is_playful,
        ar.reframe_tone,
        CASE WHEN (ar.author_id = v_user_id OR ar.include_reframe_with_partner) THEN ar.reframe_text ELSE NULL END AS reframe_text,
        ar.include_reframe_with_partner,
        ar.status,
        ar.shared_with_partner,
        ar.challenge_idea,
        ar.challenge_participant,
        ar.challenge_timeframe,
        ar.challenge_reward,
        ar.fallback_reward,
        ar.challenge_outcome,
        ar.outcome_recorded_at,
        ar.outcome_recorded_by,
        ar.completed_at,
        ar.completed_by,
        ar.gif_provider,
        ar.gif_id,
        ar.gif_slug,
        ar.gif_media_url,
        ar.gif_preview_url,
        ar.gif_title,
        ar.created_at,
        ar.updated_at
    FROM public.annoyance_reframes ar
    WHERE ar.id = p_reframe_id
      AND ar.shared_with_partner = true
      AND EXISTS (
          SELECT 1 FROM public.couple_members cm
          WHERE cm.couple_id = ar.couple_id
            AND cm.user_id = v_user_id
      );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_shared_annoyance_challenge_by_id(uuid) TO authenticated, service_role;

COMMIT;
