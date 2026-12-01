#!/usr/bin/env python3
"""Replay the exact pinned 30-file baseline on a bootstrapped disposable target."""
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
import stat
import sys
from datetime import datetime, timezone
from urllib.parse import urlencode

import bootstrap
b=vars(bootstrap)
need, run, out = (b[k] for k in ("need", "run", "out"))
ROOT, REPO, HEAD, CLI, PROJECT = (b[k] for k in ("ROOT", "REPO", "HEAD", "CLI", "PROJECT"))
TARGET = ROOT / "step108b"
EVIDENCE = TARGET / "evidence.jsonl"
PG = AUTH = NETWORK = SYSTEM_ID = None
PORT = b["PORT"]
MANIFEST = REPO / "docs/events/ros-03c-review/ROS-03C-stage30-migration-manifest.json"
MANIFEST_HASH = "ef3e3f3320572075fc1c561c3e5381e6ff61fc0ee3f2435edb27c5b2b09effdc"
LAST = "20261116190000_ros03c_revoke_anon_execute_on_couple_rpcs.sql"
BOOTSTRAP_EVIDENCE = ROOT / "evidence.jsonl"
PRIVATE = ROOT / "private"
TABLES = ("couple_invites", "couple_members", "couples", "event_perspectives", "event_private_reflections",
          "event_repair_states", "profiles", "relationship_events")
CONFIG = ('project_id = "' + PROJECT + '"\n'
          '[db.migrations]\nenabled = true\nschema_paths = []\n'
          '[db.seed]\nenabled = false\nsql_paths = []\n'
          '[experimental]\nstack = false\n')
PHASE = "preflight"
WRITING = False


def digest(data):
    return hashlib.sha256(data).hexdigest()


def log(event, **fields):
    line = json.dumps({"time_utc":datetime.now(timezone.utc).isoformat(),"event":event,**fields}, sort_keys=True)
    print(line, flush=True)
    if WRITING:
        with EVIDENCE.open("a", encoding="utf-8") as f:
            f.write(line + "\n")


def owned(path, mode, directory=False):
    info=path.lstat()
    need(path.resolve() == path and info.st_uid == os.getuid() and stat.S_IMODE(info.st_mode) == mode
         and (stat.S_ISDIR(info.st_mode) if directory else stat.S_ISREG(info.st_mode)), "unsafe trial path permissions")


def origin():
    b["check_repo"]()
    need(digest(MANIFEST.read_bytes()) == MANIFEST_HASH, "pinned migration manifest changed")
    manifest=json.loads(MANIFEST.read_text())
    check=json.loads(out(run(["/usr/bin/python3","-B",str(REPO/"scripts/ros03c_acceptance.py"),"--json"],"source inventory checker")))
    need(check["source_inventory"] == "VERIFIED" and check["source_migration_count"] == 30, "source checker rejected inventory")
    entries=manifest["migrations"]
    names=[e["file"] for e in entries]
    need(len(names) == 30 and len(set(names)) == 30 and names == sorted(names) and names[-1] == LAST,
         "unexpected source migration order")
    need([e["version"] for e in entries] == check["source_migration_versions"], "source versions differ from manifest")
    verify_files(REPO/"supabase"/"migrations", entries)
    need(digest(CLI.read_bytes()) == b["CLI_HASH"], "pinned CLI executable digest changed")
    return entries


def verify_files(folder, entries):
    need(sorted(p.name for p in folder.iterdir()) == [e["file"] for e in entries], "migration directory differs")
    for entry in entries:
        path=folder/entry["file"]
        need(path.is_file() and not path.is_symlink(), "migration path is not a regular file")
        data=path.read_bytes()
        need(len(data) == entry["bytes"] and digest(data) == entry["sha256"], "migration hash or size differs")


def query(password, statement):
    return b["connection_query"](PRIVATE,password,statement)


