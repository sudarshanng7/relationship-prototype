#!/usr/bin/env python3
"""One ROS-03C disposable PostgreSQL/Auth TLS trial. No application migration path."""
from pathlib import Path
from hashlib import sha256
from datetime import datetime, timezone
import io
import base64
import http.client
import socket
from urllib.parse import urlencode
import json
import os
import re
import secrets
import shutil
import subprocess
import tarfile
import time

from localdev import SETTINGS

ROOT_PARENT = SETTINGS.work_parent
PROJECT = SETTINGS.project
ROOT = ROOT_PARENT / PROJECT
REPO = SETTINGS.repo
HEAD = "c1a0334fa87b1072a0ad5aa90f8caf4ced8446b3"
DATABASE = "supabase_db_" + PROJECT
NETWORK = "supabase_network_" + PROJECT
AUTH = "supabase_auth_bootstrap_" + PROJECT
ALIAS = PROJECT + "-db"
PORT = SETTINGS.db_port
API_PORT = SETTINGS.api_port
DAEMON = SETTINGS.daemon_id
CLI = SETTINGS.cli
CLI_HASH = "e4e5d910546d7eda3bc3c63affce09a12b9954a00685dce5236080cd45f43eda"
PG_IMAGE = (
    "public.ecr.aws/supabase/postgres:17.11.0.004",
    "sha256:c4be96218454e68421a29c712e1a83c7a9fe186208c725d8bb2ebb474e2042f2",
    "sha256:b15d862126dd2dac02da524696ccfde2dcce2ceaee0a58973b2727befe492706",
)
AUTH_IMAGE = (
    "public.ecr.aws/supabase/gotrue:v2.197.0",
    "sha256:1181bff5ba4ce440013a63cef9f4cf13024c432d705c9b1fbc9e5b949e852f48",
    "sha256:1736a63078f5922b198c4cbe50f80ab9a2d3b54fe8b7b6cfb2e9dc5dbbc12c6b",
)
DOCKER = ("/usr/bin/docker", "--host", "unix:///var/run/docker.sock")
PSQL = "/usr/lib/postgresql/17/bin/psql"
OPENSSL = "/usr/bin/openssl"
IDENTITY_FILE = ROOT / "evidence.jsonl"
BIND = {"5432/tcp": [{"HostIp": "127.0.0.1", "HostPort": str(PORT)}]}
SERVICE_PATH = "/etc/postgresql-custom/ros03c-tls"
AUTH_PATH = "/tmp/ros03c-tls"
LABELS = {"com.supabase.cli.project": PROJECT, "com.docker.compose.project": PROJECT}
ENV = {"PATH": "/usr/bin:/bin", "LC_ALL": "C", "GIT_OPTIONAL_LOCKS": "0"}
STEP = "offline preflight"
CREATED_DIRECTORY = False
TRIAL_CONTAINERS = {}
DIAGNOSTIC_PATH = "/tmp/ros03c-bootstrap.log"
VENDOR_HBA = "/etc/postgresql/pg_hba.conf"
VENDOR_HBA_SIZE = 4558
HBA = (b"hostssl postgres postgres,supabase_auth_admin all scram-sha-256\n"
       b"host all all all reject\ninclude /etc/postgresql/pg_hba.conf\n")
CONTAINER_ID = re.compile(r"[0-9a-f]{64}\Z")


class Rejected(Exception):
    pass


def need(ok, message):
    if not ok:
        raise Rejected(message)


def run(argv, label, *, data=None, env=ENV, timeout=30, check=True):
    try:
        result = subprocess.run(argv, input=data if data is not None else b"", stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, env=env, cwd=REPO, timeout=timeout)
    except (OSError, subprocess.TimeoutExpired):
        raise Rejected(label + " failed or timed out") from None
    if check:
        need(result.returncode == 0, label + " returned exit " + str(result.returncode))
    return result


def docker(*args, data=None, timeout=30, check=True):
    return run((*DOCKER, *args), "Docker " + args[0] + " " + args[1],
               data=data, timeout=timeout, check=check)


def out(result):
    return result.stdout.decode("utf-8").strip()


def object_id(result, label):
    identifier = out(result)
    need(CONTAINER_ID.fullmatch(identifier) is not None, "invalid " + label + " ID")
    return identifier


def log(event, **fields):
    record = {"time_utc": datetime.now(timezone.utc).isoformat(), "event": event, **fields}
    line = json.dumps(record, sort_keys=True)
    if CREATED_DIRECTORY:
        with IDENTITY_FILE.open("a", encoding="utf-8") as f:
            f.write(line + "\n")
    print(line, flush=True)


