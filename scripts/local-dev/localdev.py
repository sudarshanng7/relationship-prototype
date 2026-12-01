"""Provision one isolated ROS-03C local stack using reviewed cached images."""
import argparse
import importlib
import os
from pathlib import Path
import re
import sys

def config():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=("preflight", "setup"))
    parser.add_argument("--repo", type=Path, required=True)
    parser.add_argument("--cli", type=Path, required=True)
    parser.add_argument("--work-parent", type=Path, required=True)
    parser.add_argument("--project", required=True)
    parser.add_argument("--db-port", type=int, required=True)
    parser.add_argument("--api-port", type=int, required=True)
    parser.add_argument("--daemon-id", required=True)
    args = parser.parse_args()
    if not re.fullmatch(r"ros03c-dev-[a-z0-9][a-z0-9-]{5,35}", args.project):
        parser.error("Choose a unique ros03c-dev- project ID")
    ports = {args.db_port, args.api_port}
    if len(ports)!=2 or not all(49152<=port<=65535 for port in ports) or ports & {55321,55421,55422,56432,57421,57422,57423,57424}:
        parser.error("Specify distinct high ports outside the protected allocations")
    if not re.fullmatch(r"[a-zA-Z0-9:-]{8,80}",args.daemon_id):
        parser.error("Supply the inspected Docker Engine ID")
    for p in (args.repo, args.cli, args.work_parent):
        if not p.is_absolute() or p.resolve(strict=True)!=p or not re.fullmatch(r"/[a-zA-Z0-9_./+@-]+",str(p)):
            parser.error("Use canonical absolute paths with no whitespace or shell metacharacters")
    if args.work_parent == args.repo or args.repo in args.work_parent.parents:
        parser.error("Work parent must be outside the source checkout")
    return args

SETTINGS = None

def main():
    global SETTINGS
    if sys.flags.optimize:
        raise SystemExit("Local setup requires Python assertions enabled")
    SETTINGS=config()
    # Bootstrapping helpers import this configuration; do not read ambient Docker
    # context, PostgreSQL, dotenv, or Supabase project settings.
    sys.modules["localdev"]=sys.modules[__name__]
    os.umask(0o077)
    pg=importlib.import_module("bootstrap")
    migrations=importlib.import_module("migrations")
    services=importlib.import_module("services")
    hba=importlib.import_module("hba_security")
    smoke=importlib.import_module("smoke")
    phase="preflight"
    try:
        migrations.origin()
        pg.compile_vendor_inputs()
        windows=pg.preflight()
        images=services.p.verify_images()
        pg.log("all_preflights_pass",project=pg.PROJECT,daemon=pg.DAEMON,
               windows=windows,db_port=pg.PORT,api_port=pg.API_PORT,service_images=images)
        if SETTINGS.phase=="preflight":
            return
        phase="PostgreSQL and one-shot Auth bootstrap"
        pg.main()
        phase="migration dry run"
        migrations.bind_identity()
        migrations.phase_dry()
        phase="one verified migration apply"
        migrations.apply()
        phase="standalone TLS/SCRAM service HBA"
        _, password=migrations.load_target()
        hba.apply(password)
        phase="persistent Auth, PostgREST and Kong"
        services.main()
        phase="synthetic API smoke and final catalog comparison"
        smoke.main()
    except Exception as error:
        # Keep unexpected subprocess output, DSNs, and request data out of reports.
        safe=str(error) if isinstance(error,pg.Rejected) else type(error).__name__
        pg.log("setup_stopped",phase=phase,reason=safe)
        if phase=="PostgreSQL and one-shot Auth bootstrap":
            pg.failed_diagnostics()
        if phase=="persistent Auth, PostgREST and Kong":
            pg.log("service_diagnostics",findings=services.diagnostics())
        raise SystemExit(1)

if __name__=="__main__":
    main()
