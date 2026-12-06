/* ZONE RUSH.IO game server. No npm packages needed: `node server.js` (Node 18+).
   The server runs the whole simulation; browsers only send a steering angle, so speed, territory and knockouts cannot be faked. */
'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const createEngine=require('./shared/engine.js');

const PORT=+process.env.PORT||3000;
const DATA_DIR=process.env.DATA_DIR||path.join(__dirname,'data');
const MATCH=+process.env.MATCH_SECONDS||180,BREAK=+process.env.BREAK_SECONDS||10,MAX=10,RESPAWN=3;
const MAPS=['valley','desert','ocean','snow','neon','space','candy'];
const K=createEngine(); // constants only

/* ---------- profiles (saved to data/profiles.json) ---------- */
const FILE=path.join(DATA_DIR,'profiles.json');
const profiles=new Map(),byToken=new Map();
fs.mkdirSync(DATA_DIR,{recursive:true});
if(fs.existsSync(FILE)){
 try{for(const p of JSON.parse(fs.readFileSync(FILE,'utf8'))){profiles.set(p.id,p);byToken.set(p.hash,p)}}
 catch(e){console.error('Could not read '+FILE+'. Fix or move it before starting.',e.message);process.exit(1)}
}
let saveTimer=null;
function writeProfiles(){saveTimer=null;fs.writeFileSync(FILE+'.tmp',JSON.stringify([...profiles.values()]));fs.renameSync(FILE+'.tmp',FILE)}
function save(){if(!saveTimer)saveTimer=setTimeout(writeProfiles,500)}
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function newCode(taken){for(let i=0;i<1000;i++){const c='ZR-'+crypto.randomInt(10000,100000);if(!taken.has(c))return c}throw new Error('No free codes')}
const cleanName=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g,'').replace(/\s+/g,' ').trim().slice(0,16):'';
const online=new Map(); // profile id -> open connections
const publicProfile=p=>({id:p.id,name:p.name,best:p.best,kills:p.kills,matches:p.matches,joined:p.created,online:(online.get(p.id)||0)>0});

/* ---------- minimal WebSocket (RFC 6455) ---------- */
function frame(op,data){
 const n=data.length;let h;
 if(n<126)h=Buffer.from([128|op,n]);
 else if(n<65536){h=Buffer.alloc(4);h[0]=128|op;h[1]=126;h.writeUInt16BE(n,2)}
 else{h=Buffer.alloc(10);h[0]=128|op;h[1]=127;h.writeBigUInt64BE(BigInt(n),2)}
 return Buffer.concat([h,data]);
}
function accept(req,socket){
 const key=req.headers['sec-websocket-key'];
 if(req.url.split('?')[0]!=='/ws'||!key){socket.destroy();return}
 socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+
  crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');
 socket.setNoDelay(true);
 const fwd=String(req.headers['x-forwarded-for']||'').split(',').pop().trim();
 const c={socket,ip:fwd||socket.remoteAddress,alive:true,profile:null,room:null,member:null,msgs:0,chats:[],closed:false,
  send(obj){c.raw(typeof obj==='string'?obj:JSON.stringify(obj))},
  raw(text){if(c.closed)return;if(socket.writableLength>2e6){c.close();return}socket.write(frame(1,Buffer.from(text)))},
  close(){if(c.closed)return;c.closed=true;socket.destroy();drop(c)}};
 clients.add(c);
 let buf=Buffer.alloc(0);
 socket.on('data',d=>{
  buf=Buffer.concat([buf,d]);
  while(!c.closed&&buf.length>=2){
   const fin=buf[0]&128,op=buf[0]&15,masked=buf[1]&128;let n=buf[1]&127,at=2;
   if(n===126){if(buf.length<4)return;n=buf.readUInt16BE(2);at=4}else if(n===127){c.close();return}
   if(!masked||!fin||n>2048){c.close();return} // game messages are tiny; anything else is refused
   if(buf.length<at+4+n)return;
   const mask=buf.subarray(at,at+4),data=Buffer.from(buf.subarray(at+4,at+4+n));
   for(let i=0;i<n;i++)data[i]^=mask[i&3];
   buf=buf.subarray(at+4+n);
   if(op===8){c.close();return}
   if(op===9)socket.write(frame(10,data));
   else if(op===10)c.alive=true;
   else if(op===1){
    if(++c.msgs>90){c.close();return}
    c.alive=true;
    let m;try{m=JSON.parse(data.toString('utf8'))}catch{continue}
    if(m&&typeof m.t==='string'&&Object.hasOwn(handlers,m.t)){
     if(!c.profile&&m.t!=='hello'&&m.t!=='register')continue;
     try{handlers[m.t](c,m)}catch(e){console.error(e)}
    }
   }
  }
 });
 socket.on('close',()=>c.close());socket.on('error',()=>c.close());
}
const clients=new Set();
setInterval(()=>{for(const c of clients)c.msgs=0},1000);
setInterval(()=>{for(const c of clients){if(!c.alive){c.close();continue}c.alive=false;if(!c.closed)c.socket.write(frame(9,Buffer.alloc(0)))}},20000);
function drop(c){leave(c);clients.delete(c);if(c.profile)online.set(c.profile.id,Math.max(0,(online.get(c.profile.id)||1)-1))}
const fail=(c,msg)=>c.send({t:'error',msg});