def bind_identity():
    global PG, AUTH, NETWORK, SYSTEM_ID
    events=[json.loads(line) for line in BOOTSTRAP_EVIDENCE.read_text().splitlines()]
    def one(name):
        matching=[e for e in events if e["event"]==name]
        need(len(matching)==1,"bootstrap journal missing unique "+name)
        return matching[0]
    success=one("step108a_pass")
    PG, AUTH, NETWORK=(one(name)["id"] for name in
        ("database_container_created","auth_job_exited","network_created"))
    SYSTEM_ID=success["system_identifier"]
    need(all(re.fullmatch(r"[a-f0-9]{64}",cid) for cid in (PG,AUTH,NETWORK)) and
         str(SYSTEM_ID).isdigit(),"bootstrap object IDs malformed")
    need(success["ports"]==b["BIND"] and success["vendor_auth_versions"]==82 and
         success["application_versions"]==0 and one("preflight_pass")["project"]==PROJECT and
         one("auth_job_exited")["exit_code"]==0,"bootstrap evidence differs")
    for directory in (ROOT,PRIVATE):
        owned(directory,0o700,True)
    for file in (PRIVATE/"database-password",PRIVATE/"ca.crt",BOOTSTRAP_EVIDENCE):
        owned(file,0o600)
    ca=run([b["OPENSSL"],"x509","-in",str(PRIVATE/"ca.crt"),"-outform","DER"],"CA fingerprint").stdout
    need(one("tls_material_created")["ca.crt"]==digest(ca),"dedicated CA identity differs")
    return success


def target_guard(success):
    d=b["docker"]
    need(out(d("info","--format","{{.ID}} {{.OperatingSystem}} {{.DockerRootDir}} {{.Driver}}")) ==
         b["DAEMON"]+" Docker Desktop /var/lib/docker overlay2","Docker Desktop daemon differs")
    db=b["container_check"](PG,b["DATABASE"],b["PG_IMAGE"][1],NETWORK,published=True)
    auth=b["container_check"](AUTH,b["AUTH"],b["AUTH_IMAGE"][1],NETWORK)
    need(db["state"]=="running" and auth["state"]=="exited" and auth["exit"]==0 and not auth["oom"],
         "database or vendor Auth job state differs")
    b["network_check"](NETWORK,{PG})
    b["volume_check"]()
    control=out(d("container","exec","--env","LC_ALL=C",PG,"pg_controldata","/var/lib/postgresql/data"))
    need(re.search(r"^Database system identifier:\s*"+SYSTEM_ID+r"$",control,re.M),"on-disk system ID differs")


def load_target():
    success=bind_identity()
    password=(PRIVATE/"database-password").read_text(encoding="ascii")
    need(re.fullmatch(r"[a-f0-9]{64}",password),"unexpected private credential file format")
    target_guard(success)
    return success,password


AUTH_SQL="""SELECT json_build_object(
 'versions',(SELECT json_agg(version ORDER BY version) FROM auth.schema_migrations),
 'users',(SELECT count(*) FROM auth.users),
 'identities',(SELECT count(*) FROM auth.identities),
 'sessions',(SELECT count(*) FROM auth.sessions),
 'routines',(SELECT md5(jsonb_agg(jsonb_build_array(p.oid,p.proname,p.prosrc,pg_get_userbyid(p.proowner),p.proacl::text)
                          ORDER BY p.oid)::text)
             FROM pg_proc p WHERE p.pronamespace='auth'::regnamespace AND p.prokind='f'),
 'tables',(SELECT md5(jsonb_agg(jsonb_build_array(c.oid,c.relname,c.relacl::text,c.relrowsecurity,
                   pg_get_userbyid(c.relowner)) ORDER BY c.oid)::text)
             FROM pg_class c WHERE c.relnamespace='auth'::regnamespace AND c.relkind IN ('r','p')))"""


def tls(password):
    result=query(password,b["CATALOG_SQL"])
    need(result["system_id"]==SYSTEM_ID and result["version_num"]==170011 and result["database"]=="postgres"
         and result["session_role"]==result["current_role"]=="postgres" and result["ssl"] is True
         and result["read_only"] is True and result["protocol"] in ("TLSv1.2","TLSv1.3") and result["bits"]>=128,
         "SQL system identity, role or TLS differs")
    need(all(result[k] is True for k in ("auth_schema","auth_users","auth_identities","auth_sessions","auth_uid",
             "auth_jwt","auth_role","auth_ledger","roles_ok","service_role")),"vendor Auth catalog incomplete")
    return result


def untouched(password):
    result=b["verify_db"](PRIVATE,password,SYSTEM_ID)
    need(not result["application_ledger"],"target already has an application migration ledger")
    auth=query(password,AUTH_SQL)
    need(len(auth["versions"])==82 and len(set(auth["versions"]))==82
         and auth["users"]==auth["identities"]==auth["sessions"]==0
         and auth["routines"] and auth["tables"],"vendor Auth ledger or fixtures differ")
    return auth


