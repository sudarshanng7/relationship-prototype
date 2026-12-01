from pathlib import Path
from hashlib import sha256
from datetime import datetime, timezone
from urllib.parse import urlencode
import base64
import hmac
import http.client
import io
import ipaddress
import json
import os
import re
import secrets
import tarfile
import time
import uuid
import service_checks as p
import hba_security as hba_security

g=p.g
b=p.b
d=p.d
out=p.out
pg=p.pg
ROOT=g['ROOT']/'step109b2b'
URL=f"http://127.0.0.1:{b['API_PORT']}"
ORIGINS=['http://localhost:8081','http://127.0.0.1:8081']
PORTMAP={'8000/tcp':[{'HostIp':'127.0.0.1','HostPort':str(b['API_PORT'])}]}
BASE='/ros03c-local-dev'
IDS={}
SECRETS=[]
phase='preflight'

def evidence(event,**fields):
    value={'utc':datetime.now(timezone.utc).isoformat(),'event':event,**fields}
    line=json.dumps(value,sort_keys=True)
    assert all(x not in line for x in SECRETS)
    print(line,flush=True)
    if ROOT.is_dir():
        with (ROOT/'evidence.jsonl').open('a',encoding='utf-8') as f:
            f.write(line+'\n')

def need(condition,message):
    if not condition:
        raise RuntimeError(message)

def save(name,data):
    if isinstance(data,str):
        data=data.encode()
    with (ROOT/name).open('xb') as f:
        f.write(data)

def archive(files,uid=1000,directory=BASE):
    buf=io.BytesIO()
    stem=directory.lstrip('/')
    with tarfile.open(fileobj=buf,mode='w') as archive:
        info=tarfile.TarInfo(stem)
        info.type=tarfile.DIRTYPE
        info.mode=0o700 if uid else 0o755
        info.uid=info.gid=uid
        archive.addfile(info)
        for name,(data,mode) in files.items():
            info=tarfile.TarInfo(f'{stem}/{name}')
            info.mode=mode
            info.uid=info.gid=uid
            info.size=len(data)
            archive.addfile(info,io.BytesIO(data))
    return buf.getvalue()

def sha_file(container, filename):
    return sha256(p.file_bytes(filename,container)).hexdigest()

def sign(secret, role, *, user=None, issuer='supabase', seconds=180):
    def enc(data):
        return base64.urlsafe_b64encode(data).rstrip(b'=')
    now=int(time.time())
    claims={'role':role,'iss':issuer,'aud':'authenticated','iat':now,'exp':now+seconds}
    if user:
        claims['sub']=user
    body=enc(b'{"alg":"HS256","typ":"JWT"}')+b'.'+enc(json.dumps(claims,separators=(',',':')).encode())
    return (body+b'.'+enc(hmac.digest(secret,body,'sha256'))).decode()

def role_uri(role):
    return f'postgresql://{role}@{p.dc_alias}:5432/postgres?'+urlencode({
        'sslmode':'verify-full','sslrootcert':BASE+'/ca.crt','passfile':BASE+'/pgpass',
        'connect_timeout':'5',
    })

def gateway_config(publishable, anonymous):
    # The pinned CLI request-transformer rule retains a user bearer and lowers a
    # matching opaque browser key to an internal anonymous JWT.
    value=("$((headers.authorization ~= nil and headers.authorization:sub(1, 10) ~= 'Bearer sb_' and headers.authorization)"
           f" or (headers.apikey == '{publishable}' and 'Bearer {anonymous}') or headers.apikey)")
    header='Authorization: '+value
    cors={'origins':ORIGINS,'methods':['GET','HEAD','POST','PATCH','DELETE','OPTIONS'],
          'headers':['Accept','Accept-Profile','apikey','Authorization','Content-Profile','Content-Type','Prefer','Range','X-Client-Info',
                     'X-Supabase-Api-Version','X-Supabase-Client-Platform','X-Supabase-Client-Platform-Version'],
          'exposed_headers':['Content-Range','Location'],'credentials':False,'max_age':300,'preflight_continue':False}
    services=[]
    for role,port,path in [('auth',9999,'/auth/v1/'),('rest',3000,'/rest/v1/')]:
        services.append({'name':f'{role}-v1','url':f"http://{p.names[role]}:{port}/",
            'routes':[{'name':f'{role}-v1','strip_path':True,'paths':[path],'protocols':['http']}],
            'plugins':[{'name':'cors','config':cors},
                      {'name':'request-transformer','config':{'replace':{'headers':[header]},'add':{'headers':[header]}}}]})
    return (json.dumps({'_format_version':'2.1','_transform':True,'services':services})+'\n').encode()

