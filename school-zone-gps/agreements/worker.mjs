const reply=(status,body={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
export default {
 async scheduled(event,env) {
   if(!Number(env.YEARS))return
   await env.DB.prepare("DELETE FROM receipts WHERE received < strftime('%Y-%m-%dT%H:%M:%SZ','now',?)").bind('-'+env.YEARS+' years').run()
 },
 async fetch(request,env) {
   if(!Number(env.YEARS))return reply(503)
   const path=new URL(request.url).pathname
   if(request.method==='GET' && path==='/support')return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ZonePilot GPS Support</title><style>body{font:17px/1.55 system-ui;margin:6vh auto;padding:0 22px;max-width:640px;color:#142735}h2{font-size:20px;margin-top:30px}a{color:#006970}small{font-weight:600;color:#006970}</style><main><small>TALLOR TECHNOLOGIES</small><h1>ZonePilot GPS support</h1><p>For help with the app or a privacy request, email <a href="mailto:admin@tallortech.com">admin@tallortech.com</a>. Include your iPhone model and app version for troubleshooting. Please leave out your home address, routes and passwords.</p><h2>Signing in and getting started</h2><p>Review the terms and privacy policy, enter your name and tap Sign &amp; Continue while online. Google sign-in is optional. If signing fails, check your connection and retry with the same name.</p><h2>Driving in Florida</h2><p>Check location permission in iPhone Settings. Tap Exit to stop navigation. School circles are estimates and may miss locations. Follow posted signs and verify restrictions independently.</p><h2>Mileage and privacy</h2><p>Use My mileage to remove individual trips. In Agreements &amp; privacy you can save your signed copy or remove it from the device. For server deletion requests, email us with your receipt ID if available. We keep the server receipt for five years from signing.</p><p><a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Use</a></p></main></html>`,{headers:{'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"}})
   if(request.method==='GET' && ['/privacy','/terms'].includes(path)){
     const row=await env.DB.prepare("SELECT documents FROM agreements WHERE id=?").bind(env.REVISION).first()
     if(!row)return reply(503)
     const i=row.documents.indexOf('ZonePilot GPS • Privacy Policy')
     return new Response(path==='/terms'?row.documents.slice(0,i):row.documents.slice(i),{headers:{'Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}})
   }
   if(path!=='/receipts'||request.method!=='POST')return reply(404)
   if(request.headers.has('origin') || request.headers.get('content-type')!=='application/json')return reply(415)
   const length=Number(request.headers.get('content-length'))
   if(length<1||length>24000)return reply(413)
   if(!(await env.LIMIT.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'})).success)return reply(429)
   const data=await request.json().catch(()=>null)
   if(!data || data.terms!==true || data.privacy!==true || ![env.REVISION,'1.1'].includes(data.revision))return reply(400)
   const {id,name,build}=data
   if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
     || typeof name!=='string'||name.trim()!==name||name.length>240||!/\p{L}/u.test(name)||/[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(name)
     || typeof build!=='string'||!/^\d{1,12}(\.\d{1,6}){0,2}$/.test(build))return reply(400)
   const db=env.DB
   const doc=await db.prepare("SELECT documents,confirmations FROM agreements WHERE id=?").bind(data.revision).first()
   if(!doc||data.documents!==doc.documents||data.confirmations!==doc.confirmations)return reply(422)
   const [,result]=await db.batch([
     db.prepare("INSERT INTO receipts(id,signer,received,build,agreement) VALUES(?,?,strftime('%Y-%m-%dT%H:%M:%SZ','now'),?,?) ON CONFLICT(id) DO NOTHING").bind(id,name,build,data.revision),
     db.prepare("SELECT received FROM receipts WHERE id=? AND signer=? AND build=? AND agreement=?").bind(id,name,build,data.revision)
   ])
   const row=result.results[0]
   return row?reply(200,{id,received:row.received}):reply(409)
 }
}