def schema_hash(password):
    dsn=(f"host=127.0.0.1 hostaddr=127.0.0.1 port={PORT} dbname=postgres user=postgres "
         f"sslmode=verify-full sslrootcert={PRIVATE/'ca.crt'} connect_timeout=5")
    env={**b["ENV"],"PGPASSWORD":password,"PGPASSFILE":"/dev/null","PGOPTIONS":"-c default_transaction_read_only=on"}
    data=run(["/usr/lib/postgresql/17/bin/pg_dump","--schema-only","--no-password","--dbname",dsn],
             "read-only schema fingerprint",env=env,timeout=35).stdout
    need(len(data)>1000,"missing schema snapshot")
    lines=[ln for ln in data.splitlines() if not ln.startswith((b"\\restrict ",b"\\unrestrict "))]
    return digest(b"\n".join(lines))


def prepare_files(entries):
    folder=TARGET/"supabase"/"migrations"
    folder.mkdir(parents=True,mode=0o700)
    (TARGET/"supabase"/"config.toml").write_text(CONFIG,encoding="ascii")
    (TARGET/"cli-home").mkdir(mode=0o700)
    for spec in entries:
        name=spec["file"]
        (folder/name).write_bytes((REPO/"supabase"/"migrations"/name).read_bytes())
    check_execution_files(entries)


def check_execution_files(entries):
    supabase=TARGET/"supabase"
    need(sorted(p.name for p in supabase.iterdir())==["config.toml","migrations"],
         "unexpected config, seed, linked metadata, or role file in execution directory")
    need((supabase/"config.toml").read_bytes()==CONFIG.encode(),"migration execution config differs")
    need(not any(TARGET.glob(".env*")),"unexpected execution environment file")
    verify_files(supabase/"migrations",entries)


def cli_run(password, dry):
    opts={"sslmode":"verify-full","sslrootcert":str(PRIVATE/"ca.crt"),"connect_timeout":"5"}
    if dry:
        opts["options"]="-c default_transaction_read_only=on"
    url=f"postgresql://postgres@127.0.0.1:{PORT}/postgres?"+urlencode(opts)
    env={**b["ENV"],"PGPASSWORD":password,"PGPASSFILE":"/dev/null","SUPABASE_HOME":str(TARGET/"cli-home"),
         "SUPABASE_NO_UPDATE_NOTIFIER":"1","SUPABASE_TELEMETRY_DISABLED":"1","DO_NOT_TRACK":"1","NO_COLOR":"1"}
    return run([str(CLI),"--workdir",str(TARGET),"--output-format","json","db","push","--db-url",url,
                "--skip-vault",("--dry-run" if dry else "--yes")],
              "pinned CLI dry run" if dry else "pinned CLI migration write",
              env=env,check=False,timeout=90 if dry else 300)


def output_details(process, entries, dry):
    names=[e["file"] for e in entries]
    stderr=process.stderr.decode(errors="replace")
    announced=re.findall(r"\bApplying migration (\d{14}_[a-zA-Z0-9_]+\.sql)\.\.\.",stderr)
    categories=[label for label,pattern in {
        "migration_30_session_guard":r"Unexpected migration role/database/version/upstream TLS",
        "migration_30_predecessor_guard":r"Expected exactly the accepted29 predecessor versions",
        "migration_30_acl_guard":r"Targeted grant prerequisites differ|Effective targeted RPC privileges",
        "migration_30_routine_guard":r"Routine contract, ownership or overload differs",
        "postgREST or SQL catalog":r"SQLSTATE",
        "connection or certificate":r"failed to connect|certificate|TLS handshake",
        "invalid invocation":r"unknown flag|invalid option",
    }.items() if re.search(pattern,stderr,re.I)]
    sqlstate=sorted(set(re.findall(r"\bSQLSTATE\s+([0-9A-Z]{5})",stderr)))
    log("cli_result", dry_run=dry, native_exit=process.returncode,
        migrations_announced=announced, error_categories=categories, sqlstates=sqlstate)
    need(process.returncode==0, "pinned CLI returned a nonzero exit; no retry was attempted")
    try:
        parsed=json.loads(process.stdout)
    except (ValueError,UnicodeError):
        raise b["Rejected"]("CLI terminal JSON could not be parsed") from None
    def plans(node):
        if isinstance(node,dict):
            if {"dryRun","migrations","seeds","roles","upToDate"} <= node.keys():
                yield node
            for child in node.values():
                yield from plans(child)
        elif isinstance(node,list):
            for child in node:
                yield from plans(child)
    candidates=list(plans(parsed))
    need(len(candidates)==1, "ambiguous CLI terminal migration result")
    v=candidates[0]
    need(v["dryRun"] is dry and v["upToDate"] is False and v["migrations"]==names
         and v["seeds"]==v["roles"]==[], "CLI migration plan or result differs from required exact order")
    need(announced==([] if dry else names), "CLI execution markers differ from the requested phase")
    if dry:
        need("Would push these migrations:" in stderr and "Would seed these files:" not in stderr
             and "Would create custom roles" not in stderr,"dry-run messages conflict with configured boundary")
    return names