def compile_vendor_inputs():
    binary = CLI.read_bytes()
    need(sha256(binary).hexdigest() == CLI_HASH, "CLI binary hash differs")
    templates = []
    for name in (b"YW", b"zue", b"e8"):
        literal = rb"var " + name + rb"=\x60((?:[^\x60\\]|\\.)*)\x60;"
        matches = re.findall(literal, binary, re.S)
        need(len(matches) == 1, "vendor SQL template missing or ambiguous")
        raw = matches[0]
        need(set(re.findall(rb"\\(.)", raw)) <= {bytes([96]), bytes([92])} and bytes([36, 123]) not in raw,
             "unexpected vendor SQL template encoding")
        templates.append(re.sub(rb"\\([\x60\\])", lambda m: m[1], raw))
    combined = b"\n".join(templates) + b"\n"
    need(sha256(combined).hexdigest() == "3818add7d3e77c03b3aaa7d63f9c6ce169c3a2eed349d13628a7a3f53e99d5b1",
         "vendor SQL differs from independently compared tagged source")
    return combined


def check_repo():
    head = out(run(["git", "rev-parse", "HEAD"], "Git HEAD"))
    status = out(run(["git", "status", "--porcelain=v1"], "Git status"))
    need(not status, "checkout is not clean")
    need(run(["git","merge-base","--is-ancestor",HEAD,head],"reviewed source ancestry",check=False).returncode==0,
         "checkout does not descend from the reviewed integration baseline")


def docker_lines(*args):
    return sorted(out(docker(*args)).splitlines())


def check_image(image, database):
    tag, image_id, digest = image
    # No image environment or other secret-bearing payload is captured.
    fmt = ('{"id":{{json .Id}},"os":{{json .Os}},"arch":{{json .Architecture}},'
           '"digest":{{json .RepoDigests}},"entrypoint":{{json (index .Config "Entrypoint")}},'
           '"cmd":{{json (index .Config "Cmd")}},"user":{{json (index .Config "User")}},'
           '"volumes":{{json (index .Config "Volumes")}}}')
    item = json.loads(out(docker("image", "inspect", "--format", fmt, tag)))
    need(item["id"] == image_id and item["os"] == "linux" and item["arch"] == "amd64"
         and tag.rsplit(":", 1)[0] + "@" + digest in item["digest"] and not item["volumes"],
         "cached image identity or implicit storage differs")
    if database:
        need(item["entrypoint"] == ["docker-entrypoint.sh"]
             and item["cmd"] == ["postgres", "-D", "/etc/postgresql"] and not item["user"],
             "cached PostgreSQL startup contract differs")
    else:
        need(not item["entrypoint"] and item["cmd"] == ["auth"] and item["user"] == "supabase",
             "cached Auth startup contract differs")


def windows_preflight():
    powershell = "/mnt/c/WINDOWS/System32/WindowsPowerShell/v1.0/powershell.exe"
    command = r"""
$ErrorActionPreference = 'Stop'
$t = @(Get-NetTCPConnection -LocalPort __DB_PORT__,__API_PORT__ -ErrorAction SilentlyContinue)
$ipv4 = @(netsh interface ipv4 show excludedportrange protocol=tcp)
if ($LASTEXITCODE -ne 0) { exit 6 }
$ipv6 = @(netsh interface ipv6 show excludedportrange protocol=tcp)
if ($LASTEXITCODE -ne 0) { exit 7 }
$proxy = @(netsh interface portproxy show all)
if ($LASTEXITCODE -ne 0) { exit 8 }
$settings = Join-Path $env:APPDATA 'Docker/settings-store.json'
$disk = Join-Path $env:LOCALAPPDATA 'Docker/wsl/disk/docker_data.vhdx'
$max = (Get-Content -Raw -LiteralPath $settings | ConvertFrom-Json).diskSizeMiB
[pscustomobject]@{endpoints=$t.Count; ipv4=$ipv4; ipv6=$ipv6; proxy=$proxy; free=(Get-PSDrive C).Free; disk=(Get-Item -LiteralPath $disk).Length; disk_limit_mib=$max} | ConvertTo-Json -Depth 4 -Compress
"""
    v = json.loads(out(run([powershell, "-NoProfile", "-NonInteractive", "-Command", command.replace("__DB_PORT__",str(PORT)).replace("__API_PORT__",str(API_PORT))],
                           "Windows port and storage preflight", timeout=30)))
    need(v["endpoints"] == 0, "Windows already has TCP endpoints on the proposed port")
    for family in ("ipv4", "ipv6"):
        ranges = [tuple(map(int, m)) for line in v[family]
                  for m in re.findall(r"^\s*(\d+)\s+(\d+)\s*\*?\s*$", line)]
        need(bool(ranges) and not any(a <= port <= b for a, b in ranges for port in (PORT, API_PORT)),
             "Windows excluded ranges missing or reserve the proposed port")
    need(all(not re.search(rf"(?<!\d){port}(?!\d)", l) for l in v["proxy"] for port in (PORT,API_PORT)),
         "Windows port proxy references the proposed port")
    need(v["free"] > 2**31 and v["disk_limit_mib"] * (2**20) - v["disk"] > 2**31,
         "insufficient Docker host storage")
    return {k: v[k] for k in ("free", "disk", "disk_limit_mib")}


