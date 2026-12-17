import {createClient} from 'npm:@supabase/supabase-js@2.89.0'
const url=Deno.env.get('SUPABASE_URL')!
const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
const members=['denis','maxi','drizza','castro','alan','alca']
const cors={'Access-Control-Allow-Origin':'https://ldenis06.github.io','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Content-Type':'application/json'}
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:cors})
const encode=(b:Uint8Array)=>btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const bytes=(x:unknown)=>new TextEncoder().encode(JSON.stringify(x))
const alg={name:'ECDSA',namedCurve:'P-256'}
async function keys(){
 const read=()=>db.from('puerto_keys').select('keys').eq('id',1).maybeSingle().throwOnError()
 let row=(await read()).data
 if(!row){
   const pair=await crypto.subtle.generateKey(alg,true,['sign','verify']) as CryptoKeyPair
   const keys={pub:encode(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey))),priv:await crypto.subtle.exportKey('jwk',pair.privateKey)}
   await db.from('puerto_keys').upsert({id:1,keys},{ignoreDuplicates:true}).throwOnError()
   row=(await read()).data
 }
 return row!.keys
}
function validEndpoint(s:string){
 try{
  const u=new URL(s)
  return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&s.length<2048&&
    /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/.test(u.hostname)
 }catch{return false}
}
// Empty Web Push payload. No group information is sent through push services.
async function notify(uid:string,note:boolean){
 const {data}=await db.from('puerto_devices').select('uid,member,subscription').neq('uid',uid).not('subscription','is',null).gt('verified',new Date(Date.now()-180*86400000).toISOString())
 if(!data?.length)return
 const {pub,priv}=await keys()
 const key=await crypto.subtle.importKey('jwk',priv,alg,false,['sign'])
 await Promise.allSettled(data.map(async d=>{
   const endpoint=d.subscription?.endpoint
   if(!validEndpoint(endpoint)||(note&&d.member==='maxi'))return
   const claims={aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+3600,sub:'https://github.com/Ldenis06/Puerto.App'}
   const token=encode(bytes({typ:'JWT',alg:'ES256'}))+'.'+encode(bytes(claims))
   const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(token))
   const res=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(6000),body:new Uint8Array(),headers:{TTL:'900',Authorization:'vapid t='+token+'.'+encode(new Uint8Array(sig))+', k='+pub}})
   if([404,410].includes(res.status))await db.from('puerto_devices').update({subscription:null}).eq('uid',d.uid).eq('subscription->>endpoint',endpoint)
   await res.body?.cancel()
 }))
}
function valid(kind:string,x:any,member:string){
 const ids=(a:any)=>Array.isArray(a)&&a.length<=6&&a.every(v=>members.includes(v))
 if(kind==='note')return member==='denis'
 if(kind==='clear')return member==='denis'&&Array.isArray(x)&&x.every(i=>typeof i==='string')
 if(typeof x?.id!=='string'||x.id.length>100)return false
 if(kind==='paid')return /^exp-/.test(x.id)
 if(kind==='expense')return /^exp-/.test(x.id)&&typeof x.concept==='string'&&Number.isFinite(x.totalAmount)&&x.totalAmount>0&&members.includes(x.payerId)&&ids(x.participantIds)&&x.participantIds.length>0&&x.isPaid===false&&typeof x.createdAt==='string'&&Number.isFinite(x.individualQuota)
 return kind==='spin'&&['solo','trios','pairs','yesno'].includes(x.mode)&&typeof x.date==='string'&&Array.isArray(x.teams)&&x.teams.every((t:any)=>typeof t.name==='string'&&ids(t.members)&&ids(t.substituteIds??[]))&&[undefined,null,'Sí','No'].includes(x.answer)
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:cors})
 const deny=()=>reply({error:'Acceso no autorizado'},403)
 try{
  const authorization=req.headers.get('authorization')||''
  const {data:{user}}=await db.auth.getUser(authorization.replace(/^Bearer /i,''))
  if(!user)return deny()
  const uid=user.id
  const {member,action,password,endpoint,op,kind,item}=await req.json()
  if(!members.includes(member))return deny()
  if(action==='join'){
    if(!password||typeof password!=='string')return deny()
    const denis=member==='denis'
    const auth=await fetch(url+'/functions/v1/authenticate-'+(denis?'denis':'profile'),{method:'POST',headers:{authorization,apikey:req.headers.get('apikey')||'',origin:cors['Access-Control-Allow-Origin'],'Content-Type':'application/json'},body:JSON.stringify({userId:member,password})})
    if(!auth.ok)return deny()
    const result=await auth.json()
    if(denis?!result.token:result.authenticated!==true)return deny()
    const previous=await db.from('puerto_devices').select('member').eq('uid',uid).maybeSingle().throwOnError()
    await db.from('puerto_devices').upsert({uid,member,verified:new Date().toISOString(),...(previous.data?.member===member?{}:{subscription:null})}).throwOnError()
    return reply({joined:true})
  }
  const {data:device}=await db.from('puerto_devices').select('member,verified').eq('uid',uid).maybeSingle().throwOnError()
  if(!device||device.member!==member||Date.now()-Date.parse(device.verified)>180*86400000)return reply({join:true})
  if(action==='key')return reply({key:(await keys()).pub})
  if(action==='push'){
    if(endpoint!==null&&!validEndpoint(endpoint))return deny()
    await db.from('puerto_devices').update({subscription:endpoint?{endpoint}:null}).eq('uid',uid).throwOnError()
    return reply({ok:true})
  }
  if(action==='change'){
    if(!op||!valid(kind,item,member)||JSON.stringify(item).length>32000)return deny()
    const {data:added}=await db.rpc('puerto_apply',{device:uid,op,kind,item}).throwOnError()
    if(added&&kind!=='clear')EdgeRuntime.waitUntil(notify(uid,kind==='note'))
    return reply({ok:true})
  }
  if(action!=='read')return deny()
  const {data}=await db.from('puerto_state').select('expenses,spin').eq('id',1).single().throwOnError()
  return reply(data)
 }catch{return reply({error:'No se pudo sincronizar'},500)}
})
