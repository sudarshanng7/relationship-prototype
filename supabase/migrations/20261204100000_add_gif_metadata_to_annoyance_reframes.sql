-- Add nullable, provider-neutral GIF metadata and idempotency key to annoyance_reframes.
BEGIN;

ALTER TABLE public.annoyance_reframes
  ADD COLUMN IF NOT EXISTS gif_provider text,
  ADD COLUMN IF NOT EXISTS gif_id text,
  ADD COLUMN IF NOT EXISTS gif_slug text,
  ADD COLUMN IF NOT EXISTS gif_media_url text,
  ADD COLUMN IF NOT EXISTS gif_preview_url text,
  ADD COLUMN IF NOT EXISTS gif_title text,
  ADD COLUMN IF NOT EXISTS client_request_id text;

CREATE UNIQUE INDEX IF NOT EXISTS annoyance_reframes_author_client_request_id_idx
  ON public.annoyance_reframes (author_id, client_request_id)
  WHERE client_request_id IS NOT NULL;

DROP FUNCTION IF EXISTS public.save_annoyance_reframe(
  uuid, text, text, boolean, text, text, boolean, text, boolean, text, text, text, text, text, uuid, uuid, boolean, boolean
);

DROP FUNCTION IF EXISTS public.save_annoyance_reframe(
  uuid, text, text, boolean, text, text, boolean, text, boolean, text, text, text, text, text, uuid, uuid, boolean, boolean, text
);

DROP FUNCTION IF EXISTS public.save_annoyance_reframe(
  uuid, text, text, text, text, boolean, boolean, boolean, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text
);

