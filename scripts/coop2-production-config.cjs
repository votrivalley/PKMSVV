'use strict';
// Build-time pin, never read a directory from query, invite or mutable remote config.
const assert=require('node:assert/strict');
function canonical(value){
 if(typeof value!=='string'||!/^wss:\/\/pkmsvv-coop2-directory\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev\/pair$/.test(value)||new URL(value).href!==value)throw Error('Expected canonical owner-approved Worker WSS /pair');
 return value;
}
function readPin(env=process.env){
 const raw=env.PKMSVV_COOP2_DIRECTORY_URL,approved=env.PKMSVV_COOP2_FREE_PLAN_CONFIRMED;
 if(!raw&&!approved)return '';
 if(approved!=='1'||!raw)throw Error('Co-op Wi-Fi code lookup requires explicit Free-plan confirmation and approved URL');
 return canonical(raw);
}
// This function is serialized into the actual game JS bundle. No config fetch.
function runtimePin(endpoint){
 const origins=['https://pkmsvv-web.pages.dev','https://beta.pkmsvv-web.pages.dev','https://localhost',... [37816,37817,37818,37819].map(p=>'http://127.0.0.1:'+p)];
 const allowed=origins.includes(location.origin)&&['/','/index.html','/game/','/game/index.html','/ai/game/','/ai/game/index.html'].includes(location.pathname);
 const args=new URLSearchParams(location.search);
 const single=(key,value)=>args.getAll(key).length===1&&args.get(key)===value;
 const opted=allowed&&single('pkmsvvInternet','1')&&!args.has('pkmsvvOffline');
 const kind=opted&&single('pkmsvvMode','raid')&&!args.has('pkmsvvWifi')?'raid':opted&&single('pkmsvvWifi','1')&&single('pkmsvvPair','3')&&!args.getAll('pkmsvvMode').includes('raid')?'pair':'';
 const webOrigin=origins.slice(0,2).includes(location.origin)?location.origin:origins[0];
 Object.defineProperty(G,'PKMSVVCoop2Internet',{value:Object.freeze({available:allowed,endpoint:allowed?endpoint:'',selected:kind,webOrigin}),writable:false,configurable:false});
}
function bundle(pin){return pin?'('+runtimePin.toString()+')('+JSON.stringify(canonical(pin))+');\n':'';}
function extendPolicy(policy,pin){
 const source=new URL(canonical(pin)).origin;
 let parts=policy.split(';'),idx=parts.findIndex(p=>/^\s*connect-src(?:\s|$)/i.test(p));
 if(idx<0){const def=parts.find(p=>/^\s*default-src(?:\s|$)/i.test(p));if(!def)return policy;idx=parts.length;parts.push(def.replace(/^\s*default-src/i,' connect-src'));}
 const p=parts[idx];if(/(?:^|\s)'none'(?:\s|$)/.test(p))throw Error('Refusing to widen connect-src none');
 if(!p.trim().split(/\s+/).includes(source))parts[idx]=p.trimEnd()+' '+source;
 return parts.join(';');
}
function extendHtml(html,pin){
 if(!pin)return html;
 let count=0;
 const updated=html.replace(/<meta\b[^>]*>/gi,tag=>{
  if(!/\bhttp-equiv\s*=\s*["']Content-Security-Policy["']/i.test(tag))return tag;
  const changed=tag.replace(/(\bcontent\s*=\s*)(["'])([\s\S]*?)\2/i,(_m,a,q,value)=>{count++;return a+q+extendPolicy(value,pin)+q;});
  if(changed===tag&&!/\bcontent\s*=/.test(tag))throw Error('Malformed CSP meta');
  return changed;
 });
 // Do not invent a broader policy for documents with no existing CSP.
 return updated;
}
function extendHeaders(headers,pin){
 if(!pin)return headers;
 return headers.replace(/^([ \t]+Content-Security-Policy:[ \t]*)([^\r\n]*)/gim,(_m,p,v)=>p+extendPolicy(v,pin));
}
module.exports={canonical,readPin,bundle,extendPolicy,extendHtml,extendHeaders};