class DockerMetadata(http.client.HTTPConnection):
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX)
        self.sock.settimeout(10)
        self.sock.connect("/var/run/docker.sock")


def head_archive(identifier, path):
    need(CONTAINER_ID.fullmatch(identifier) is not None and path.startswith("/"),
         "invalid archive metadata target")
    client = DockerMetadata("localhost")
    try:
        client.request("HEAD", "/v1.56/containers/" + identifier + "/archive?" + urlencode({"path":path}))
        response = client.getresponse()
        value = response.getheader("X-Docker-Container-Path-Stat")
        need(response.status == 200 and value, "missing staged file metadata for " + path)
        return json.loads(base64.b64decode(value))
    finally:
        client.close()


def validate_hba(contents):
    need(contents.splitlines() == [
         b"hostssl postgres postgres,supabase_auth_admin all scram-sha-256",
         b"host all all all reject",
         b"include /etc/postgresql/pg_hba.conf"], "HBA did not match the corrected TLS/SCRAM contract")


def verify_vendor_hba_metadata(identifier):
    hba = head_archive(identifier, VENDOR_HBA)
    need(not hba["linkTarget"] and hba["size"] == VENDOR_HBA_SIZE
         and hba["mode"] & 0o004, "vendor HBA identity or readability differs")


def validate_staged_files(identifier, vendor_size, cert_size):
    verify_vendor_hba_metadata(identifier)
    expected = {
        "/etc/postgresql.schema.sql": (0o644, vendor_size),
        "/etc/postgresql-custom/pgsodium_root.key": (0o600, 64),
        SERVICE_PATH + "/bootstrap-password": (0o600, 64),
        SERVICE_PATH + "/jwt-secret": (0o600, 64),
        SERVICE_PATH + "/pg_hba.conf": (0o644, len(HBA)),
        SERVICE_PATH + "/server.crt": (0o644, cert_size),
        SERVICE_PATH + "/server.key": (0o600, None),
    }
    for filename, (mode, size) in expected.items():
        v = head_archive(identifier, filename)
        need(not v["linkTarget"] and v["mode"] & 0o777 == mode and v["size"] > 0
             and (size is None or v["size"] == size), "unexpected staged file mode or size for " + filename)
    log("postgresql_staged_file_metadata_verified", hba_sha256=sha256(HBA).hexdigest(), tls_and_scram=True)


def diagnostic_markers(identifier):
    # The raw file stays in the container. Capture in memory and emit only fixed categories.
    record = docker("container", "cp", identifier + ":" + DIAGNOSTIC_PATH, "-", timeout=8, check=False)
    if record.returncode != 0 or len(record.stdout) > 2 * 1024**2:
        return ["protected startup diagnostic unavailable or over size limit"]
    with tarfile.open(fileobj=io.BytesIO(record.stdout)) as archive:
        entries = archive.getmembers()
        if len(entries) != 1 or not entries[0].isfile() or entries[0].mode & 0o777 != 0o600:
            return ["protected startup diagnostic metadata differed"]
        payload = archive.extractfile(entries[0]).read()
    patterns = {
        "PostgreSQL ownership/mode checks passed": rb"ROS03C_DB_INPUTS_OK",
        "vendor initialized PostgreSQL": rb"PostgreSQL init process complete",
        "ready-for-connections message": rb"database system is ready to accept connections",
        "Auth ownership/mode checks passed": rb"ROS03C_AUTH_INPUTS_OK",
        "HBA load failure": rb"could not load .*pg_hba|invalid authentication method|invalid connection type",
        "certificate or key failure": rb"could not load (?:server certificate|private key)|private key file .*permission|certificate verify|x509:",
        "database authentication failure": rb"password authentication failed|no pg_hba.conf entry",
        "filesystem access failure": rb"permission denied|operation not permitted",
        "configuration failure": rb"unrecognized configuration parameter|syntax error|configuration file .* contains errors",
        "vendor SQL error": rb"psql:.*ERROR:|ERROR:.*(relation|role|schema|extension)",
        "database process fatal": rb"FATAL:",
        "Auth migration failure": rb"failed to migrate|running migrations:|error applying migration",
        "network or address failure": rb"connection refused|address already in use|could not bind|no such host",
    }
    markers = [label for label, pattern in patterns.items() if re.search(pattern, payload, re.I)]
    return markers or ["startup diagnostic captured with no recognized markers"]


def failed_diagnostics():
    for service, identifier in TRIAL_CONTAINERS.items():
        try:
            status = out(docker("container", "inspect", "--format", "{{.State.Status}} {{.State.ExitCode}} {{.State.OOMKilled}}", identifier))
            log("startup_diagnostics", service=service, status=status, markers=diagnostic_markers(identifier))
        except Exception:
            log("startup_diagnostics_unavailable", service=service)


