'use strict';
module.exports=function release(env){
 if(env.PKMSVV_V4_RELEASE!=='1')return false;
 if(env.PKMSVV_V4_PREVIEW==='1'||env.PKMSVV_LAN_BUILD!=='1'||env.PKMSVV_DECEMBER_INTEGRATED!=='1'||
    (env.GITHUB_REF&&!['refs/heads/fix/raid-ai-lobby-20261204','refs/heads/develop/post-4.2-20261221'].includes(env.GITHUB_REF))||
    require('./verify-android-signing.cjs').currentReleaseCode()!==4002003)throw Error('Invalid V4 distribution configuration');
 return true;
};
