'use strict';
// Owner-consented, server-only, copy-once Online Beta migration. Not a live endpoint.
const LEGACY="pkmsvv-b84d2";
function fail(code){throw Object.assign(new Error(code),{code});}

function map(x){return !!x&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);}

function jsonCopy(value,depth=0){
 if(depth>18)fail('MIGRATION_SAVE_DEPTH');
 if(value===null||typeof value==='string'||typeof value==='boolean')return value;
 if(typeof value==='number'&&Number.isFinite(value))return value;
 if(Array.isArray(value))return value.map(v=>jsonCopy(v,depth+1));
 if(!map(value))fail('MIGRATION_INVALID_SAVE_VALUE');
 const result={};
 for(const [k,v] of Object.entries(value)){
  if(['__proto__','constructor','prototype'].includes(k))fail('MIGRATION_UNSAFE_KEY');
  result[k]=jsonCopy(v,depth+1);
 }
 return result;
}

function validateProject(source,target,expected){
 if(source!==LEGACY||target!==expected||typeof target!=='string'||!/^pkmsvv-[a-z0-9-]{1,22}[a-z0-9]$/.test(target)||target===LEGACY||/offline|pokesurvivor|jpter78/i.test(target))fail('MIGRATION_PROJECT_BOUNDARY');
}

function validUid(uid){return typeof uid==='string'&&uid.length>0&&uid.length<=128&&!uid.includes('/')&&uid!=='.'&&uid!=='..';}

function verifyIdentity(source,target){
 if(!source||!target||!validUid(source.uid)||!validUid(target.uid)||typeof source.googleId!=='string'||!source.googleId||source.googleId!==target.googleId)fail('MIGRATION_GOOGLE_ACCOUNT_MISMATCH');
}

function planLegacySave(document){
 if(!map(document)||!map(document.save)||!Number.isSafeInteger(document.v)||document.v<0||typeof document.ban!=='undefined'&&typeof document.ban!=='boolean')fail('MIGRATION_BAD_LEGACY_DOCUMENT');
 const allowed=new Set(['save','v','updatedAt','ban','sus']);
 if(Object.keys(document).some(k=>!allowed.has(k)))fail('MIGRATION_UNKNOWN_DOCUMENT_SCHEMA');
 const save=jsonCopy(document.save);
 // Fail closed instead of silently cleaning or inventing currency/ownership.
 const count=n=>Number.isSafeInteger(n)&&n>=0;
 if(Object.hasOwn(save,'coins')&&!count(save.coins))fail('MIGRATION_INVALID_COINS');
 if(Object.hasOwn(save,'tickets')&&(!map(save.tickets)||['t1','t10'].some(k=>Object.hasOwn(save.tickets,k)&&!count(save.tickets[k]))))fail('MIGRATION_INVALID_TICKETS');
 for(const key of ['owned','shiny','bag','pupg','ptm','pstart','stats','ach','pkmsvvChapterPurpleRewards'])if(Object.hasOwn(save,key)&&!map(save[key]))fail('MIGRATION_INVALID_FIELD_'+key);
 // Retain original game version/receipt ledgers. Runtime migration must be
 // verified separately; never award Pikachu, tickets, ranks or new features here.
 delete save._webSession;
 // A conservative preflight cap, not a claim of exact Firestore encoded size.
 let bytes=0;
 for(const ch of JSON.stringify(save)){const cp=ch.codePointAt(0);bytes+=cp<=0x7f?1:cp<=0x7ff?2:cp<=0xffff?3:4;}
 if(bytes>850000)fail('MIGRATION_SAVE_TOO_LARGE');
 const destination={save,v:document.v};
 if(Object.hasOwn(document,'ban'))destination.ban=document.ban;
 if(Object.hasOwn(document,'sus'))destination.sus=jsonCopy(document.sus);
 return destination;
}