def verify_pinned_cli(secret_dir, password):
    # No repository config is used. The client is read-only and targets only this endpoint.
    config_folder = ROOT / "supabase"
    (config_folder / "migrations").mkdir(parents=True, mode=0o700)
    (config_folder / "config.toml").write_text('project_id = "' + PROJECT + '"\n', encoding="ascii")
    cli_home = ROOT / "cli-home"
    cli_home.mkdir(mode=0o700)
    query = urlencode({"sslmode":"verify-full", "sslrootcert":str(secret_dir / "ca.crt"),
                       "connect_timeout":"5", "options":"-c default_transaction_read_only=on"})
    locator = f"postgresql://postgres@127.0.0.1:{PORT}/postgres?" + query
    env = {**ENV, "PGPASSWORD":password, "PGPASSFILE":"/dev/null", "SUPABASE_HOME":str(cli_home),
           "SUPABASE_NO_UPDATE_NOTIFIER":"1", "SUPABASE_TELEMETRY_DISABLED":"1", "DO_NOT_TRACK":"1"}
    run([str(CLI), "--workdir", str(ROOT), "migration", "list", "--db-url", locator],
        "pinned CLI certificate-verified read-only migration inventory", env=env, timeout=20)
    log("pinned_cli_verified", command="migration list", tls="verify-full", read_only=True)


def preflight():
    check_repo()
    stat = ROOT_PARENT.stat()
    need(ROOT_PARENT.resolve() == ROOT_PARENT and stat.st_uid == os.getuid() and stat.st_mode & 0o777 == 0o700,
         "disposable parent directory ownership or mode differs")
    need(not ROOT.exists() and not ROOT.is_symlink(), "proposed work directory already exists")
    parent = ROOT.parent.stat()
    need(ROOT.parent.resolve() == ROOT.parent and parent.st_uid == os.getuid() and parent.st_mode & 0o077 == 0,
         "existing disposable parent ownership or mode differs")
    validate_hba(HBA)
    need(shutil.disk_usage(ROOT_PARENT).free > 2**31, "insufficient WSL storage")
    need(out(run([PSQL, "--version"], "psql version")).startswith("psql (PostgreSQL) 17.11"),
         "psql version differs")
    info = out(docker("info", "--format", "{{.ID}} {{.OperatingSystem}} {{.DockerRootDir}} {{.Driver}}"))
    need(info == DAEMON + " Docker Desktop /var/lib/docker overlay2", "Docker Engine identity differs")
    version = out(docker("version", "--format", "{{.Server.Version}} {{.Server.APIVersion}} {{.Server.Os}}"))
    need(version == "29.8.2 1.56 linux", "Docker Engine version differs from preflight")
    for command in (("container", "ls", "-a"), ("network", "ls"), ("volume", "ls")):
        need(not docker_lines(*command, "--filter", "name=" + PROJECT, "--format", "{{.Name}}"
                              if command[0] != "container" else "{{.Names}}"),
             "named disposable resource already exists")
        for label in LABELS:
            need(not docker_lines(*command, "--filter", "label=" + label + "=" + PROJECT,
                                  "--format", "{{.Name}}" if command[0] != "container" else "{{.Names}}"),
                 "disposable project label already exists")
    for port in (PORT,API_PORT):
        need(not out(run(["/usr/bin/ss","-H","-tan",f"( sport = :{port} )"],"WSL port preflight")),
             f"WSL port {port} is already occupied")
        need(not out(docker("container","ls","-aq","--filter",f"publish={port}")),
             f"Docker already publishes {port}")
        bindings=out(docker("container","ls","-aq", "--no-trunc")).splitlines()
        for identifier in bindings:
            ports=json.loads(out(docker("container","inspect","--format","{{json .HostConfig.PortBindings}}",identifier))) or {}
            need(not any(binding.get("HostPort")==str(port) for values in ports.values() for binding in values or []),
                 f"reserved Docker publication conflicts with {port}")
    windows=windows_preflight()
    check_image(PG_IMAGE, True)
    check_image(AUTH_IMAGE, False)
    return windows


