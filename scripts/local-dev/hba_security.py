"""Install and attest a standalone TLS/SCRAM HBA after vendor initialization."""
from difflib import unified_diff
from hashlib import sha256
import ipaddress
import json
from pathlib import Path
import re
import time

import bootstrap as b
import migrations as m
import service_checks as p

ROOT = b.ROOT / "hba-hardening"
VENDOR = "/etc/postgresql/pg_hba.conf"
ROLES = ("supabase_admin", "supabase_auth_admin", "authenticator")
RULE_SQL = """SELECT json_build_object(
 'system_id',(SELECT system_identifier::text FROM pg_control_system()),
 'role',current_user,'read_only',current_setting('transaction_read_only'),
 'client',host(inet_client_addr()),
 'rules',(SELECT json_agg(json_build_object('type',type,'method',auth_method,
          'file',file_name,'line',line_number,'error',error IS NOT NULL) ORDER BY rule_number)
            FROM pg_catalog.pg_hba_file_rules));"""
ROLE_SQL = """SELECT json_build_object('role',current_user,'database',current_database(),
 'client',host(inet_client_addr()),'read_only',current_setting('transaction_read_only'),
 'ssl',ssl,'protocol',version,'bits',bits) FROM pg_stat_ssl WHERE pid=pg_backend_pid();"""
SCRIPT = r"""
set -eu
umask 077
ca=$(mktemp /tmp/ros03c-hba-ca.XXXXXXXX)
trap 'rm -f -- "$ca"' EXIT
cat > "$ca"
if [ "$2" = correct ]; then
  PGPASSWORD=$(cat /etc/postgresql-custom/ros03c-tls/bootstrap-password)
else
  PGPASSWORD=ros03c-intentionally-wrong-password
fi
export PGPASSWORD
psql -XqAtw -v ON_ERROR_STOP=1 -d "$1 sslrootcert=$ca" -c 'BEGIN READ ONLY' -c "$3" -c 'ROLLBACK'
"""

def save(name, value):
    with (ROOT / name).open("xb") as f:
        f.write(value if isinstance(value, bytes) else (json.dumps(value, indent=2, sort_keys=True) + "\n").encode())

def query_role(role, address, sql, *, wrong=False):
    b.need(role in ROLES, "unsupported verification role")
    parsed = ipaddress.IPv4Address(address)
    alias = "127.0.0.1" if parsed.is_loopback else b.ALIAS
    dsn = (f"host={alias} hostaddr={parsed} port=5432 dbname=postgres user={role} "
           "sslmode=verify-full channel_binding=require connect_timeout=4")
    proc = b.docker("container", "exec", "-i", "--user", "0", m.PG, "/usr/bin/env", "-i",
                    "PATH=/usr/bin:/bin:/usr/local/bin", "LC_ALL=C", "PGPASSFILE=/dev/null",
                    "/bin/sh", "-c", SCRIPT, "verify", dsn, "wrong" if wrong else "correct", sql,
                    data=(m.PRIVATE / "ca.crt").read_bytes(), check=False)
    if wrong:
        b.need(proc.returncode != 0 and b"password authentication failed" in proc.stderr,
               f"wrong password was not explicitly rejected for {role}")
        return
    b.need(proc.returncode == 0, f"certificate-verified local TCP authentication failed for {role}")
    return json.loads(b.out(proc))

def existing_rules():
    """Inspect an initialized database before reload, while its inherited HBA is active."""
    proc = b.docker("container", "exec", "--user", "postgres", "--env", "PGOPTIONS=-c default_transaction_read_only=on",
                    m.PG, "psql", "-XqAtw", "-v", "ON_ERROR_STOP=1", "-h", "/var/run/postgresql",
                    "-U", "supabase_admin", "-d", "postgres", "-c", RULE_SQL)
    data = json.loads(b.out(proc))
    b.need(data["system_id"] == m.SYSTEM_ID and data["role"] == "supabase_admin"
           and data["read_only"] == "on" and data["client"] is None, "initial HBA parser targeted another database")
    return data["rules"]

