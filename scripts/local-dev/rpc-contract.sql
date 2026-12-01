WITH expected(signature,body_hash,definer,result_type,volatility,argnames) AS (VALUES
 ('public.accept_couple_invite(text)','05be705853244d8bfa410b57df8868bd0eac2959666f56101879fba8874cadba',false,'uuid','v',ARRAY['invite_code']::text[]),
 ('public.get_partner_display_name()','0d1216006a90b022889eb3b4eb9b9706362cb04c70e9cc2cf68f854597a57657',true,'text','s',ARRAY[]::text[])),
observed AS (SELECT e.signature,p.oid IS NOT NULL AS present,
 (p.proowner=(SELECT oid FROM pg_catalog.pg_roles WHERE rolname='postgres') AND p.prokind='f'
 AND p.prolang=(SELECT oid FROM pg_catalog.pg_language WHERE lanname='sql')
 AND p.prosecdef IS NOT DISTINCT FROM e.definer AND p.proconfig IS NOT DISTINCT FROM ARRAY['search_path=""']::text[]
 AND p.prorettype=pg_catalog.to_regtype(e.result_type) AND NOT p.proretset AND p.provolatile::text=e.volatility
 AND p.proparallel='u' AND NOT p.proisstrict AND NOT p.proleakproof AND p.prosupport=0 AND p.provariadic=0
 AND p.pronargdefaults=0 AND p.proargmodes IS NULL AND p.proallargtypes IS NULL AND p.prosqlbody IS NULL
 AND COALESCE(p.proargnames,ARRAY[]::text[]) IS NOT DISTINCT FROM e.argnames
 AND encode(pg_catalog.sha256(pg_catalog.convert_to(p.prosrc,'UTF8')),'hex')=e.body_hash
 AND (SELECT count(*) FROM pg_catalog.pg_proc q WHERE q.pronamespace=p.pronamespace AND q.proname=p.proname)=1
 ) AS contract_ok,
 encode(pg_catalog.sha256(pg_catalog.convert_to(p.prosrc,'UTF8')),'hex') AS body_sha256,
 pg_catalog.has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,
 pg_catalog.has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
 pg_catalog.has_function_privilege('service_role',p.oid,'EXECUTE') AS service_role_execute,
 (pg_catalog.has_schema_privilege('authenticated',p.pronamespace,'USAGE')
  AND pg_catalog.has_schema_privilege('service_role',p.pronamespace,'USAGE')) AS intended_schema_usage,
 (p.proacl IS NOT NULL AND (SELECT count(*) FROM pg_catalog.aclexplode(p.proacl))=3
  AND (SELECT count(DISTINCT grantee) FROM pg_catalog.aclexplode(p.proacl))=3
  AND NOT EXISTS(SELECT 1 FROM pg_catalog.aclexplode(p.proacl) a WHERE
   a.grantee NOT IN (SELECT oid FROM pg_catalog.pg_roles WHERE rolname IN ('postgres','authenticated','service_role'))
   OR a.grantor<>(SELECT oid FROM pg_catalog.pg_roles WHERE rolname='postgres')
   OR a.privilege_type<>'EXECUTE' OR a.is_grantable)) AS exact_direct_acl,
 ((SELECT count(*) FROM pg_catalog.pg_roles WHERE rolname IN ('postgres','anon','authenticated','service_role'))=4
 AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname IN ('anon','authenticated') AND (rolsuper OR rolbypassrls))
 AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_roles r WHERE r.rolname<>'anon'
  AND (pg_catalog.pg_has_role('anon',r.oid,'USAGE') OR pg_catalog.pg_has_role('anon',r.oid,'SET')))) AS ordinary_role_routes_ok
 FROM expected e LEFT JOIN pg_catalog.pg_proc p ON p.oid=pg_catalog.to_regprocedure(e.signature))
SELECT pg_catalog.json_build_object('section','functions','items',
 (SELECT pg_catalog.json_agg(pg_catalog.row_to_json(o) ORDER BY signature) FROM observed o));
