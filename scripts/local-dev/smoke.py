"""Public-key and two real local Auth-session checks. No token or fixture data in reports."""
import http.client
import json
import re
import secrets
from uuid import UUID

import bootstrap as b
import migrations as m
import services as s

RLS_FINGERPRINT="6643b649e5849128b284709fe4523056"
RLS_SQL="""WITH rels AS (
  SELECT c.oid,c.relname,pg_get_userbyid(c.relowner) AS owner,c.relrowsecurity AS rls,c.relacl::text AS acl
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r'
), boundary AS (
  SELECT rel.relname,rel.owner,rel.rls,rel.acl,
    (SELECT jsonb_agg(jsonb_build_array(polname,polroles,polcmd,pg_get_expr(polqual,polrelid),pg_get_expr(polwithcheck,polrelid))
      ORDER BY polname) FROM pg_policy WHERE polrelid=rel.oid) AS policies
  FROM rels rel
)
SELECT json_build_object('fingerprint',md5(jsonb_agg(to_jsonb(boundary) ORDER BY relname)::text),
  'publication_members',(SELECT count(*) FROM pg_publication_tables)) FROM boundary;
"""

def request(label, route, key, *, jwt=None, method="GET", body=None, expects=(200,), headers=None):
    if not route.startswith(("/auth/v1/","/rest/v1/")):
        raise b.Rejected("Unexpected smoke endpoint")
    conn=http.client.HTTPConnection("127.0.0.1",b.API_PORT,timeout=6)
    try:
        extra={"apikey":key,"Authorization":"Bearer "+(jwt or key),**(headers or {})}
        if body is not None:
            extra["Content-Type"]="application/json"
        conn.request(method,route,body=None if body is None else json.dumps(body),headers=extra)
        response=conn.getresponse()
        b.need(response.status in expects,f"{label} returned HTTP {response.status}")
        data=response.read(65536)
        return (json.loads(data) if data else None), response.status
    finally:
        conn.close()

def uuid(value):
    b.need(isinstance(value,str) and str(UUID(value))==value,"Expected canonical synthetic ID")
    return value

def select_one(response,field):
    rows=response[0]
    b.need(isinstance(rows,list) and len(rows)==1 and field in rows[0], "Expected one selected synthetic row")
    return rows[0][field]

