const HOSTS = new Set(['www.saeonnuri.com', 'saeonnuri.com', 'saeonnuri-realestate.pages.dev']);
const enc = new TextEncoder();
const reply = (data, status = 200) => Response.json(data, {status, headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
export async function digest(s) { return hex(await crypto.subtle.digest('SHA-256',enc.encode(s))); }
export async function signature(secret, date, salt) {
  const key = await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',key,enc.encode(date+salt)));
}
export const SCHEMA = `CREATE TABLE IF NOT EXISTS inquiries (
 id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, payload_hash TEXT NOT NULL,
 ip_hash TEXT NOT NULL, purpose TEXT NOT NULL, property TEXT NOT NULL,
 transaction_type TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL,
 location TEXT NOT NULL, area TEXT NOT NULL, price TEXT NOT NULL, rent TEXT NOT NULL,
 case_number TEXT NOT NULL, message TEXT NOT NULL, consent_version TEXT NOT NULL,
 customer_sms TEXT NOT NULL DEFAULT 'pending', admin_sms TEXT NOT NULL DEFAULT 'pending',
 sms_detail TEXT NOT NULL DEFAULT '', consultation_status TEXT NOT NULL DEFAULT 'new'
)`;
async function init(db) {
  await db.prepare(SCHEMA).run();
  await db.prepare('CREATE INDEX IF NOT EXISTS inquiries_created ON inquiries(created_at)').run();
  await db.prepare('CREATE INDEX IF NOT EXISTS inquiries_phone ON inquiries(phone,created_at)').run();
  await db.prepare('CREATE INDEX IF NOT EXISTS inquiries_ip ON inquiries(ip_hash,created_at)').run();
}
export function validate(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw Error('입력 내용을 확인해 주세요.');
  const d = {};
  const lengths = {purpose:30,property:20,transaction:20,name:40,phone:20,location:200,area:20,price:80,rent:80,case:100,listing:100,message:2000};
  for (const [k,max] of Object.entries(lengths)) {
    if (b[k] !== undefined && typeof b[k] !== 'string') throw Error('입력 형식이 올바르지 않습니다.');
    d[k] = (b[k] || '').trim();
    if (d[k].length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(d[k])) throw Error('입력 길이나 문자를 확인해 주세요.');
  }
  for (const k of ['name','location']) if (!d[k]) throw Error('성함과 지역을 입력해 주세요.');
  const enums = {purpose:['매도','매수','임대','임차','내 매물 등록','원하는 매물 찾기','경매 상담','공매 상담'],property:['아파트','공장','토지','상가','창고','전원주택','빌라','오피스텔','기타'],transaction:['매매','임대','월세','전세','경매','공매']};
  for (const k of Object.keys(enums)) if (!enums[k].includes(d[k])) throw Error('접수 목적, 부동산 종류와 거래 종류를 선택해 주세요.');
  d.phone = d.phone.replace(/[\s-]/g,'');
  if (!/^010\d{8}$/.test(d.phone)) throw Error('010으로 시작하는 휴대폰 번호 11자리를 입력해 주세요.');
  if (d.area && (!/^\d+(\.\d{1,2})?$/.test(d.area) || Number(d.area) <= 0 || Number(d.area) > 1e10)) throw Error('면적을 올바르게 입력하거나 비워 주세요.');
  if (b.consent !== true) throw Error('개인정보 수집 및 이용에 동의해 주세요.');
  if (typeof b.requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.requestId)) throw Error('화면을 새로고침한 뒤 다시 시도해 주세요.');
  return d;
}
// Atomic INSERT SELECT: concurrent requests cannot exceed these limits.
export const INSERT = `INSERT OR IGNORE INTO inquiries
 (id,created_at,payload_hash,ip_hash,purpose,property,transaction_type,name,phone,location,area,price,rent,case_number,message,consent_version)
 SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?
 WHERE (SELECT COUNT(*) FROM inquiries WHERE created_at > ?) < 20
 AND (SELECT COUNT(*) FROM inquiries WHERE ip_hash = ? AND created_at > ?) < 3
 AND (SELECT COUNT(*) FROM inquiries WHERE phone = ? AND created_at > ?) < 3`;
function receipt(row) {
  return reply({ok:true,receipt:row.id,customerSms:row.customer_sms,
    message:'접수되었습니다. 담당자가 내용을 확인한 뒤 연락드리겠습니다.'});
}
export function redact(s) {
  return String(s || '').replace(/\d{2,3}[-\s]?\d{3,4}[-\s]?\d{4}/g,'[번호]').replace(/\d{6,}/g,'[번호]').replace(/\s+/g,' ').trim().slice(0,240);
}
export async function sendOne(env, to, text, role, id, fetcher = fetch) {
  while (enc.encode(text).length > 1800) text = Array.from(text).slice(0,-1).join('');
  const date = new Date().toISOString(), salt = crypto.randomUUID().replaceAll('-','');
  const sig = await signature(env.SOLAPI_API_SECRET,date,salt);
  try {
    const res = await fetcher('https://api.solapi.com/messages/v4/send-many/detail',{
      method:'POST',signal:AbortSignal.timeout(12000),headers:{'Content-Type':'application/json',
      Authorization:`HMAC-SHA256 apiKey=${env.SOLAPI_API_KEY}, date=${date}, salt=${salt}, signature=${sig}`},
      body:JSON.stringify({messages:[{to,from:env.SOLAPI_SENDER,text,type:'LMS',customFields:{receipt:id,role}}],showMessageList:true})
    });
    const data = await res.json();
    // Keep only the provider's error code/reason (phone numbers masked) so failed sends can be diagnosed.
    if (!res.ok) return {state:res.status >= 500 ? 'unknown':'failed',code:String(data.errorCode || res.status).slice(0,80),detail:redact(data.errorMessage)};
    if (data.failedMessageList?.length) return {state:'failed',code:String(data.failedMessageList[0].statusCode).slice(0,80),detail:redact(data.failedMessageList[0].statusMessage)};
    if (data.groupInfo?.count?.registeredSuccess === 1) return {state:'accepted',groupId:data.groupInfo.groupId || '',messageId:data.messageList?.[0]?.messageId || ''};
    return {state:'unknown',code:'unrecognized_response'};
  } catch { return {state:'unknown',code:'network_or_response_error'}; }
}
async function notify(env,d,id) {
  const brand='(새)온누리부동산공인중개사사무소';
  const customer=`[${brand}]\n부동산 상담이 접수되었습니다.\n접수번호: ${id}\n담당자가 확인 후 연락드리겠습니다.\n문의 055-374-8953~4`;
  // Limit the owner's SMS, keeping the full message in private D1 storage.
  const admin=`[새 접수] ${brand}\n접수번호: ${id}\n${d.purpose} / ${d.property} / ${d.transaction}\n성함: ${d.name}\n연락처: ${d.phone}\n지역: ${d.location}\n면적: ${d.area ? d.area+'㎡':'미입력'}\n가격/보증금: ${d.price || '-'}\n월세: ${d.rent || '-'}\n사건/물건번호: ${d.case || '-'}\n상담: ${d.message.slice(0,200) || '-'}${d.message.length>200?' (전체 내용은 접수 저장소 확인)':''}`;
  const [c,a] = await Promise.all([sendOne(env,d.phone,customer,'customer',id),sendOne(env,env.ADMIN_PHONE,admin,'admin',id)]);
  await env.DB.prepare('UPDATE inquiries SET customer_sms=?,admin_sms=?,sms_detail=? WHERE id=?').bind(c.state,a.state,JSON.stringify({customer:c,admin:a}),id).run();
  return c.state;
}
const handler = { async fetch(request,env,ctx) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  if (!HOSTS.has(url.hostname)) return reply({error:'허용되지 않은 주소입니다.'},403);
  const required = ['SOLAPI_API_KEY','SOLAPI_API_SECRET','SOLAPI_SENDER','ADMIN_PHONE','TURNSTILE_SITE_KEY','TURNSTILE_SECRET_KEY'];
  const missing = required.filter(k=>typeof env[k]!=='string' || !env[k].trim());
  if (!env.DB || typeof env.DB.prepare !== 'function') missing.push('DB');
  const invalid = [];
  if (!missing.includes('SOLAPI_SENDER') && !/^0\d{8,10}$/.test(env.SOLAPI_SENDER)) invalid.push('SOLAPI_SENDER');
  if (!missing.includes('ADMIN_PHONE') && !/^010\d{8}$/.test(env.ADMIN_PHONE)) invalid.push('ADMIN_PHONE');
  const ready = missing.length === 0 && invalid.length === 0;
  if (url.pathname === '/api/intake-config' && request.method === 'GET') {
    return reply({ready,siteKey:ready?env.TURNSTILE_SITE_KEY:'',build:'intake-github-1',missing,invalid});
  }
  if (url.pathname !== '/api/intake') return reply({error:'찾을 수 없습니다.'},404);
  if (request.method !== 'POST') return reply({error:'POST 요청이 필요합니다.'},405);
  if (![url.origin,'https://unemom0815-ops.github.io'].includes(request.headers.get('Origin'))) return reply({error:'홈페이지에서 접수해 주세요.'},403);
  if (!ready) return reply({error:'온라인 접수 준비 중입니다. 전화로 문의해 주세요.'},503);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply({error:'입력 형식 오류입니다.'},415);
  let b,d;
  try {
    const reader=request.body.getReader(); let size=0,chunks=[];
    while (true) {const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16000){await reader.cancel();return reply({error:'입력 내용이 너무 깁니다.'},413);}chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
    b=JSON.parse(new TextDecoder().decode(bytes));d=validate(b);
  } catch(e) { return reply({error:e instanceof SyntaxError?'입력 형식 오류입니다.':e.message},400); }
  if (b.website) return reply({error:'접수 요청을 확인할 수 없습니다.'},400);
  if(d.listing) d.message='매물번호: '+d.listing+'\n'+d.message;
  const hash=await digest(JSON.stringify(d)), id=b.requestId;
  let saved=false;
  try {
    await init(env.DB);
    const existing=await env.DB.prepare('SELECT id,payload_hash,customer_sms FROM inquiries WHERE id=?').bind(id).first();
    if (existing) return existing.payload_hash===hash?receipt(existing):reply({error:'접수번호가 사용되었습니다. 새로고침 후 다시 작성해 주세요.'},409);
    if(typeof b.token!=='string' || b.token.length>2048 || !b.token) return reply({error:'보안 확인을 완료해 주세요.'},400);
    const verification=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:b.token,remoteip:request.headers.get('CF-Connecting-IP') || undefined})
    });
    const check=await verification.json();
    if(!verification.ok || !check.success || check.hostname!==new URL(request.headers.get('Origin')).hostname || check.action!=='intake') return reply({error:'보안 확인이 만료되었거나 실패했습니다. 다시 확인해 주세요.'},400);
    const now=Date.now(), ip=await digest(env.TURNSTILE_SECRET_KEY+':'+(request.headers.get('CF-Connecting-IP') || 'unknown'));
    await env.DB.prepare('DELETE FROM inquiries WHERE created_at < ?').bind(now-365*86400000).run();
    const result=await env.DB.prepare(INSERT).bind(id,now,hash,ip,d.purpose,d.property,d.transaction,d.name,d.phone,d.location,d.area,d.price,d.rent,d.case,d.message,'2026-12-06',now-86400000,ip,now-3600000,d.phone,now-86400000).run();
    if (!result.meta.changes) {
      const race=await env.DB.prepare('SELECT id,payload_hash,customer_sms FROM inquiries WHERE id=?').bind(id).first();
      if(race && race.payload_hash===hash) return receipt(race);
      return reply({error:'접수 횟수 제한에 도달했습니다. 잠시 후 다시 시도하거나 전화로 문의해 주세요.'},429);
    }
    saved=true;
    const work=notify(env,d,id);
    ctx.waitUntil(work.catch(()=>{}));
    const status=await work;
    return receipt({id,customer_sms:status});
  } catch {
    // Never tell a visitor to resubmit a record already saved; do not retry uncertain SMS sends.
    if(saved) return receipt({id,customer_sms:'unknown'});
    return reply({error:'접수 처리 중 연결이 끊겼습니다. 같은 화면에서 다시 시도해 주세요. 계속되면 전화로 문의해 주세요.'},503);
  }
}};

export default {async fetch(request,env,ctx) {
 const origin=request.headers.get('Origin');
 const allowed=origin==='https://unemom0815-ops.github.io';
 if(request.method==='OPTIONS' && new URL(request.url).pathname.startsWith('/api/')) {
  if(!allowed)return reply({error:'허용되지 않은 주소입니다.'},403);
  return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'}});
 }
 const res=await handler.fetch(request,env,ctx);
 if(!allowed)return res;
 const headers=new Headers(res.headers);headers.set('Access-Control-Allow-Origin',origin);headers.set('Vary','Origin');
 return new Response(res.body,{status:res.status,headers});
}};