def expected():
    p.pg = m.PG
    link = p.network_meta()
    network = ipaddress.IPv4Network(link["cidr"])
    gateway = ipaddress.IPv4Address(link["gateway"])
    b.need(network.is_private and gateway in network and ipaddress.IPv4Address(link["db_ipv4"]) in network,
           "database bridge identity is unsuitable for HBA")
    rules = [
        ("local", "reject", "local all all reject"),
        ("local", "reject", "local replication all reject"),
        ("hostssl", "scram-sha-256", "hostssl postgres supabase_admin 127.0.0.1/32 scram-sha-256"),
        ("hostssl", "scram-sha-256", f"hostssl postgres postgres {gateway}/32 scram-sha-256"),
        ("hostssl", "reject", f"hostssl postgres supabase_auth_admin,authenticator {gateway}/32 reject"),
        ("hostssl", "scram-sha-256", f"hostssl postgres supabase_auth_admin,authenticator {network} scram-sha-256"),
        ("host", "reject", "host replication all all reject"),
        ("host", "reject", "host all all all reject"),
    ]
    text = ("\n".join(line for _, _, line in rules) + "\n").encode()
    return link, text, [(typ, method) for typ, method, _ in rules]

def check_rules(parsed, methods):
    b.need([(row["type"], row["method"]) for row in parsed] == methods and
           all(row["file"] == p.hba_path and not row["error"] for row in parsed),
           "PostgreSQL parsed unexpected, included, or invalid HBA rules")

def current():
    link, text, methods = expected()
    b.need(p.file_bytes(p.hba_path) == text, "standalone TLS/SCRAM HBA does not match the reviewed bridge")
    parsed = query_role("supabase_admin", "127.0.0.1", RULE_SQL)
    b.need(parsed["system_id"] == m.SYSTEM_ID and parsed["role"] == "supabase_admin" and
           parsed["client"] == "127.0.0.1" and parsed["read_only"] == "on",
           "authenticated HBA parser targeted another database")
    check_rules(parsed["rules"], methods)
    return link

def deny_probe(user, host, port, sslmode, expected_marker):
    certificate = m.PRIVATE / "ca.crt"
    dsn = f"host={host} port={port} dbname=postgres user={user} sslmode={sslmode} sslrootcert={certificate} connect_timeout=4"
    completed = b.run([b.PSQL, "-XqAtw", "-v", "ON_ERROR_STOP=1", "-d", dsn, "-c", "SELECT 1;"],
         "negative local authentication probe", env={**b.ENV, "PGPASSFILE":"/dev/null",
         "PGPASSWORD":"ros03c-intentionally-wrong-password"}, check=False, timeout=8)
    b.need(completed.returncode != 0 and expected_marker in completed.stderr,
           f"target did not explicitly reject negative TCP probe for {user} with {sslmode}")

def check_auth(password):
    m.tls(password)
    bridge = current()
    checks = {}
    for role, address in (("supabase_admin", "127.0.0.1"), ("supabase_auth_admin",bridge["db_ipv4"]),
                          ("authenticator",bridge["db_ipv4"])):
        proof = query_role(role, address, ROLE_SQL)
        b.need(proof["role"] == role and proof["database"] == "postgres" and proof["client"] == address and
               proof["read_only"] == "on" and proof["ssl"] is True and proof["protocol"] in ("TLSv1.2","TLSv1.3")
               and proof["bits"] >= 128, f"unexpected TLS session or network for {role}")
        query_role(role, address, ROLE_SQL, wrong=True)
        checks[role] = {"protocol":proof["protocol"],"bits":proof["bits"],"wrong_password_rejected":True}
    deny_probe("postgres","127.0.0.1",b.PORT,"verify-full",b"password authentication failed")
    for role in (*ROLES, "anon"):
        deny_probe(role,"127.0.0.1",b.PORT,"verify-full",b"pg_hba.conf rejects connection")
    deny_probe("postgres","127.0.0.1",b.PORT,"disable",b"pg_hba.conf rejects connection")
    for role in ("supabase_admin","postgres"):
        process = b.docker("container", "exec", "--user", "postgres", m.PG, "/usr/bin/env", "-i",
                       "PATH=/usr/bin:/bin:/usr/local/bin", "LC_ALL=C", "PGPASSFILE=/dev/null",
                       "psql", "-XqAtw", "-h", "/var/run/postgresql", "-U", role, "-d", "postgres", "-c", "SELECT 1;",
                       check=False)
        b.need(process.returncode != 0 and b"pg_hba.conf rejects connection" in process.stderr,
               "unauthenticated Unix-socket probe was not explicitly denied")
    return {"tls_and_scram":checks,"admin_tls":True,"admin_wrong_password_rejected":True,
            "unauthenticated_socket_denied":True,"unauthorized_tcp_denied":True,"plaintext_tcp_denied":True}