def specimen(role,expected_status):
    identifier=IDS[role]
    fmt=('{"id":{{json .Id}},"name":{{json .Name}},"image":{{json .Image}},'
         '"labels":{{json .Config.Labels}},"mode":{{json .HostConfig.NetworkMode}},'
         '"links":{{json .NetworkSettings.Networks}},"ports":{{json .HostConfig.PortBindings}},'
         '"effective":{{json .NetworkSettings.Ports}},"status":{{json .State.Status}},'
         '"mounts":{{json .Mounts}},"privileged":{{json .HostConfig.Privileged}},"command":{{json .Config.Cmd}}}')
    state=json.loads(out(d('container','inspect','--format',fmt,identifier)))
    need(state['id']==identifier and state['name']=='/'+p.names[role] and state['image']==p.images[role][1],'service identity mismatch')
    need(state['mode']==g['NETWORK'] and set(state['links'] or {})<={b['NETWORK']} and not state['mounts'] and not state['privileged'],'service network or mounts mismatch')
    need(state['status']==expected_status,'service state mismatch')
    need((state['ports'] or {})==(PORTMAP if role=='kong' else {}),'unexpected requested publication')
    if expected_status=='running':
        need(state['links'][b['NETWORK']]['NetworkID']==g['NETWORK'],'service network ID mismatch')
        effective={key:value for key,value in (state['effective'] or {}).items() if value}
        need(effective==(PORTMAP if role=='kong' else {}),'unexpected effective publication')
    need(state['labels'].get('ros03c.step')=='109C' and all(state['labels'].get(k)==v for k,v in b['LABELS'].items()),'service label mismatch')
    if role=='auth':
        need(state['command'][-1].splitlines()[-1]=='exec /usr/local/bin/auth serve','GoTrue startup would not be serve-only')
    return state

def create(role,settings,args,*,entry=None):
    cmd=['container','create','--pull=never','--restart=no','--name',p.names[role],
         '--network',g['NETWORK'],'--security-opt','no-new-privileges',
         '--log-driver','local','--log-opt','max-file=2','--log-opt','max-size=1m']
    for k,v in {**b['LABELS'],'ros03c.step':'109C','ros03c.service':role}.items():
        cmd+=['--label',k+'='+v]
    if role=='kong':
        cmd+=['--publish',f"127.0.0.1:{b['API_PORT']}:8000/tcp"]
    if entry:
        cmd+=['--entrypoint',entry]
    for k,v in settings.items():
        cmd+=['--env',k+'='+v]
    cmd+=[p.images[role][1],*args]
    need(all(all(secret not in arg for secret in SECRETS) for arg in cmd),'credential would enter Docker arguments')
    identifier=b['object_id'](d(*cmd),f'{role} create')
    IDS[role]=identifier
    specimen(role,'created')
    evidence('service_created',role=role,container=identifier,name=p.names[role],image=p.images[role][1])

def stage(role,files,uid=1000):
    identifier=IDS[role]
    specimen(role,'created')
    d('container','cp','-a','-',identifier+':/',data=archive(files,uid))
    for filename,(data,_) in files.items():
        need(sha_file(identifier,BASE+'/'+filename)==sha256(data).hexdigest(),'staged service file differs')
    evidence('service_files_verified',role=role,file_count=len(files))

def host_request(path,*,method='GET',headers=None):
    cn=http.client.HTTPConnection('127.0.0.1',b['API_PORT'],timeout=4)
    try:
        cn.request(method,path,headers=headers or {})
        response=cn.getresponse()
        return response.status,response.getheaders(),response.read(65536)
    finally:
        cn.close()

def count_header(headers,name):
    return [v for k,v in headers if k.lower()==name]