async function verifiedGoogle(app,token){
 if(typeof token!=='string'||!token)fail('MIGRATION_AUTH_REQUIRED');
 const auth=app.auth(),claims=await auth.verifyIdToken(token,true);
 if(!claims||claims.aud!==app.options.projectId||claims.firebase?.sign_in_provider!=='google.com'||!validUid(claims.uid))fail('MIGRATION_GOOGLE_SIGNIN_REQUIRED');
 const rec=await auth.getUser(claims.uid);
 const linked=rec.providerData?.filter(p=>p.providerId==='google.com')||[];
 const subjects=claims.firebase?.identities?.['google.com'];
 if(rec.uid!==claims.uid||rec.disabled||linked.length!==1||typeof linked[0].uid!=='string'||!Array.isArray(subjects)||!subjects.includes(linked[0].uid))fail('MIGRATION_GOOGLE_IDENTITY_UNVERIFIED');
 return {uid:rec.uid,googleId:linked[0].uid};
}

async function migrateLegacyOnline({sourceApp,targetApp,expectedTargetProject,sourceIdToken,targetIdToken,consent=false,writeEnabled=false,serverTimestamp}){
 // Server-side only. Applications and expected project are supplied by trusted
 // deployment configuration, NEVER by a browser request. No public route here.
 validateProject(sourceApp?.options?.projectId,targetApp?.options?.projectId,expectedTargetProject);
 const [source,target]=await Promise.all([verifiedGoogle(sourceApp,sourceIdToken),verifiedGoogle(targetApp,targetIdToken)]);
 verifyIdentity(source,target);
 // A read-only source principal is mandatory in deployment. This function
 // only calls get() on legacy Firestore and does not alter the old Auth user.
 const sourceSnapshot=await sourceApp.firestore().collection('saves').doc(source.uid).get();
 if(!sourceSnapshot.exists)fail('MIGRATION_LEGACY_SAVE_NOT_FOUND');
 const original=sourceSnapshot.data(),destination=planLegacySave(original);
 const db=targetApp.firestore();
 const saveRef=db.collection('saves').doc(target.uid);
 const markerRef=db.collection('onlineBetaMigrations').doc(target.uid);
 const claimRef=db.collection('onlineBetaMigrationSources').doc(source.uid);
 const backupRef=db.collection('onlineBetaLegacyBackups').doc(target.uid);
 // No writes in preview, no implicit consent, no save payload returned.
 if(!consent||!writeEnabled)return {status:'dry-run',sourceVersion:original.v,owned:Object.keys(destination.save.owned||{}).length,shiny:Object.keys(destination.save.shiny||{}).length};
 if(typeof serverTimestamp!=='function')fail('MIGRATION_TIMESTAMP_REQUIRED');
 return db.runTransaction(async tx=>{
  const [existing,marker,claim,backup]=await Promise.all([tx.get(saveRef),tx.get(markerRef),tx.get(claimRef),tx.get(backupRef)]);
  if(marker.exists||claim.exists||backup.exists){
   if(existing.exists&&marker.exists&&claim.exists&&backup.exists&&marker.data().sourceUid===source.uid&&marker.data().targetUid===target.uid&&claim.data().targetUid===target.uid)return {status:'already-migrated'};
   fail('MIGRATION_RECEIPT_CONFLICT');
  }
  if(existing.exists)fail('MIGRATION_DESTINATION_NOT_EMPTY');
  const at=serverTimestamp();
  // All four creates commit atomically, never overwrite or merge. The
  // backup is the original source document including its old metadata.
  tx.create(backupRef,original);
  tx.create(saveRef,{...destination,updatedAt:at});
  tx.create(markerRef,{schema:1,sourceProject:LEGACY,sourceUid:source.uid,targetUid:target.uid,sourceVersion:original.v,at});
  tx.create(claimRef,{schema:1,targetUid:target.uid,at});
  return {status:'migrated'};
 });
}
module.exports={planLegacySave,migrateLegacyOnline,validateProject};