def replace_hba(data, suffix):
    dest = str(Path(p.hba_path).parent)
    staging = f"pg_hba.ros03c-{suffix}.new"
    path = dest + "/" + staging
    b.need(b.docker("container","exec",m.PG,"test","!","-e",path,check=False).returncode == 0,
           "HBA staging filename is occupied")
    b.docker("container","cp","-",
             m.PG+":"+dest+"/",data=b.tar_bytes([(staging,data,0o644)]))
    b.need(p.file_bytes(path,m.PG)==data,"reviewed HBA bytes failed staging verification")
    b.docker("container","exec","--user","0",m.PG,"mv","-T",path,p.hba_path)

def reload(password):
    when = m.query(password,"SELECT to_json(pg_conf_load_time()::text);")
    b.need(m.query(password,"SELECT to_json(pg_reload_conf());") is True,"PostgreSQL rejected configuration reload")
    for _ in range(25):
        if m.query(password,"SELECT to_json(pg_conf_load_time()::text);") != when:
            return
        time.sleep(0.2)
    raise b.Rejected("configuration reload was not observed")

def apply(password):
    _, replacement, methods = expected()
    old = p.file_bytes(p.hba_path)
    b.need(old == p.before_hba, "initial HBA overlay differs")
    vendor = p.file_bytes(VENDOR)
    original_rules = existing_rules()
    b.need(all(not row["error"] and row["file"] in (p.hba_path,VENDOR) for row in original_rules)
           and sum(row["method"] == "trust" for row in original_rules)==3,
           "initial HBA rules do not match the reviewed vendor include")
    ROOT.mkdir(mode=0o700)
    save("hba.before",old)
    save("hba.after",replacement)
    save("vendor-hba.before",vendor)
    delta = "".join(unified_diff(old.decode().splitlines(keepends=True),
                replacement.decode().splitlines(keepends=True),"pg_hba.before","pg_hba.after"))
    save("hba.diff",delta.encode())
    save("original-rules.json",original_rules)
    reloaded = False
    try:
        replace_hba(replacement,"tls")
        # Parse the staged on-disk main file while the old rules remain active.
        # This is the last explicit use of the original socket inspection path.
        check_rules(existing_rules(), methods)
        reloaded = True
        reload(password)
        checks = check_auth(password)
        b.need(p.file_bytes(VENDOR)==vendor,"vendor HBA was modified")
        result = {**checks,"system_identifier":m.SYSTEM_ID,"before_sha256":sha256(old).hexdigest(),
                  "after_sha256":sha256(replacement).hexdigest(),"vendor_sha256":sha256(vendor).hexdigest(),
                  "effective_rules":len(methods),"trust_rules":0,"parsed_before_reload":True}
        save("attestation.json",result)
        b.log("hba_hardened",**result)
    except Exception:
        if p.file_bytes(p.hba_path) == replacement:
            replace_hba(old,"restore")
            if reloaded:
                b.docker("container","exec","--user","postgres",m.PG,"pg_ctl","reload","-D","/var/lib/postgresql/data")
            m.tls(password)
            b.need(p.file_bytes(p.hba_path)==old and p.file_bytes(VENDOR)==vendor,"HBA restoration could not be verified")
            save("restore.json",{"restored":True,"system_identifier":m.SYSTEM_ID,"original_sha256":sha256(old).hexdigest()})
        raise