def check_http(publish,secret):
    headers={'apikey':publish,'Authorization':'Bearer '+publish}
    deadline=time.monotonic()+22
    while True:
        try:
            auth=host_request('/auth/v1/health',headers=headers)
            rest=host_request('/rest/v1/health_check?limit=1',headers=headers)
            if auth[0]==200 and rest[0]==200:
                need(isinstance(json.loads(auth[2]),dict) and isinstance(json.loads(rest[2]),list),'invalid health response contracts')
                evidence('health_pass',auth=200,rest=200)
                break
        except (OSError,http.client.HTTPException):
            pass
        need(time.monotonic()<deadline,'HTTP health readiness deadline expired')
        time.sleep(0.5)
    profile='/rest/v1/profiles?select=id&limit=1'
    anonymous=host_request(profile,headers=headers)
    missing=host_request(profile)
    token=sign(secret,'authenticated',user=str(uuid.uuid4()),issuer=URL+'/auth/v1')
    SECRETS.append(token)
    cut=token.rsplit('.',1)
    bad=cut[0]+'.'+('A' if cut[1][0]!='A' else 'B')+cut[1][1:]
    valid=host_request(profile,headers={**headers,'Authorization':'Bearer '+token})
    tampered=host_request(profile,headers={**headers,'Authorization':'Bearer '+bad})
    malformed=host_request(profile,headers={**headers,'Authorization':'Bearer invalid.jwt.value'})
    wrong_key=host_request(profile,headers={'apikey':'sb_publishable_invalid_test_key','Authorization':'Bearer sb_publishable_invalid_test_key'})
    need(valid[0]==200 and json.loads(valid[2])==[],'synthetic role-switch read did not return authorized empty response')
    need(all(x[0] in (401,403) for x in (anonymous,missing,tampered,malformed,wrong_key)),'unauthorized profile read was not rejected')
    pstatus=json.loads(tampered[2])
    need(isinstance(pstatus.get('code'),str) and pstatus['code'].startswith('PGRST'),'tampered token denial did not originate from PostgREST')
    need(host_request('/auth/v1/user',headers={**headers,'Authorization':'Bearer invalid.jwt.value'})[0] in (401,403),'GoTrue invalid user token was not rejected')
    for route in ('/auth/v1/health','/rest/v1/health_check?limit=1'):
        for origin in [*ORIGINS,'http://untrusted.invalid']:
            pre=host_request(route,method='OPTIONS',headers={'Origin':origin,'Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'apikey,authorization,x-client-info'})
            actual=host_request(route,headers={**headers,'Origin':origin})
            expect=[origin] if origin in ORIGINS else []
            need(pre[0] in (200,204) and actual[0]==200 and all(count_header(x[1],'access-control-allow-origin')==expect for x in (pre,actual)),'CORS origin policy differs')
    need(host_request('/realtime/v1/',headers=headers)[0]==404,'unexpected Realtime route')
    need(all(not any(s.encode() in val[2] for s in SECRETS) for val in (auth,rest,valid,tampered,malformed)),'credential found in HTTP response')
    evidence('http_security_pass',publishable_role='anon',synthetic_signed_authenticated=valid[0],
             tampered=tampered[0],invalid=malformed[0],missing=missing[0],invalid_publishable=wrong_key[0],
             cors_origins=ORIGINS,realtime_route=404,synthetic_user_created=False)

def main():
    global phase,pg
    target,password=g['load_target']()
    pg=p.pg=g['PG']
    need(ROOT.parent.resolve()==ROOT.parent and ROOT.parent.stat().st_mode & 0o777==0o700 and not ROOT.exists(),'unexpected attempt directory')
    entries=g['origin']()
    query=lambda sql:g['query'](password,sql)
    original=p.snapshot(password)
    ports={'backend_port':b['API_PORT']}
    need(not out(b['run'](['/usr/bin/ss','-H','-tan',f"( sport = :{b['API_PORT']} )"],'gateway port review')),'gateway port now occupied')
    refs=p.verify_images()
    with p.read_archive('/usr/local/etc/auth/migrations',g['AUTH']) as tar:
        matched=[m[1] for x in tar if x.isfile() and x.name.endswith('.up.sql') and (m:=re.match(r'^(\d+)[_-]',Path(x.name).name))]
    legacy={'20171026211738','20171026211808','20171026211834','20180103212743','20180108183307','20180119214651','20180125194653'}
    need(len(matched)==len(set(matched))==75 and set(matched)|legacy==set(original['auth']['versions']),'unreviewed vendor migration present')
    network=hba_security.current()
    observed=original['catalog']['client']
    cidr=ipaddress.IPv4Network(network['cidr'])
    gateway=ipaddress.IPv4Address(network['gateway'])
    need(ipaddress.IPv4Address(observed)==gateway and gateway in cidr and ipaddress.IPv4Address(network['db_ipv4']) in cidr and cidr.is_private,'HBA paths cannot be isolated')
    ca=(g['PRIVATE']/'ca.crt').read_bytes()
    cert=(g['PRIVATE']/'server.crt')
    b['run']([b['OPENSSL'],'verify','-verify_hostname',p.dc_alias,'-CAfile',str(g['PRIVATE']/'ca.crt'),str(cert)],'CA and Docker DNS certificate check')
    vendor_secret=p.file_bytes(b['SERVICE_PATH']+'/jwt-secret')
    need(re.fullmatch(rb'[a-f0-9]{64}',vendor_secret),'fresh JWT key identity shape differs')
    SECRETS.extend([password,vendor_secret.decode()])
    publish='sb_publishable_'+secrets.token_urlsafe(27)
    anon=sign(vendor_secret,'anon',seconds=86400*30)
    SECRETS.extend([publish,anon])
    hba=p.file_bytes(p.hba_path)

    phase='prepare one attempt'
    ROOT.mkdir(mode=0o700)
    save('publishable-key',publish+'\n')
    save('hba.reviewed',hba)
    evidence('preflight_pass',target=p.proj,system_id=g['SYSTEM_ID'],pg=pg,volume=b['DATABASE'],network_id=g['NETWORK'],bridge=network,
        tls_protocol=original['tls']['protocol'],tls_bits=original['tls']['bits'],application_migrations=len(entries),
        auth_vendor_migrations=75,auth_postgres_bootstrap_entries=7,auth_users=0,images=refs,ports=ports,
        hba_authenticated_tcp_verified=True,auth_start='auth serve',
        auth_automatic_indexes=False,auth_cleanup=False,hba_target_sha256=sha256(hba).hexdigest())
    phase='prepare services'
    auth_env={
        'GOTRUE_DB_DRIVER':'postgres','GOTRUE_DB_DATABASE_URL':role_uri('supabase_auth_admin'),
        'GOTRUE_API_HOST':'0.0.0.0','GOTRUE_API_PORT':'9999','GOTRUE_SITE_URL':ORIGINS[0],
        'GOTRUE_URI_ALLOW_LIST':ORIGINS[1], 'API_EXTERNAL_URL':URL+'/auth/v1',
        'GOTRUE_JWT_ADMIN_ROLES':'service_role','GOTRUE_JWT_AUD':'authenticated','GOTRUE_JWT_DEFAULT_GROUP_NAME':'authenticated',
        'GOTRUE_JWT_ISSUER':URL+'/auth/v1','GOTRUE_JWT_EXP':'3600','GOTRUE_DISABLE_SIGNUP':'false',
        'GOTRUE_EXTERNAL_EMAIL_ENABLED':'true','GOTRUE_MAILER_AUTOCONFIRM':'true','GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED':'false',
        'GOTRUE_DB_MAX_POOL_SIZE':'4','GOTRUE_DB_MAX_IDLE_POOL_SIZE':'2','GOTRUE_DB_ADVISOR_ENABLED':'false',
        'GOTRUE_DB_CLEANUP_ENABLED':'false','GOTRUE_INDEX_WORKER_ENSURE_USER_SEARCH_INDEXES_EXIST':'false',
        'GOTRUE_INDEX_WORKER_MAX_USERS_THRESHOLD':'0','GOTRUE_LOG_LEVEL':'error',
    }
    shell='set -eu\nGOTRUE_JWT_SECRET=$(cat '+BASE+'/jwt-secret)\nexport GOTRUE_JWT_SECRET\nexec /usr/local/bin/auth serve'
    create('auth',auth_env,['-c',shell],entry='/bin/sh')
    create('rest',{'PGRST_DB_URI':role_uri('authenticator'),'PGRST_DB_SCHEMAS':'public',
        'PGRST_DB_EXTRA_SEARCH_PATH':'public,extensions','PGRST_DB_ANON_ROLE':'anon','PGRST_DB_CONFIG':'false',
        'PGRST_JWT_SECRET':'@'+BASE+'/jwt-secret','PGRST_JWT_AUD':'authenticated',
        'PGRST_DB_POOL':'4','PGRST_LOG_LEVEL':'error','PGRST_SERVER_PORT':'3000',
        'PGRST_SERVER_CORS_ALLOWED_ORIGINS':','.join(ORIGINS)},['/bin/postgrest'])
    create('kong',{'KONG_DATABASE':'off','KONG_DECLARATIVE_CONFIG':BASE+'/kong.json','KONG_PLUGINS':'request-transformer,cors',
        'KONG_DNS_ORDER':'LAST,A,CNAME','KONG_ADMIN_LISTEN':'off','KONG_PROXY_LISTEN':'0.0.0.0:8000',
        'KONG_PROXY_ACCESS_LOG':'off','KONG_LOG_LEVEL':'error','KONG_NGINX_WORKER_PROCESSES':'1'},['kong','docker-start'])
    for role,dbrole in [('auth','supabase_auth_admin'),('rest','authenticator')]:
        passfile=f'{p.dc_alias}:5432:postgres:{dbrole}:{password}\n'.encode()
        stage(role,{'ca.crt':(ca,0o400),'pgpass':(passfile,0o600),'jwt-secret':(vendor_secret,0o400)})
    stage('kong',{'kong.json':(gateway_config(publish,anon),0o444)},uid=0)
    phase='recheck authenticated standalone HBA'
    hba_security.current()
    g['tls'](password)
    evidence('standalone_hba_verified',sha256=sha256(hba).hexdigest(),scoped_roles=['supabase_auth_admin','authenticator'],allowed_network=str(cidr))
    for role in ('auth','rest','kong'):
        phase='start '+role
        specimen(role,'created')
        d('container','start',IDS[role])
        evidence('service_start_sent',role=role,container=IDS[role])
    phase='service and HTTP verification'
    check_http(publish,vendor_secret)
    observed_services={role:specimen(role,'running') for role in IDS}
    service_ips={role:x['links'][b['NETWORK']]['IPAddress'] for role,x in observed_services.items()}
    for ip in service_ips.values():
        need(ipaddress.IPv4Address(ip) in cidr,'service IP is outside the dedicated bridge')
    b['network_check'](g['NETWORK'],{pg,*IDS.values()})
    b['container_check'](pg,b['DATABASE'],b['PG_IMAGE'][1],g['NETWORK'],published=True)
    b['volume_check']()
    rows=query("""SELECT json_agg(json_build_object('role',a.usename,'client',host(a.client_addr),
       'ssl',s.ssl,'protocol',s.version,'bits',s.bits))
       FROM pg_stat_activity a JOIN pg_stat_ssl s USING(pid)
       WHERE a.usename IN ('supabase_auth_admin','authenticator') AND a.datname='postgres'""")
    need(rows and {x['role'] for x in rows}=={'supabase_auth_admin','authenticator'},'live database-role connections missing')
    for row in rows:
        svc='auth' if row['role']=='supabase_auth_admin' else 'rest'
        need(row['client']==service_ips[svc] and row['ssl'] is True and row['protocol'] in ('TLSv1.2','TLSv1.3') and row['bits']>=128,'service database connection TLS mismatch')
    evidence('service_tls_pass',sessions=rows)
    phase='post-startup integrity'
    final=p.snapshot(password)
    need(final==original,'database or role inventory changed')
    evidence('step109b2b_pass',endpoint=URL,services=IDS,application_migrations=30,auth_ledger=82,
             users=0,publication_members=0)

def diagnostics():
    # Keep raw output inside this process. Persist only bounded states and
    # known diagnostic categories. No stdout/stderr from service logs.
    findings={}
    for role,cid in IDS.items():
        state=d('container','inspect','--format','{{.State.Status}} {{.State.ExitCode}}',cid,check=False)
        log=d('container','logs','--tail','50',cid,check=False)
        message=(log.stdout+log.stderr).lower()
        catalog={'certificate':b'certificate','authentication':b'authentication','hba':b'pg_hba',
                 'schema_cache':b'schema cache','config':b'config','migration':b'migration','listen':b'listen','permission':b'permission'}
        findings[role]={'container':cid,'state':out(state) if state.returncode==0 else 'unknown',
                        'markers':[name for name,pattern in catalog.items() if pattern in message]}
    return findings