def file_signals(directory, password):
    directory.mkdir(mode=0o700)
    (directory / "database-password").write_text(password, encoding="ascii")
    for arguments in (
        ["req", "-x509", "-newkey", "rsa:3072", "-nodes", "-sha256", "-days", "7",
         "-subj", "/CN=" + PROJECT + " CA", "-addext", "basicConstraints=critical,CA:TRUE",
         "-addext", "keyUsage=critical,keyCertSign,cRLSign", "-keyout", str(directory / "ca.key"),
         "-out", str(directory / "ca.crt")],
        ["req", "-newkey", "rsa:3072", "-nodes", "-sha256", "-subj", "/CN=" + ALIAS,
         "-keyout", str(directory / "server.key"), "-out", str(directory / "server.csr")],
    ):
        run([OPENSSL, *arguments], "certificate generation")
    ext = directory / "server.ext"
    ext.write_text("basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\n"
                   "extendedKeyUsage=serverAuth\nsubjectAltName=IP:127.0.0.1,DNS:" + ALIAS + "\n",
                   encoding="ascii")
    run([OPENSSL, "x509", "-req", "-in", str(directory / "server.csr"), "-CA", str(directory / "ca.crt"),
         "-CAkey", str(directory / "ca.key"), "-set_serial", "0x" + secrets.token_hex(16),
         "-days", "7", "-sha256", "-extfile", str(ext), "-out", str(directory / "server.crt")],
        "certificate signing")
    for check, name in (("-verify_ip", "127.0.0.1"), ("-verify_hostname", ALIAS)):
        run([OPENSSL, "verify", "-purpose", "sslserver", "-CAfile", str(directory / "ca.crt"),
             check, name, str(directory / "server.crt")], "certificate chain and subject validation")
    return {name: sha256(run([OPENSSL, "x509", "-in", str(directory / name), "-outform", "DER"],
                             "certificate fingerprint").stdout).hexdigest()
            for name in ("ca.crt", "server.crt")}


def tar_bytes(files, *, dirs=(), uid=0, gid=0):
    stream = io.BytesIO()
    with tarfile.open(fileobj=stream, mode="w", format=tarfile.USTAR_FORMAT) as tar:
        for name in dirs:
            item = tarfile.TarInfo(name)
            item.uid, item.gid, item.mode, item.type = uid, gid, 0o755, tarfile.DIRTYPE
            tar.addfile(item)
        for name, contents, filemode in files:
            item = tarfile.TarInfo(name)
            item.uid, item.gid, item.mode, item.size = uid, gid, filemode, len(contents)
            tar.addfile(item, io.BytesIO(contents))
    return stream.getvalue()


def network_check(identifier, members=None):
    fmt = ('{"id":{{json .Id}},"name":{{json .Name}},"labels":{{json .Labels}},'
           '"internal":{{json .Internal}},"driver":{{json .Driver}},"members":{{json .Containers}}}')
    v = json.loads(out(docker("network", "inspect", "--format", fmt, identifier)))
    need(v["id"] == identifier and v["name"] == NETWORK and v["labels"] == LABELS
         and v["internal"] is False and v["driver"] == "bridge", "network identity mismatch")
    if members is not None:
        need(set(v["members"] or {}) == members, "unexpected network membership")


def volume_check():
    fmt = ('{"name":{{json .Name}},"driver":{{json .Driver}},"labels":{{json .Labels}},'
           '"scope":{{json .Scope}},"options":{{json .Options}}}')
    v = json.loads(out(docker("volume", "inspect", "--format", fmt, DATABASE)))
    need(v["name"] == DATABASE and v["driver"] == "local" and v["scope"] == "local"
         and v["labels"] == LABELS and not v["options"], "volume identity mismatch")


def container_check(identifier, name, image, network, *, published=False):
    fmt = ('{"id":{{json .Id}},"name":{{json .Name}},"image":{{json .Image}},'
           '"labels":{{json .Config.Labels}},"network_mode":{{json .HostConfig.NetworkMode}},'
           '"running":{{json .State.Running}},"state":{{json .State.Status}},'
           '"exit":{{json .State.ExitCode}},"oom":{{json .State.OOMKilled}},'
           '"ports":{{json .HostConfig.PortBindings}},"mounts":{{json .Mounts}},'
           '"actual":{{json .NetworkSettings.Ports}},"privileged":{{json .HostConfig.Privileged}},'
           '"auto_remove":{{json .HostConfig.AutoRemove}},"log_driver":{{json .HostConfig.LogConfig.Type}}}')
    v = json.loads(out(docker("container", "inspect", "--format", fmt, identifier)))
    db = name == DATABASE
    need(v["id"] == identifier and v["name"] == "/" + name and v["image"] == image
         and all(v["labels"].get(k) == value for k, value in LABELS.items())
         and v["network_mode"] == network and v["privileged"] is False
         and v["auto_remove"] is False and v["log_driver"] == "none"
         and (v["ports"] or {}) == (BIND if db else {}), "container identity or config mismatch")
    mounts = v["mounts"] or []
    need(len(mounts) == int(db), "unexpected container mounts")
    if db:
        mount = mounts[0]
        need(mount["Type"] == "volume" and mount["Name"] == DATABASE
             and mount["Destination"] == "/var/lib/postgresql/data", "database mount differs")
    if not db:
        need(not v["actual"], "unexpected effective Auth publication")
    if published:
        need(v["actual"] == BIND and v["running"] is True, "effective PostgreSQL publication differs")
    return v


