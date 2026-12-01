from pathlib import Path
from hashlib import sha256
from io import BytesIO
import json
import re
import tarfile
import ipaddress
import subprocess
import os

import migrations
g=vars(migrations)
b=g['b']
d=b['docker']
out=b['out']
pg=None
hba_path='/etc/postgresql-custom/ros03c-tls/pg_hba.conf'
dc_alias=b['ALIAS']
proj=b['PROJECT']
before_hba=b"hostssl postgres postgres,supabase_auth_admin all scram-sha-256\nhost all all all reject\ninclude /etc/postgresql/pg_hba.conf\n"
images={
 'auth':('public.ecr.aws/supabase/gotrue:v2.197.0','sha256:1181bff5ba4ce440013a63cef9f4cf13024c432d705c9b1fbc9e5b949e852f48'),
 'rest':('public.ecr.aws/supabase/postgrest:v16.4','sha256:1ad5f2ea5501150ec9c7953ae9bf04111ced39a53ca01fc0f08af6d0b7ba67be'),
 'kong':('kong:2.8.1','sha256:3cefb958bcd694597b65adc00053a762b1f9a6df3c6031af528d052d75a64e1a'),
}
names={k:f'supabase_{k}_{proj}' for k in images}
def read_archive(path,container=None):
    container=pg if container is None else container
    b['need'](bool(container and b['CONTAINER_ID'].fullmatch(container)), 'missing verified container ID for archive read')
    return tarfile.open(fileobj=BytesIO(d('container','cp',container+':'+path,'-').stdout))
def file_bytes(path,container=None):
    with read_archive(path,container) as t:
        entry=[m for m in t if m.isfile()]
        assert len(entry)==1
        return t.extractfile(entry[0]).read()
def network_meta():
    ipam=json.loads(out(d('network','inspect','--format','{{json .IPAM.Config}}',g['NETWORK'])))
    assert len(ipam)==1 and set(ipam[0])>={'Subnet','Gateway'}
    member=json.loads(out(d('container','inspect','--format','{{json .NetworkSettings.Networks}}',pg)))[b['NETWORK']]
    assert dc_alias in member['Aliases'] and member['NetworkID']==g['NETWORK']
    return {'cidr':ipam[0]['Subnet'],'gateway':ipam[0]['Gateway'],'db_ipv4':member['IPAddress'],'db_alias':dc_alias}
def verify_images():
    checked={}
    for role,(tag,identity) in images.items():
        fmt='{"id":{{json .Id}},"os":{{json .Os}},"arch":{{json .Architecture}},"user":{{json .Config.User}},"cmd":{{json .Config.Cmd}}}'
        item=json.loads(out(d('image','inspect','--format',fmt,tag)))
        assert (item['id'],item['os'],item['arch'])==(identity,'linux','amd64')
        assert not out(d('ps','-aq','--filter',f'name=^{names[role]}$')),f'unexpected existing {role} container'
        checked[role]={**item,'tag':tag}
    return checked
def snapshot(password, no_users=True):
    query=lambda sql:g['query'](password,sql)
    tls=g['tls'](password)
    ledger,endpoints=g['validate_reviewed_contracts'](password)
    g['check_schema'](password)
    auth=query(g['AUTH_SQL'])
    assert len(auth['versions'])==82 and auth['users']==auth['sessions']==auth['identities']==0
    catalog=query("""SELECT json_build_object('client',host(inet_client_addr()),
      'postgres_superuser',(SELECT rolsuper FROM pg_roles WHERE rolname=current_user),
      'can_reload',has_function_privilege(current_user,'pg_catalog.pg_reload_conf()','EXECUTE'),
      'can_parse_hba',has_table_privilege(current_user,'pg_catalog.pg_hba_file_rules','SELECT'),
      'health_anon',has_table_privilege('anon','public.health_check','SELECT'),
      'health_auth',has_table_privilege('authenticated','public.health_check','SELECT'),
      'pub_count',(SELECT count(*) FROM pg_publication_tables),
      'profiles_anon',has_table_privilege('anon','public.profiles','SELECT'))""")
    roles=query("""SELECT json_agg(json_build_object('name',rolname,'login',rolcanlogin,'scram',COALESCE(rolpassword LIKE 'SCRAM-SHA-256$%',false)) ORDER BY rolname)
         FROM pg_authid WHERE rolname IN ('authenticator','supabase_auth_admin')""")
    assert [v['name'] for v in roles]==['authenticator','supabase_auth_admin'] and all(v['login'] and v['scram'] for v in roles)
    index=query("SELECT json_agg(indexname ORDER BY indexname) FROM pg_indexes WHERE schemaname='auth' AND tablename='users'")
    assert catalog['pub_count']==0 and not catalog['profiles_anon']
    assert query("SELECT to_json(current_setting('hba_file'));")==hba_path
    return {'tls':tls,'catalog':catalog,'auth':auth,'indices':index,'service_roles':roles,'app_migrations':ledger['row_count'],'rpc_anon':{x['signature']:x['anon_execute'] for x in endpoints}}