def main():
    key=(s.ROOT/"publishable-key").read_text().strip()
    b.need(re.fullmatch(r"sb_publishable_[a-zA-Z0-9_-]+",key),"Local publishable key format differs")
    for role in s.IDS:
        s.specimen(role,"running")
    b.network_check(m.NETWORK,{m.PG,*s.IDS.values()})
    passwd=(m.PRIVATE/"database-password").read_text()
    m.tls(passwd)
    post=m.validate_reviewed_contracts(passwd)
    before=m.query(passwd,RLS_SQL)
    b.need(before=={"fingerprint":RLS_FINGERPRINT,"publication_members":0},"Public policy or table ACL fingerprint differs from accepted b1 contract")
    b.need(m.query(passwd,"SELECT to_json(count(*)) FROM auth.users")==0,"Expected fresh Auth user inventory")
    b.log("security_contract_matched",database_system_identifier=m.SYSTEM_ID,application_versions=post[0]["row_count"],
          public_catalog_fingerprint=before["fingerprint"],publication_members=0)

    def call(label,route,**kwargs): return request(label,route,key,**kwargs)

    def account():
        email="ros03c-setup-"+secrets.token_hex(12)+"@example.com"
        password="Local0!"+secrets.token_urlsafe(27)
        created,status=call("normal local signup","/auth/v1/signup",method="POST",
                            body={"email":email,"password":password},expects=(200,201))
        user=uuid(created["user"]["id"])
        session=created["access_token"]
        b.need(isinstance(session,str) and session.count(".")==2,"Normal signup returned no local user JWT")
        actual,auth_status=call("confirm authenticated identity","/auth/v1/user",jwt=session)
        b.need(actual["id"]==user,"Auth session identity does not match signup")
        own=select_one(call("own profile","/rest/v1/profiles?select=id&id=eq."+user,jwt=session),"id")
        b.need(own==user,"Vendor profile creation or selective read failed")
        return user,session,status,auth_status
    a,at,ast,a_auth=account()
    c,ct,cst,c_auth=account()
    b.need(a!=c and at!=ct,"Synthetic sessions are not independent")
    call("create A's couple","/rest/v1/couples",method="POST",body={},jwt=at,expects=(201,),
         headers={"Prefer":"return=minimal"})
    couple=uuid(select_one(call("read created membership","/rest/v1/couple_members?select=couple_id&user_id=eq."+a,
                               jwt=at),"couple_id"))
    invite=select_one(call("create local invitation","/rest/v1/couple_invites?select=code",method="POST",
                     body={"couple_id":couple},jwt=at,expects=(201,),headers={"Prefer":"return=representation"}),"code")
    joined,_=call("accept local invitation","/rest/v1/rpc/accept_couple_invite",method="POST",body={"invite_code":invite},jwt=ct)
    b.need(joined==couple,"Partner B did not join the synthetic couple")
    _,anon_accept=call("anonymous invite RPC denial","/rest/v1/rpc/accept_couple_invite",method="POST",
                       body={"invite_code":"INVALID-NOT-A-FIXTURE"},expects=(401,403))
    _,anon_lookup=call("anonymous partner name RPC denial","/rest/v1/rpc/get_partner_display_name",method="POST",
                       body={},expects=(401,403))

    def make(vis):
        moment,_=call("create scoped "+vis+" moment","/rest/v1/rpc/create_relationship_moment",method="POST",jwt=at,
          body={"p_couple_id":couple,"p_event_type":"friction","p_category":"money","p_intensity":2,
                "p_visibility":vis,"p_private_note":"Synthetic setup reflection" if vis=="ours" else None,
                "p_shared_topic":"Synthetic setup topic" if vis=="ours" else None})
        return uuid(moment)
    ours,mine=make("ours"),make("mine")
    b.need(mine!=ours,"Moment IDs are not independent")
    for label,token,expected in (("Partner A",at,{ours,mine}),("Partner B",ct,{ours})):
        visible,status=call("scope read for "+label,"/rest/v1/relationship_events?select=id&couple_id=eq."+couple,jwt=token)
        b.need({v["id"] for v in visible}==expected,"Mine/Ours policy check failed for "+label)
    notes="/rest/v1/event_private_reflections?select=event_id&event_id=eq."+ours
    owner,_=call("own reflection read",notes,jwt=at)
    peer,_=call("peer reflection read denial",notes,jwt=ct)
    b.need(owner==[{"event_id":ours}] and peer==[],"Private reflection policy check failed")
    auth=m.query(passwd,m.AUTH_SQL)
    b.need(auth["users"]==auth["identities"]==auth["sessions"]==2 and len(auth["versions"])==82,
           "Fresh smoke Auth ledger or identities differ")
    b.need(m.query(passwd,RLS_SQL)==before,"Application policies or publication changed during the smoke")
    b.need(m.validate_reviewed_contracts(passwd)[0]==post[0],"Ledger changed during the smoke")
    size=int(b.out(b.docker("container","exec",m.PG,"du","-sb","/var/lib/postgresql/data")).split()[0])
    b.need(size<1024**3,"Disposable database exceeded the 1 GiB review threshold")
    b.log("independent_setup_pass",project=b.PROJECT,system_identifier=m.SYSTEM_ID,gateway=s.URL,
          containers={"database":m.PG,"auth_bootstrap":m.AUTH,**s.IDS},
          network=m.NETWORK,volume=b.DATABASE,bytes_used=size,db_binding=b.BIND,gateway_binding=s.PORTMAP,
          signup_statuses=[ast,cst],auth_session_checks=[a_auth,c_auth],api_shared_visible_to_b=1,api_private_visible_to_b=0,
          api_a_private_reflection_rows=1,api_b_private_reflection_rows=0,anon_critical_rpc_denials=[anon_accept,anon_lookup],
          profiles_confirmed=2,auth_versions=82,application_versions=30,publication_members=0)