def connection_query(secret_dir, password, sql, *, negative=False):
    host = "wrong-identity.invalid" if negative else "127.0.0.1"
    dsn = (f"host={host} hostaddr=127.0.0.1 port={PORT} user=postgres dbname=postgres "
           f"sslmode=verify-full sslrootcert={secret_dir / 'ca.crt'} connect_timeout=5")
    e = {**ENV, "PGPASSWORD": password, "PGPASSFILE": "/dev/null"}
    result = run([PSQL, "-X", "-qAt", "-w", "-v", "ON_ERROR_STOP=1", "-d", dsn,
                  "-c", "BEGIN READ ONLY", "-c", sql, "-c", "ROLLBACK"],
                 "certificate-verified read-only SQL", env=e, timeout=15, check=not negative)
    if negative:
        need(result.returncode != 0 and re.search(rb"does not match host name|certificate.*verification failed",
                                                  result.stderr, re.I), "wrong server identity was not rejected by TLS")
        return None
    return json.loads(out(result))


CATALOG_SQL = """
SELECT json_build_object(
 'system_id', (SELECT system_identifier::text FROM pg_catalog.pg_control_system()),
 'version_num', current_setting('server_version_num')::int,
 'database', current_database(), 'session_role', session_user, 'current_role', current_user,
 'read_only', current_setting('transaction_read_only')::boolean,
 'ssl', ssl, 'protocol', version, 'bits', bits,
 'auth_schema', to_regnamespace('auth') IS NOT NULL,
 'auth_uid', to_regprocedure('auth.uid()') IS NOT NULL,
 'auth_jwt', to_regprocedure('auth.jwt()') IS NOT NULL,
 'auth_role', to_regprocedure('auth.role()') IS NOT NULL,
 'auth_users', to_regclass('auth.users') IS NOT NULL,
 'auth_identities', to_regclass('auth.identities') IS NOT NULL,
 'auth_sessions', to_regclass('auth.sessions') IS NOT NULL,
 'auth_ledger', to_regclass('auth.schema_migrations') IS NOT NULL,
 'application_ledger', to_regclass('supabase_migrations.schema_migrations') IS NOT NULL,
 'public_tables', (SELECT count(*) FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n
   ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p')),
 'app_private_schema', to_regnamespace('private') IS NOT NULL,
 'profile_trigger', EXISTS (SELECT 1 FROM pg_catalog.pg_trigger WHERE tgname='on_auth_user_created'),
 'roles_ok', (SELECT count(*)=5 FROM pg_catalog.pg_roles
   WHERE rolname IN ('postgres','supabase_admin','supabase_auth_admin','anon','authenticated')),
 'service_role', EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='service_role'))
FROM pg_catalog.pg_stat_ssl WHERE pid=pg_catalog.pg_backend_pid()
"""


def verify_db(secret_dir, password, identity):
    v = connection_query(secret_dir, password, CATALOG_SQL)
    need(v["system_id"] == identity and v["version_num"] == 170011 and v["database"] == "postgres"
         and v["session_role"] == "postgres" and v["current_role"] == "postgres"
         and v["read_only"] is True and v["ssl"] is True and v["protocol"] in {"TLSv1.2", "TLSv1.3"}
         and type(v["bits"]) is int and v["bits"] >= 128, "PostgreSQL TLS identity or strength differed")
    need(v["public_tables"] == 0 and not v["app_private_schema"] and not v["profile_trigger"],
         "unexpected application schema objects")
    if v["application_ledger"]:
        count = connection_query(secret_dir, password, "SELECT count(*) FROM supabase_migrations.schema_migrations")
        need(count == 0, "application migrations are already recorded")
    return v


