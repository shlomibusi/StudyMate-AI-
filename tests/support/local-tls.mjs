// Ephemeral localhost-only certificate for isolated browser tests.
// No key is stored in Git or reused; never use this certificate in production.
import {generateKeyPairSync,randomBytes,sign,X509Certificate} from 'node:crypto';
const bytes=(hex)=>Buffer.from(hex,'hex');
function der(tag,...values){
 const body=Buffer.concat(values);
 const length=body.length<128?Buffer.of(body.length):(()=>{const hex=body.length.toString(16);const b=Buffer.from(hex.length%2?'0'+hex:hex,'hex');return Buffer.concat([Buffer.of(0x80|b.length),b])})();
 return Buffer.concat([Buffer.of(tag),length,body]);
}
const seq=(...v)=>der(0x30,...v);
const oid=(hex)=>der(0x06,bytes(hex));
const algorithm=seq(oid('2a864886f70d01010b'),der(0x05)); // SHA-256 with RSA
const name=seq(der(0x31,seq(oid('550403'),der(0x0c,Buffer.from('localhost')))));
const utc=(date)=>der(0x17,Buffer.from(date.toISOString().replace(/[-:T]/g,'').slice(2,14)+'Z'));
const pem=(name,data)=>'-----BEGIN '+name+'-----\n'+data.toString('base64').match(/.{1,64}/g).join('\n')+'\n-----END '+name+'-----\n';
export function createLocalTls(){
 const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const now=Date.now();
 const serial=randomBytes(16);serial[0]=(serial[0]&0x7f)||1;
 const san=seq(der(0x82,Buffer.from('localhost')));
 const extension=seq(oid('551d11'),der(0x04,san)); // subjectAltName
 const tbs=seq(der(0xa0,der(0x02,Buffer.of(2))),der(0x02,serial),algorithm,name,
  seq(utc(new Date(now-3600000)),utc(new Date(now+86400000))),name,
  publicKey.export({type:'spki',format:'der'}),der(0xa3,seq(extension)));
 const certificate=seq(tbs,algorithm,der(0x03,Buffer.of(0),sign('sha256',tbs,privateKey)));
 const parsed=new X509Certificate(certificate);
 if(parsed.checkHost('localhost')!=='localhost'||!parsed.verify(publicKey))throw Error('Invalid ephemeral test certificate');
 return {key:privateKey.export({type:'pkcs8',format:'pem'}),cert:pem('CERTIFICATE',certificate)};
}
