'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function helper(){
 const G={};vm.runInNewContext(fs.readFileSync('src/lan/wifi-bus.js','utf8'),{G,window:{},location:{search:''},URLSearchParams});
 return G.PKMSVVWifiPairing;
}
test('Explicit private IPv4 adds a data-channel host candidate without altering the original SDP or fingerprint',()=>{
 const api=helper(),sdp=[
 'v=0','m=application 9 UDP/DTLS/SCTP webrtc-datachannel','a=mid:0','a=fingerprint:sha-256 AA:BB',
 'a=candidate:12345 1 udp 2122260223 demo.local 54321 typ host',
 'a=candidate:23456 1 tcp 1518280447 test.local 9 typ host tcptype active',
 'a=candidate:34567 1 udp 2122260223 192.168.1.8 54320 typ host',
 'a=end-of-candidates',''].join('\r\n'),desc={type:'offer',sdp};
 assert.equal(api.withPeerAddress(desc,''),desc);
 const next=api.withPeerAddress(desc,'192.168.1.20');assert.equal(next.type,'offer');
 assert.equal(desc.sdp,sdp);
 const added=next.sdp.split('\r\n').filter(l=>!sdp.split('\r\n').includes(l));
 assert.deepEqual(added,['a=candidate:L12345 1 udp 2122260223 192.168.1.20 54321 typ host']);
 assert.ok(next.sdp.includes('a=fingerprint:sha-256 AA:BB'));
 for(const bad of ['8.8.8.8','127.0.0.1','169.254.1.2','192.168.0.999','192.168.01.5','192.168.1.1:80','https://192.168.1.20'])assert.throws(()=>api.withPeerAddress(desc,bad));
 assert.equal(api.withPeerAddress({type:'answer',sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=candidate:1 1 udp 1 x.local 1234 typ host\r\n'},'10.0.0.2').sdp.includes('10.0.0.2'),false);
});