def phase_dry():
    global WRITING, PHASE
    need(not TARGET.exists() and not TARGET.is_symlink(),"step108b path already exists")
    entries=origin()
    success,password=load_target()
    auth=untouched(password)
    probe=tls(password)
    b["connection_query"](PRIVATE,password,"SELECT 1",negative=True)
    schema=schema_hash(password)
    TARGET.mkdir(mode=0o700)
    WRITING=True
    log("preflight_pass", system_identifier=SYSTEM_ID, database="postgres", version=170011,
        tls=probe["protocol"], bits=probe["bits"], port=PORT, auth_versions=len(auth["versions"]),
        manifest_sha256=MANIFEST_HASH, migrations=len(entries), app_ledger_exists=False, source_head=HEAD)
    PHASE="stage migration sources"
    prepare_files(entries)
    PHASE="read-only CLI dry run"
    pending=output_details(cli_run(password,True),entries,True)
    need(untouched(password)==auth and schema_hash(password)==schema,"dry run changed database state")
    target_guard(success)
    origin()
    check_execution_files(entries)
    plan={"pending":pending,"auth_snapshot":auth,"schema_hash":schema,"source_head":HEAD,
          "manifest_sha256":MANIFEST_HASH,"system_identifier":SYSTEM_ID}
    with (TARGET/"dry-run.json").open("x",encoding="utf-8") as f:
        json.dump(plan,f,sort_keys=True,indent=2)
    log("dry_run_pass", pending_count=len(pending), first=pending[0], last=pending[-1],
        seeds=0, roles=0, vault=False, schema_sha256=schema, schema_unchanged=True, app_ledger_exists=False)


def catalog_query(password, sql):
    return query(password,sql)


def validate_reviewed_contracts(password):
    # Frozen read-only predicates extracted from the reviewed stage-30 catalog check.
    checks=(("ledger.sql","27fda1d9c64b3a75d45d3d6440a9e75a13d88eef472ee89580f3250e41aea90d"),
            ("rpc-contract.sql","438424bafe67b98418e80a0f8e6b0be9febaa36cb4461920d50161b71389ba99"))
    sql=[]
    for name,pinned in checks:
        payload=Path(__file__).with_name(name).read_bytes()
        need(digest(payload)==pinned,"reviewed SQL predicate was changed")
        sql.append(payload.decode())
    ledger,functions=sql
    expected_ledger=catalog_query(password,"SET LOCAL search_path = pg_catalog;\n"+ledger)
    need(expected_ledger["expected_exact"] and expected_ledger["version30_record_ok"]
         and expected_ledger["version30_present"] and expected_ledger["row_count"]==expected_ledger["distinct_count"]==30,
         "exact stage-30 history check failed")
    endpoints=catalog_query(password,"SET LOCAL search_path = pg_catalog;\n"+functions)["items"]
    need(len(endpoints)==2 and all(v["anon_execute"] is False and all(v[k] is True for k in (
         "present","contract_ok","authenticated_execute","service_role_execute","intended_schema_usage",
         "exact_direct_acl","ordinary_role_routes_ok")) for v in endpoints),"stage-30 RPC authorization differs")
    # Supersede the old ledger guard. Keep the historical SQL file itself intact.
    guard=(REPO/"tests/sql/ros03c-stage29-preflight.sql").read_text()
    core=re.search(r"DO \$candidate_metadata\$\nDECLARE.*?\$candidate_metadata\$;",guard,re.S)[0]
    core,n=re.subn(r"    IF current_user<>'postgres'.*?END IF;\n","",core,count=1,flags=re.S)
    need(n==1,"historical catalog contract shape changed")
    checked=query(password,core+"\nSELECT to_json(true);")
    need(checked is True,"adapted metadata checks did not complete")
    return expected_ledger,endpoints


