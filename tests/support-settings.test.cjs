'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../src/pkmsvv-support-settings.js');
const makeField=()=>({value:S.ACCOUNT.number,focus(){},select(){},setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;}});
test('creator-support copy preserves the leading zero and does not call legacy clipboard on success',async()=>{
 assert.equal(S.ACCOUNT.bank,'Vietcombank');assert.equal(S.ACCOUNT.holder,'Le Ngoc Hung');assert.equal(S.ACCOUNT.number,'0161000887445');
 assert.equal(S.locale('vi').tab,'Ủng hộ');assert.equal(S.locale('en').tab,'Support');
 let text=null;
 assert.equal(await S.copyAccountNumber({clipboard:{async writeText(v){text=v;}},doc:{execCommand(){throw Error('unexpected');}}}),'copied');
 assert.equal(text,S.ACCOUNT.number);
});
test('LAN or denied modern clipboard falls back to actual legacy copy, otherwise offers manual selection',async()=>{
 const field=makeField();let cmd;
 const deny={async writeText(){throw Error('permission');}};
 assert.equal(await S.copyAccountNumber({clipboard:deny,field,doc:{execCommand(v){cmd=v;return true;}}}),'copied');
 assert.equal(cmd,'copy');assert.equal(field.selectionStart,0);assert.equal(field.selectionEnd,S.ACCOUNT.number.length);
 assert.equal(await S.copyAccountNumber({field,doc:{execCommand(){return false;}}}),'manual');
 assert.equal(await S.copyAccountNumber({field,doc:{execCommand(){throw Error('not supported');}}}),'manual');
 assert.equal(await S.copyAccountNumber({field:{value:'invalid'}}),'unavailable');
});
