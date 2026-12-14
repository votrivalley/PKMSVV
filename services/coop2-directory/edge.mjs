// Public-facing boundary. Origin is a browser restriction, NOT identity.
// Electron uses exactly these four loopback ports (desktop/lan-main.cjs).
// Browser Origin is an allowlist defense, not a secret or user identity.
const ORIGINS=new Set(['https://pkmsvv-web.pages.dev','https://beta.pkmsvv-web.pages.dev','https://localhost',...[37816,37817,37818,37819].map(port=>'http://127.0.0.1:'+port)]);
export function checkRequest(request,env){
 const url=new URL(request.url);
 if(env.PAIR_ENABLED!=='1')return 503;
 if(url.protocol!=='https:'||url.pathname!=='/pair'||url.search||url.hash||request.method!=='GET')return 404;
 if(request.headers.get('upgrade')?.toLowerCase()!=='websocket')return 426;
 const origin=request.headers.get('origin');
 if(!ORIGINS.has(origin))return 403;
 const ip=request.headers.get('cf-connecting-ip');
 if(!ip||ip.length>64||!/^[0-9a-f:.]+$/i.test(ip))return 403;
 if(typeof env.PAIR_IP_HMAC!=='string'||env.PAIR_IP_HMAC.length<32)return 503;
 return 101;
}
export async function ipKey(ip,secret){
 const enc=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(ip)));
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