CREATE OR REPLACE FUNCTION public.save_annoyance_reframe(
    p_couple_id uuid,
    p_topic_key text,
    p_custom_topic_label text,
    p_is_playful boolean,
    p_reframe_tone text,
    p_reframe_text text,
    p_include_reframe_with_partner boolean,
    p_status text,
    p_shared_with_partner boolean,
    p_challenge_idea text,
    p_challenge_participant text,
    p_challenge_timeframe text,
    p_challenge_reward text,
    p_private_note text,
    p_id uuid DEFAULT NULL,
    p_event_id uuid DEFAULT NULL,
    p_clear_reframe_text boolean DEFAULT false,
    p_clear_private_note boolean DEFAULT false,
    p_fallback_reward text DEFAULT NULL,
    p_gif_provider text DEFAULT NULL,
    p_gif_id text DEFAULT NULL,
    p_gif_slug text DEFAULT NULL,
    p_gif_media_url text DEFAULT NULL,
    p_gif_preview_url text DEFAULT NULL,
    p_gif_title text DEFAULT NULL,
    p_client_request_id text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = 'public'
AS $$
DECLARE
    v_user_id uuid;
    v_reframe_id uuid;
    v_private_note text;
    v_custom_topic text;
    v_client_request_id text;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.couple_members cm
        WHERE cm.couple_id = p_couple_id
          AND cm.user_id = v_user_id
    ) THEN
        RAISE EXCEPTION 'User is not a member of this couple';
    END IF;

    v_private_note := NULLIF(trim(p_private_note), '');
    v_custom_topic := NULLIF(trim(p_custom_topic_label), '');
    v_client_request_id := NULLIF(trim(p_client_request_id), '');

    IF p_id IS NULL AND v_client_request_id IS NOT NULL THEN
        SELECT ar.id
        INTO v_reframe_id
        FROM public.annoyance_reframes ar
        WHERE ar.author_id = v_user_id
          AND ar.client_request_id = v_client_request_id
        LIMIT 1;

        IF v_reframe_id IS NOT NULL THEN
            RETURN v_reframe_id;
        END IF;
    END IF;

    IF p_id IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.annoyance_reframes
            WHERE id = p_id AND author_id = v_user_id
        ) THEN
            RAISE EXCEPTION 'Reframe not found or not owned by user';
        END IF;

        UPDATE public.annoyance_reframes
        SET
            topic_key = COALESCE(NULLIF(trim(p_topic_key), ''), topic_key),
            custom_topic_label = CASE
                WHEN p_custom_topic_label IS NOT NULL THEN NULLIF(trim(p_custom_topic_label), '')
                ELSE custom_topic_label
            END,
            is_playful = COALESCE(p_is_playful, is_playful),
            reframe_tone = CASE
                WHEN p_reframe_tone IS NOT NULL THEN NULLIF(trim(p_reframe_tone), '')
                ELSE reframe_tone
            END,
            reframe_text = CASE
                WHEN p_clear_reframe_text THEN NULL
                WHEN p_reframe_text IS NOT NULL THEN NULLIF(trim(p_reframe_text), '')
                ELSE reframe_text
            END,
            include_reframe_with_partner = COALESCE(p_include_reframe_with_partner, include_reframe_with_partner),
            status = COALESCE(p_status, status),
            shared_with_partner = COALESCE(p_shared_with_partner, shared_with_partner),
            challenge_idea = CASE
                WHEN p_challenge_idea IS NOT NULL THEN NULLIF(trim(p_challenge_idea), '')
                ELSE challenge_idea
            END,
            challenge_participant = COALESCE(p_challenge_participant, challenge_participant),
            challenge_timeframe = COALESCE(p_challenge_timeframe, challenge_timeframe),
            challenge_reward = COALESCE(p_challenge_reward, challenge_reward),
            fallback_reward = COALESCE(p_fallback_reward, fallback_reward),
            gif_provider = COALESCE(NULLIF(trim(p_gif_provider), ''), gif_provider),
            gif_id = COALESCE(NULLIF(trim(p_gif_id), ''), gif_id),
            gif_slug = COALESCE(NULLIF(trim(p_gif_slug), ''), gif_slug),
            gif_media_url = COALESCE(NULLIF(trim(p_gif_media_url), ''), gif_media_url),
            gif_preview_url = COALESCE(NULLIF(trim(p_gif_preview_url), ''), gif_preview_url),
            gif_title = COALESCE(NULLIF(trim(p_gif_title), ''), gif_title),
            event_id = COALESCE(p_event_id, event_id),
            updated_at = now()
        WHERE id = p_id AND author_id = v_user_id;

        v_reframe_id := p_id;
    ELSE
        INSERT INTO public.annoyance_reframes (
            couple_id,
            author_id,
            topic_key,
            custom_topic_label,
            is_playful,
            reframe_tone,
            reframe_text,
            include_reframe_with_partner,
            status,
            shared_with_partner,
            challenge_idea,
            challenge_participant,
            challenge_timeframe,
            challenge_reward,
            fallback_reward,
            gif_provider,
            gif_id,
            gif_slug,
            gif_media_url,
            gif_preview_url,
            gif_title,
            client_request_id,
            event_id
        ) VALUES (
            p_couple_id,
            v_user_id,
            COALESCE(NULLIF(trim(p_topic_key), ''), 'custom'),
            v_custom_topic,
            COALESCE(p_is_playful, true),
            NULLIF(trim(p_reframe_tone), ''),
            CASE WHEN p_clear_reframe_text THEN NULL ELSE NULLIF(trim(p_reframe_text), '') END,
            COALESCE(p_include_reframe_with_partner, false),
            COALESCE(p_status, 'draft'),
            COALESCE(p_shared_with_partner, false),
            NULLIF(trim(p_challenge_idea), ''),
            p_challenge_participant,
            p_challenge_timeframe,
            p_challenge_reward,
            p_fallback_reward,
            NULLIF(trim(p_gif_provider), ''),
            NULLIF(trim(p_gif_id), ''),
            NULLIF(trim(p_gif_slug), ''),
            NULLIF(trim(p_gif_media_url), ''),
            NULLIF(trim(p_gif_preview_url), ''),
            NULLIF(trim(p_gif_title), ''),
            v_client_request_id,
            p_event_id
        )
        RETURNING id INTO v_reframe_id;
    END IF;

    IF to_regclass('public.annoyance_reframe_private_notes') IS NOT NULL THEN
        IF p_clear_private_note THEN
            DELETE FROM public.annoyance_reframe_private_notes
            WHERE reframe_id = v_reframe_id AND author_id = v_user_id;
        ELSIF v_private_note IS NOT NULL THEN
            INSERT INTO public.annoyance_reframe_private_notes (
                reframe_id,
                author_id,
                private_note
            ) VALUES (
                v_reframe_id,
                v_user_id,
                v_private_note
            )
            ON CONFLICT (reframe_id) DO UPDATE
            SET private_note = EXCLUDED.private_note,
                updated_at = now();
        END IF;
    END IF;

    RETURN v_reframe_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.save_annoyance_reframe(
    uuid, text, text, boolean, text, text, boolean, text, boolean, text, text, text, text, text, uuid, uuid, boolean, boolean, text, text, text, text, text, text, text, text
) TO authenticated, service_role;

DROP FUNCTION IF EXISTS public.get_active_partner_annoyance_challenges(uuid);

CREATE OR REPLACE FUNCTION public.get_active_partner_annoyance_challenges(p_couple_id uuid)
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
    v_user_id uuid;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.couple_members cm
        WHERE cm.couple_id = p_couple_id AND cm.user_id = v_user_id
    ) THEN
        RAISE EXCEPTION 'User is not a member of this couple';
    END IF;

    RETURN QUERY
    SELECT
        ar.id,
        ar.couple_id,
        ar.author_id,
        ar.topic_key,
        CASE WHEN ar.include_reframe_with_partner THEN ar.custom_topic_label ELSE NULL END AS custom_topic_label,
        ar.is_playful,
        ar.reframe_tone,
        CASE WHEN ar.include_reframe_with_partner THEN ar.reframe_text ELSE NULL END AS reframe_text,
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
    WHERE ar.couple_id = p_couple_id
      AND ar.author_id <> v_user_id
      AND ar.shared_with_partner = true
      AND ar.status IN ('active', 'resolved')
    ORDER BY ar.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_active_partner_annoyance_challenges(uuid) TO authenticated, service_role;

COMMIT;