def check_schema(password):
    names=",".join("'"+x+"'" for x in TABLES)
    tables=query(password,"""SELECT json_agg(json_build_object(
    'table',c.relname,'owner',pg_get_userbyid(c.relowner),'rls',c.relrowsecurity,
    'policies',(SELECT json_agg(polname ORDER BY polname) FROM pg_policy WHERE polrelid=c.oid),
    'anon_access', has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
                   OR has_any_column_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,REFERENCES'),
    'authenticated_admin',has_table_privilege('authenticated',c.oid,'TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
                   OR has_any_column_privilege('authenticated',c.oid,'REFERENCES'))
    ORDER BY c.relname) FROM pg_class c WHERE c.relnamespace='public'::regnamespace
    AND c.relkind='r' AND c.relname IN ("""+names+");")
    need(tuple(v["table"] for v in tables)==TABLES and all(v["owner"]=="postgres" and v["rls"]
         and v["policies"] and not v["anon_access"] and not v["authenticated_admin"] for v in tables),
         "application RLS or grant contract differs")
    fixtures=[f"public.{t}" for t in TABLES]+["public.health_check","private.ros03c_legacy_repair_snapshot"]
    pairs=",".join("'"+t+"',(SELECT count(*) FROM "+t+")" for t in fixtures)
    counts=query(password,"SELECT json_build_object("+pairs+");")
    need(all(v==0 for v in counts.values()),"unexpected application rows or fixtures")
    trigger=query(password,"""SELECT to_json(EXISTS (SELECT 1 FROM pg_trigger
      WHERE tgrelid='auth.users'::regclass AND tgname='on_auth_user_created'
      AND NOT tgisinternal AND tgenabled='O' AND tgfoid='public.handle_new_user()'::regprocedure
      AND tgtype=5));""")
    need(trigger is True,"expected Auth profile trigger missing")
    unrelated=(
        ("public.delete_relationship_event(uuid)",True),
        ("public.set_moment_visibility(uuid,text,text)",True),
        ("public.submit_event_perspective(uuid,text)",True),
        ("public.withdraw_event_perspective(uuid)",True),
        ("public.share_my_repair_state(uuid,bigint)",True),
        ("public.withdraw_my_repair_state_checked(uuid,bigint)",True),
        ("public.withdraw_my_repair_state(uuid)",False),
    )
    vls=",".join("('"+rpc+"',"+str(allowed).lower()+")" for rpc,allowed in unrelated)
    acl=query(password,"""WITH wanted(sig,auth) AS (VALUES """+vls+""")
    SELECT json_agg(json_build_object('routine',sig,'intended',auth,
      'anon',has_function_privilege('anon',to_regprocedure(sig),'EXECUTE'),
      'authenticated',has_function_privilege('authenticated',to_regprocedure(sig),'EXECUTE'))
      ORDER BY sig) FROM wanted;""")
    need(all(x["anon"] is False and x["authenticated"] is x["intended"] for x in acl),
         "unrelated critical RPC grants differ from source contract")
    return tables,counts,acl


def apply():
    global WRITING,PHASE
    owned(TARGET,0o700,True)
    plan=json.loads((TARGET/"dry-run.json").read_text())
    entries=origin()
    names=[e["file"] for e in entries]
    need(plan["pending"]==names and plan["source_head"]==HEAD and plan["manifest_sha256"]==MANIFEST_HASH
         and plan["system_identifier"]==SYSTEM_ID,"dry-run proof no longer matches source and target")
    check_execution_files(entries)
    success,password=load_target()
    need(untouched(password)==plan["auth_snapshot"] and schema_hash(password)==plan["schema_hash"],
         "target changed after the dry run")
    pre=tls(password)
    WRITING=True
    PHASE="one authorized migration apply"
    with (TARGET/"single-attempt.json").open("x",encoding="utf-8") as f:
        json.dump({"target":SYSTEM_ID,"head":HEAD,"dry_run_sha256":digest((TARGET/"dry-run.json").read_bytes())},f)
    log("apply_started", version=pre["version_num"], tls=pre["protocol"], security_bits=pre["bits"], system_identifier=SYSTEM_ID)
    done=output_details(cli_run(password,False),entries,False)
    log("apply_cli_success", count=len(done), last=done[-1], native_exit=0)
    PHASE="stage-30 post-installation checks"
    final=tls(password)
    ledger,endpoints=validate_reviewed_contracts(password)
    need(ledger["versions"]==[e["version"] for e in entries],"final ledger order differs from source")
    tables,counts,unrelated=check_schema(password)
    auth=query(password,AUTH_SQL)
    need(auth==plan["auth_snapshot"],"vendor Auth catalog or ledger changed unexpectedly")
    target_guard(success)
    origin()
    log("step108b_pass", system_identifier=SYSTEM_ID, tls=final["protocol"], ssl=final["ssl"], security_bits=final["bits"],
        version=final["version_num"], ledger=ledger, targeted_rpc_acl=endpoints, unaffected_rpc_acl=unrelated,
        rls_tables=tables, fixture_counts=counts, auth_versions=len(auth["versions"]), auth_catalog_unchanged=True,
        auth_profile_trigger=True)
