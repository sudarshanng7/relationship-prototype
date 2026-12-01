SELECT pg_catalog.json_build_object('section','ledger',
 'versions',array_agg(version ORDER BY version),'row_count',count(*),'distinct_count',count(DISTINCT version),
 'expected_exact',count(*)=30 AND count(DISTINCT version)=30 AND array_agg(version ORDER BY version)=ARRAY['20261001000000','20261013210000','20261014154911','20261014155951','20261014193712','20261014204124','20261016100826','20261016101735','20261016144728','20261016152107','20261016155850','20261016193312','20261020120246','20261020180334','20261023090000','20261027214000','20261028184500','20261028200000','20261028220000','20261102180000','20261103200000','20261104100000','20261104120000','20261105100000','20261106120000','20261106160000','20261108120000','20261108160000','20261108180000','20261116190000']::text[],
 'version30_present',COALESCE(bool_or(version='20261116190000'),false),
 'version30_record_ok',COALESCE(bool_or(version='20261116190000'
  AND name='ros03c_revoke_anon_execute_on_couple_rpcs' AND cardinality(statements)=5
  AND array_position(statements,NULL) IS NULL),false))
FROM supabase_migrations.schema_migrations;