def main():
    global CREATED_DIRECTORY, STEP
    os.umask(0o077)
    vendor = compile_vendor_inputs()
    disk = preflight()
    STEP = "disposable work directory and credentials"
    ROOT.mkdir(mode=0o700)
    CREATED_DIRECTORY = True
    log("preflight_pass", project=PROJECT, port=PORT, daemon=DAEMON, windows=disk,
        cli_sha256=CLI_HASH,
        vendor_sql_sha256=sha256(vendor).hexdigest(), hba_sha256=sha256(HBA).hexdigest())
    secret_dir = ROOT / "private"
    password = secrets.token_hex(32)
    jwt = secrets.token_hex(32).encode()
    root_key = secrets.token_hex(32).encode()
    cert_digests = file_signals(secret_dir, password)
    log("tls_material_created", **cert_digests)
    labels = tuple(arg for k, v in LABELS.items() for arg in ("--label", k + "=" + v))
    container_labels = labels + ("--label", "com.supabase.cli.workdir=" + str(ROOT))
    STEP = "create isolated bridge and volume"
    network = object_id(docker("network", "create", "--driver", "bridge", *labels, NETWORK), "network")
    log("network_created", name=NETWORK, id=network)
    network_check(network, set())
    need(out(docker("volume", "create", "--driver", "local", *labels, DATABASE)) == DATABASE,
         "unexpected volume creation response")
    log("volume_created", name=DATABASE)
    volume_check()
    STEP = "create and stage PostgreSQL"
    entry = """
set -eu
umask 077
exec >>/tmp/ros03c-bootstrap.log 2>&1
umask 022
dir=/etc/postgresql-custom/ros03c-tls
test -r /etc/postgresql/pg_hba.conf
chown postgres:postgres "$dir/server.key" /etc/postgresql-custom/pgsodium_root.key
chmod 0600 "$dir/server.key" /etc/postgresql-custom/pgsodium_root.key
for file in "$dir/server.key" /etc/postgresql-custom/pgsodium_root.key; do
  test "$(stat -c '%u:%g:%a' "$file")" = "$(id -u postgres):$(id -g postgres):600"
done
printf '%s\n' ROS03C_DB_INPUTS_OK
JWT_SECRET=$(cat "$dir/jwt-secret")
export JWT_SECRET
exec docker-entrypoint.sh postgres -D /etc/postgresql \
  -c ssl=on -c ssl_min_protocol_version=TLSv1.2 \
  -c ssl_cert_file="$dir/server.crt" -c ssl_key_file="$dir/server.key" \
  -c hba_file="$dir/pg_hba.conf"
"""
    pg = object_id(docker("container", "create", "--pull=never", "--name", DATABASE, *container_labels,
                          "--network", network, "--network-alias", ALIAS, "--publish", f"127.0.0.1:{PORT}:5432/tcp",
                          "--mount", "type=volume,src=" + DATABASE + ",dst=/var/lib/postgresql/data",
                          "--restart", "no", "--log-driver", "none", "--entrypoint", "/bin/sh",
                          "--env", "POSTGRES_HOST=/var/run/postgresql",
                          "--env", "POSTGRES_PASSWORD_FILE=" + SERVICE_PATH + "/bootstrap-password",
                          "--env", "JWT_EXP=3600", PG_IMAGE[1], "-c", entry), "PostgreSQL container")
    TRIAL_CONTAINERS["postgres"] = pg
    log("database_container_created", name=DATABASE, id=pg, image=PG_IMAGE[1])
    v = container_check(pg, DATABASE, PG_IMAGE[1], network)
    need(v["state"] == "created", "database not in expected unstarted state")
    pg_archive = tar_bytes([
        ("postgresql.schema.sql", vendor, 0o644),
        ("postgresql-custom/pgsodium_root.key", root_key, 0o600),
        ("postgresql-custom/ros03c-tls/bootstrap-password", password.encode(), 0o600),
        ("postgresql-custom/ros03c-tls/jwt-secret", jwt, 0o600),
        ("postgresql-custom/ros03c-tls/pg_hba.conf", HBA, 0o644),
        ("postgresql-custom/ros03c-tls/server.crt", (secret_dir / "server.crt").read_bytes(), 0o644),
        ("postgresql-custom/ros03c-tls/server.key", (secret_dir / "server.key").read_bytes(), 0o600),
    ], dirs=("postgresql-custom/ros03c-tls",))
    docker("container", "cp", "-", pg + ":/etc/", data=pg_archive)
    validate_staged_files(pg, len(vendor), (secret_dir / "server.crt").stat().st_size)
    volume_check()
    STEP = "start PostgreSQL and verify target identity"
    need(out(docker("container", "start", pg, timeout=45)) == pg, "unexpected PostgreSQL start result")
    log("database_started", id=pg)
    container_check(pg, DATABASE, PG_IMAGE[1], network, published=True)
    network_check(network, {pg})
    deadline = time.monotonic() + 150
    while True:
        v = container_check(pg, DATABASE, PG_IMAGE[1], network, published=True)
        # Final postmaster is the only process listening on TCP inside the DB container.
        result = docker("container", "exec", pg, "pg_isready", "-q", "-h", "127.0.0.1",
                        "-p", "5432", "-t", "2", timeout=6, check=False)
        if result.returncode == 0:
            break
        need(result.returncode in {1, 2} and time.monotonic() < deadline, "PostgreSQL readiness failed")
        time.sleep(2)
    control = out(docker("container", "exec", "--env", "LC_ALL=C", pg, "pg_controldata", "/var/lib/postgresql/data"))
    match = re.search(r"^Database system identifier:\s*([0-9]+)$", control, re.M)
    need(match is not None, "new PostgreSQL system identifier unavailable")
    identity = match[1]
    v = verify_db(secret_dir, password, identity)
    need(v["auth_schema"] and v["roles_ok"] and v["service_role"], "vendor roles or Auth schema missing")
    before_auth_count = 0
    if v["auth_ledger"]:
        before_auth_count = connection_query(secret_dir, password, "SELECT count(*) FROM auth.schema_migrations")
    if v["auth_users"]:
        need(connection_query(secret_dir, password, "SELECT count(*) FROM auth.users") == 0,
             "unexpected Auth users before one-shot initialization")
    connection_query(secret_dir, password, "SELECT 1", negative=True)
    log("postgresql_tls_verified", system_identifier=identity, protocol=v["protocol"], bits=v["bits"],
        version_num=v["version_num"], role=v["current_role"], database=v["database"], wrong_identity_rejected=True)
    STEP = "create and run vendor Auth migration job"
    check_image(AUTH_IMAGE, False)
    network_check(network, {pg})
    auth_entry = """
set -eu
umask 077
exec >>/tmp/ros03c-bootstrap.log 2>&1
dir=/tmp/ros03c-tls
for file in "$dir/bootstrap-password" "$dir/jwt-secret"; do
  test -r "$file"
  test "$(stat -c '%u:%g:%a' "$file")" = "$(id -u):$(id -g):400"
done
test -r "$dir/ca.crt"
printf '%s\n' ROS03C_AUTH_INPUTS_OK
GOTRUE_JWT_SECRET=$(cat "$dir/jwt-secret")
GOTRUE_DB_DATABASE_URL="postgresql://supabase_auth_admin:$(cat "$dir/bootstrap-password")@""" + ALIAS + """:5432/postgres?sslmode=verify-full&sslrootcert=$dir/ca.crt"
export GOTRUE_JWT_SECRET GOTRUE_DB_DATABASE_URL
exec gotrue migrate
"""
    auth = object_id(docker("container", "create", "--pull=never", "--name", AUTH, *container_labels,
                            "--network", network, "--restart", "no", "--log-driver", "none",
                            "--entrypoint", "/bin/sh", "--env", "GOTRUE_DB_DRIVER=postgres",
                            "--env", "GOTRUE_LOG_LEVEL=error", "--env", f"API_EXTERNAL_URL=http://127.0.0.1:{API_PORT}/auth/v1",
                            "--env", "GOTRUE_SITE_URL=http://localhost:8081", AUTH_IMAGE[1],
                            "-c", auth_entry), "Auth container")
    TRIAL_CONTAINERS["auth"] = auth
    log("auth_container_created", name=AUTH, id=auth, image=AUTH_IMAGE[1])
    need(container_check(auth, AUTH, AUTH_IMAGE[1], network)["state"] == "created",
         "Auth job not in expected unstarted state")
    auth_dir = "ros03c-tls"
    auth_archive = tar_bytes([
        (auth_dir + "/bootstrap-password", password.encode(), 0o400),
        (auth_dir + "/jwt-secret", jwt, 0o400),
        (auth_dir + "/ca.crt", (secret_dir / "ca.crt").read_bytes(), 0o444),
    ], dirs=(auth_dir,), uid=1000, gid=1000)
    docker("container", "cp", "-a", "-", auth + ":/tmp/", data=auth_archive)
    need(out(docker("container", "start", auth, timeout=30)) == auth, "unexpected Auth start result")
    auth_exit = out(docker("container", "wait", auth, timeout=120))
    state = container_check(auth, AUTH, AUTH_IMAGE[1], network)
    log("auth_job_exited", id=auth, exit_code=state["exit"], status=state["state"], oom_killed=state["oom"])
    need(auth_exit == "0" and state["exit"] == 0 and state["state"] == "exited" and not state["oom"],
         "vendor Auth migration job did not complete successfully")
    STEP = "verify vendor schema, application migration absence and preservation"
    v = verify_db(secret_dir, password, identity)
    need(all(v[k] is True for k in ("auth_schema", "auth_users", "auth_identities", "auth_sessions",
                                   "auth_ledger", "auth_uid", "auth_jwt", "auth_role", "roles_ok", "service_role")),
         "required vendor Auth objects are incomplete")
    counts = connection_query(secret_dir, password, """SELECT json_build_object(
    'vendor_auth_versions',(SELECT count(*) FROM auth.schema_migrations),
    'auth_users',(SELECT count(*) FROM auth.users))""")
    need(counts["vendor_auth_versions"] > before_auth_count and counts["auth_users"] == 0,
         "unexpected Auth users or vendor Auth ledger did not advance")
    container_check(pg, DATABASE, PG_IMAGE[1], network, published=True)
    network_check(network, {pg})
    volume_check()
    usage = out(docker("container", "exec", pg, "du", "-sb", "/var/lib/postgresql/data"))
    used = int(usage.split()[0])
    need(used < 1024**3, "disposable database exceeds trial storage allowance")
    need(counts["vendor_auth_versions"]==82,"vendor Auth ledger has unexpected length")
    verify_pinned_cli(secret_dir, password)
    check_repo()
    log("step108a_pass", system_identifier=identity, ports=BIND, protocol=v["protocol"], bits=v["bits"],
        vendor_schema={k: v[k] for k in ("auth_schema", "auth_users", "auth_identities", "auth_sessions",
                                          "auth_uid", "auth_jwt", "auth_role", "roles_ok", "service_role")},
        application_ledger_exists=v["application_ledger"], application_versions=0, application_tables=0,
        volume_used_bytes=used,
        vendor_auth_versions_before=before_auth_count, **counts)