/* ---------- rooms ---------- */
const rooms=new Map();
function look(m){const l=m&&m.look||{};return{color:/^#[0-9a-f]{6}$/i.test(l.color)?l.color.toLowerCase():K.PALETTE[0],skin:K.SKINS.includes(l.skin)?l.skin:'classic'}}
function makeRoom(isPublic,map){
 const room={code:newCode(rooms),public:isPublic,map:MAPS.includes(map)?map:MAPS[crypto.randomInt(MAPS.length)],members:new Set(),owner:null,state:'lobby',chat:[],left:0,tick:0,engine:null,dirty:new Set(),events:[]};
 rooms.set(room.code,room);return room;
}
const roomInfo=r=>({t:'room',code:r.code,public:r.public,state:r.state,map:r.map,max:MAX,members:[...r.members].map(m=>({key:m.key,id:m.c.profile.id,name:m.c.profile.name,color:m.color,skin:m.skin,ready:m.ready,owner:r.owner===m,slot:m.slot}))});
function broadcast(r,obj){const s=JSON.stringify(obj);for(const m of r.members)m.c.raw(s)}
function announce(r){const info=roomInfo(r);for(const m of r.members)m.c.send({...info,you:m.key})}
let memberKey=0;
function freeColor(r,want,self){
 const used=new Set([...r.members].filter(m=>m!==self).map(m=>m.color));
 return used.has(want)?K.PALETTE.find(c=>!used.has(c))||want:want;
}
function join(c,r,m){
 if(c.room===r){announce(r);return}
 if(r.members.size>=MAX){fail(c,'That room is full.');return}
 leave(c);
 const l=look(m);
 const member={key:++memberKey,c,skin:l.skin,color:null,ready:false,slot:-1};
 member.color=freeColor(r,l.color,member);
 if(r.state==='playing')flush(r);
 r.members.add(member);c.room=r;c.member=member;
 if(!r.public&&!r.owner)r.owner=member;
 if(r.state==='playing')enter(r,member);
 announce(r);
 c.send({t:'history',list:r.chat});
 if(r.state==='playing'){broadcast(r,{t:'roster',roster:roster(r)});c.send(full(r,member))}
 system(r,c.profile.name+' joined');
}
function leave(c){
 const r=c.room,m=c.member;if(!r||!m)return;
 if(r.state==='playing'&&m.slot>=0){
  const p=r.engine.players[m.slot];record(c,p);
  r.engine.die(p,null,'left');flush(r);p.gone=true;
 }
 r.members.delete(m);c.room=c.member=null;
 if(!r.members.size){rooms.delete(r.code);return}
 if(r.owner===m){r.owner=r.members.values().next().value;r.owner.ready=false;system(r,r.owner.c.profile.name+' is now the room owner')}
 system(r,c.profile.name+' left');
 announce(r);
 if(r.state==='playing')broadcast(r,{t:'roster',roster:roster(r)});
}
function say(r,msg){r.chat.push(msg);if(r.chat.length>60)r.chat.shift();broadcast(r,{t:'chat',m:msg})}
const system=(r,text)=>say(r,{sys:true,text,at:Date.now()});

/* ---------- matches ---------- */
function startMatch(r){
 r.dirty=new Set();r.events=[];r.tick=0;r.left=MATCH;r.state='playing';
 const E=r.engine=createEngine({
  onOwner:c=>r.dirty.add(c),
  spawned:p=>r.events.push(['spawn',p.id-1]),
  died:(p,k,why)=>{p.deadAt=E.time;r.events.push(['die',p.id-1,k?k.id-1:-1,why])},
  captured:(p,gained)=>r.events.push(['cap',p.id-1,gained]),
  trapped:p=>r.events.push(['trap',p.id-1])
 });
 for(const m of r.members)m.slot=-1;
 for(const m of r.members)enter(r,m);
 r.dirty.clear();r.events=[];for(const p of E.players)p.low=p.trail.length;
 announce(r);
 for(const m of r.members)m.c.send(full(r,m));
}
function enter(r,m){
 const E=r.engine;let i=E.players.findIndex(p=>p.gone);if(i<0)i=E.players.length;
 const p=E.makePlayer(i+1,m.c.profile.name,m.color,m.skin,null);p.profileId=m.c.profile.id;p.record=0;
 E.players[i]=p;m.slot=i;E.spawn(p);
}
const roster=r=>[...r.members].filter(m=>m.slot>=0).map(m=>({slot:m.slot,id:m.c.profile.id,name:m.c.profile.name,color:m.color,skin:m.skin}));
const r1=v=>Math.round(v*10)/10;
const flat=(trail,from)=>{const out=[];for(let i=from;i<trail.length;i++)out.push(r1(trail[i].x),r1(trail[i].y));return out};
const state=(p,keep)=>[p.id-1,r1(p.x),r1(p.y),Math.round(p.a*1000)/1000,p.alive?1:0,r1(p.rewind?0:p.v),p.kills,keep,flat(p.trail,keep)];
function full(r,m){
 const E=r.engine,rle=[];
 for(let i=0;i<E.TOTAL;){const v=E.owner[i];let j=i+1;while(j<E.TOTAL&&E.owner[j]===v)j++;rle.push(j-i,v);i=j}
 return{t:'full',map:r.map,you:m.slot,time:E.time,left:r.left,roster:roster(r),owner:rle,p:E.players.filter(p=>!p.gone).map(p=>state(p,0))};
}
function flush(r){
 const E=r.engine;if(!E)return;
 const cells=[...r.dirty].sort((a,b)=>a-b),o=[];
 for(let i=0;i<cells.length;){const s=cells[i],v=E.owner[s];let n=1;while(i+n<cells.length&&cells[i+n]===s+n&&E.owner[s+n]===v)n++;o.push(s,n,v);i+=n}
 const p=[];for(const q of E.players){if(q.gone)continue;p.push(state(q,Math.min(q.low,q.trail.length)));q.low=q.trail.length}
 broadcast(r,{t:'s',time:r1(E.time*10)/10,left:Math.max(0,r1(r.left)),p,o,e:r.events});
 r.dirty.clear();r.events=[];
}
function record(c,p){
 const prof=c.profile;p.peak=Math.max(p.peak,p.alive?c.room.engine.pct(p):0);p.record=Math.max(p.record,p.peak);
 prof.matches++;prof.best=Math.max(prof.best,Math.round(p.record*100)/100);prof.kills+=(p.total||0)+p.kills;save();
}
function finish(r){
 flush(r);
 const E=r.engine,rows=[];
 for(const m of r.members){const p=E.players[m.slot];record(m.c,p);
  rows.push({key:m.key,id:m.c.profile.id,name:p.name,color:p.color,score:Math.round((p.alive?E.pct(p):0)*100)/100,peak:Math.round(p.record*100)/100,kills:(p.total||0)+p.kills})}
 rows.sort((a,b)=>b.score-a.score||b.peak-a.peak||b.kills-a.kills);
 r.state='results';r.left=BREAK;r.engine=null;
 for(const m of r.members){m.ready=false;m.slot=-1}
 for(const m of r.members)m.c.send({t:'over',rows,you:m.key,public:r.public,next:BREAK});
 announce(r);
}
let last=process.hrtime.bigint(),acc=0;
setInterval(()=>{
 const now=process.hrtime.bigint();acc+=Math.min(.25,Number(now-last)/1e9);last=now;
 while(acc>=K.STEP){acc-=K.STEP;
  for(const r of rooms.values()){
   if(r.state==='playing'){
    r.engine.update(K.STEP);r.left-=K.STEP;
    for(const p of r.engine.players)if(p.alive&&!p.gone)p.record=Math.max(p.record,p.peak);
    if(++r.tick%3===0)flush(r);
    if(r.left<=0)finish(r);
   }else if(r.state==='results'){
    if((r.left-=K.STEP)<=0){if(r.public)startMatch(r);else{r.state='lobby';announce(r)}}
   }
  }
 }
},1000/60);

/* ---------- messages from players ---------- */
const registrations=new Map();
setInterval(()=>registrations.clear(),3600e3);
function signIn(c,p,token){
 if(c.profile)return;c.profile=p;online.set(p.id,(online.get(p.id)||0)+1);
 c.send({t:'welcome',profile:publicProfile(p),token});
}
const handlers={
 hello(c,m){const p=typeof m.token==='string'&&byToken.get(sha(m.token));if(p)signIn(c,p,m.token);else c.send({t:'needName'})},
 register(c,m){
  if(c.profile)return;const name=cleanName(m.name);
  if(name.length<2){fail(c,'Usernames need 2 to 16 characters.');return}
  const n=(registrations.get(c.ip)||0)+1;if(n>30){fail(c,'Too many new profiles from this network. Try again later.');return}registrations.set(c.ip,n);
  const token=crypto.randomBytes(24).toString('hex');
  const p={id:newCode(profiles),name,hash:sha(token),created:Date.now(),best:0,kills:0,matches:0};
  profiles.set(p.id,p);byToken.set(p.hash,p);save();signIn(c,p,token);
 },
 rename(c,m){const name=cleanName(m.name);if(name.length<2){fail(c,'Usernames need 2 to 16 characters.');return}
  if(c.room){fail(c,'Leave the room before changing your name.');return}
  c.profile.name=name;save();c.send({t:'welcome',profile:publicProfile(c.profile)})},
 me(c){c.send({t:'welcome',profile:publicProfile(c.profile)})},
 search(c,m){
  const q=cleanName(m.q).toLowerCase();const list=[];
  if(q.length>=2){const exact=profiles.get(q.toUpperCase());
   if(exact)list.push(publicProfile(exact));
   else for(const p of profiles.values()){if(p.name.toLowerCase().includes(q)||p.id.toLowerCase().includes(q)){list.push(publicProfile(p));if(list.length>=12)break}}}
  c.send({t:'found',q:String(m.q).slice(0,32),list});
 },
 quick(c,m){
  let r=[...rooms.values()].filter(x=>x.public&&x.members.size<MAX).sort((a,b)=>b.members.size-a.members.size)[0];
  const fresh=!r;if(fresh)r=makeRoom(true);
  join(c,r,m);if(fresh)startMatch(r);
 },
 create(c,m){leave(c);join(c,makeRoom(false,m.map),m)},
 join(c,m){
  const code=String(m.code||'').trim().toUpperCase().replace(/^(ZR)?-?/,'ZR-');
  const r=rooms.get(code);if(!r){c.send({t:'error',msg:'No room with code '+code.slice(0,12)+'. Check the code with your friend.',noRoom:true});return}
  join(c,r,m);
 },
 leave(c){leave(c);c.send({t:'left'})},
 ready(c,m){const r=c.room;if(!r||r.state!=='lobby')return;c.member.ready=!!m.v;announce(r)},
 map(c,m){const r=c.room;if(!r||r.owner!==c.member||r.state!=='lobby'||!MAPS.includes(m.v))return;r.map=m.v;announce(r)},
 start(c){const r=c.room;if(!r||r.public||r.state!=='lobby')return;
  if(r.owner!==c.member){fail(c,'Only the room owner can start.');return}
  if([...r.members].some(x=>x!==r.owner&&!x.ready)){fail(c,'Everyone needs to be ready first.');return}
  startMatch(r)},
 in(c,m){const r=c.room;if(!r||r.state!=='playing'||!Number.isFinite(m.a))return;const p=r.engine.players[c.member.slot];if(p&&p.alive)p.want=r.engine.wrap(Math.max(-10,Math.min(10,m.a)))},
 respawn(c){const r=c.room;if(!r||r.state!=='playing')return;const E=r.engine,p=E.players[c.member.slot];
  if(!p||p.alive||E.time-p.deadAt<RESPAWN)return;
  p.record=Math.max(p.record,p.peak);p.total=(p.total||0)+p.kills;E.spawn(p)},
 chat(c,m){
  const r=c.room;if(!r||typeof m.text!=='string')return;
  const text=m.text.replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g,' ').trim().slice(0,200);if(!text)return;
  const now=Date.now();c.chats=c.chats.filter(t=>now-t<5000);if(c.chats.length>=5){fail(c,'Slow down a little before sending more messages.');return}c.chats.push(now);
  say(r,{key:c.member.key,id:c.profile.id,name:c.profile.name,color:c.member.color,text,at:now});
 }
};

/* ---------- web server ---------- */
const server=http.createServer((req,res)=>{
 const url=req.url.split('?')[0];
 if(url==='/health'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({zr:true,players:clients.size,rooms:rooms.size}));return}
 if(url==='/'||url==='/index.html'){
  fs.readFile(path.join(__dirname,'public','index.html'),(e,d)=>{if(e){res.writeHead(500);res.end('Run "npm run build" first.');return}res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff'});res.end(d)});return}
 res.writeHead(404);res.end('Not found');
});
server.on('upgrade',accept);
server.listen(PORT,()=>{
 console.log('ZONE RUSH.IO is running:  http://localhost:'+PORT);
 for(const list of Object.values(require('os').networkInterfaces()))for(const a of list)if(a.family==='IPv4'&&!a.internal)console.log('Same Wi-Fi friends:       http://'+a.address+':'+PORT);
});
for(const s of['SIGINT','SIGTERM'])process.on(s,()=>{if(saveTimer){clearTimeout(saveTimer);writeProfiles()}process.exit(0)});
