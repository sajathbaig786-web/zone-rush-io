/* Online play: profiles, rooms, chat and mirroring the server's world. */
const MATCHMAKING=['menu','friends','lobby','social','name','offline','custom_'];
const net={ws:null,up:false,server:false,profile:null,room:null,left:0,lastSnap:0,lastIn:0,sentA:null,pending:null,retry:0,
 send(m){if(this.ws&&this.ws.readyState===1)this.ws.send(JSON.stringify(m))},
 connect(){
  if(this.ws&&this.ws.readyState<2)return;
  const ws=this.ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws');
  ws.onopen=()=>{this.up=true;this.leaving=false;this.retry=0;const token=store.get('zr_token',null);if(token)this.send({t:'hello',token});else needName()};
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.t==='left')this.leaving=false;else if(this.leaving&&['room','full','roster','s','over','chat','history'].includes(m.t))return;if(inbox[m.t])inbox[m.t](m)};
  ws.onclose=()=>{
   if(this.ws!==ws)return;this.up=false;
   const code=this.room&&!this.room.public?this.room.code:null,was=!!this.room;
   if(was){leaveLocal();toast('Connection lost. Reconnecting…');this.pending=code?{t:'join',code}:null}
   if(this.profile||this.pending)setTimeout(()=>this.connect(),Math.min(8000,800*2**this.retry++));
  };
 },
 /* run an action once we are connected and signed in */
 need(action){
  if(!this.server){show('offline');return}
  this.pending=action;
  if(this.up&&this.profile)this.flush();else if(this.up)needName();else this.connect();
 },
 flush(){const a=this.pending;this.pending=null;if(!a)return;if(typeof a==='function')a();else this.send({...a,look:{color:cfg.color,skin:cfg.skin}})},
 frame(dt,now){
  const ahead=Math.min(.15,(now-this.lastSnap)/1000),k=1-Math.exp(-dt*20);
  time+=dt;E.time=time;this.left=Math.max(0,this.left-dt);
  for(const p of players){if(p.gone||!p.alive)continue;
   const tx=p.sx+Math.cos(p.sa)*p.v*ahead,ty=p.sy+Math.sin(p.sa)*p.v*ahead;
   if(Math.hypot(tx-p.x,ty-p.y)>130){p.x=tx;p.y=ty;p.a=p.sa}else{p.x+=(tx-p.x)*k;p.y+=(ty-p.y)*k;p.a=wrap(p.a+wrap(p.sa-p.a)*k)}}
  rebuildDirty();
  if(state==='play'&&me&&me.alive&&now-this.lastIn>40&&(this.sentA===null||Math.abs(wrap(me.want-this.sentA))>.015)){this.lastIn=now;this.sentA=me.want;this.send({t:'in',a:Math.round(me.want*1000)/1000})}
 }
};
function rebuildDirty(all){let n=0;for(const p of players)if(!p.gone&&p.dirty&&(all||(time-p.built>.1&&n<3))){rebuild(p);n++}}
function toast(text){const e=$('error');e.textContent=text;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,3800)}
function needName(){show('name')}
function showProfile(){
 const p=net.profile;if(!p)return;
 $('myName').textContent=$('profName').textContent=p.name;$('myId').textContent=p.id;$('copyIdBtn').hidden=false;
 $('profStats').textContent=`${p.id} · Best ${p.best}% · ${p.kills} KOs · ${p.matches} matches`;
}
async function copy(text,btn){
 try{await navigator.clipboard.writeText(text);const old=btn.textContent;btn.textContent='Copied';setTimeout(()=>btn.textContent=old,1300)}
 catch{toast('Copy this: '+text)}
}

/* ----- world mirroring ----- */
function blank(i){const p=E.makePlayer(i+1,'','#999999','classic',null);p.gone=true;return p}
function applyRoster(list){
 const used=new Set();
 for(const r of list){while(players.length<=r.slot)players.push(blank(players.length));used.add(r.slot);
  let p=players[r.slot];if(p.gone||p.pid!==r.id||p.color!==r.color){p=players[r.slot]=E.makePlayer(r.slot+1,r.name,r.color,r.skin,null);p.pid=r.id;p.sx=p.sy=p.sa=0}}
 for(let i=0;i<players.length;i++)if(!used.has(i)&&!players[i].gone)players[i]=blank(i);
 recount();
}
function recount(){for(const p of players){p.area=0;p.box=E.emptyBox();p.dirty=true}
 for(let c=0;c<TOTAL;c++){const o=E.owner[c];if(o&&players[o-1]){const p=players[o-1];p.area++;E.grow(p.box,c%G,(c/G)|0)}}}
function applyState(s,fresh){
 const[slot,x,y,a,alive,v,kills,keep,pts]=s,p=players[slot];if(!p||p.gone)return;
 const born=alive&&(!p.alive||fresh);
 p.sx=x;p.sy=y;p.sa=a;p.v=v;p.kills=kills;p.alive=!!alive;
 if(born){p.x=x;p.y=y;p.a=p.want=a;p.born=time;p.peak=0;if(p===me){p.record=false;net.sentA=null}}
 if(keep<p.trail.length){const old=p.trail.slice(0,keep);E.clearTrail(p);for(const q of old)E.addPoint(p,q.x,q.y)}
 for(let i=0;i<pts.length;i+=2){if(!p.trail.length&&p===me&&!fresh)sfx.leave();E.addPoint(p,pts[i],pts[i+1])}
}

const inbox={
 needName(){store.set('zr_token',null);net.profile=null;needName()},
 welcome(m){if(m.token)store.set('zr_token',m.token);net.profile=m.profile;showProfile();if(state==='name'){show('menu')}net.flush()},
 error(m){toast(m.msg);if(m.noRoom&&!net.room)show('friends')},
 room(m){
  const first=!net.room||net.room.code!==m.code;net.room=m;net.you=m.you;
  if(first){clearChat();history.replaceState(null,'',m.public?location.pathname:'?room='+m.code)}
  const mine=m.members.find(x=>x.key===m.you),owner=mine&&mine.owner;
  $('roomCode').textContent=m.code;
  $('members').innerHTML=m.members.map(x=>`<div class="person"><b style="background:${esc(x.color)}"></b><div>${esc(x.name)}${x.key===m.you?' (you)':''}<small>${esc(x.id)}</small></div>${x.owner?'<span class="pill own">Owner</span>':`<span class="pill${x.ready?' yes':''}">${x.ready?'Ready':'Not ready'}</span>`}</div>`).join('');
  $('mapSelect').value=m.map;$('mapSelect').disabled=!owner;
  const waiting=m.members.filter(x=>!x.owner&&!x.ready).length;
  $('readyBtn').textContent=owner?(waiting?`Waiting for ${waiting} to be ready`:'Start match'):mine&&mine.ready?'Not ready yet':"I'm ready";
  $('readyBtn').disabled=!!(owner&&waiting);
  if(m.state==='results'){$('readyBtn').textContent='Next round starting soon…';$('readyBtn').disabled=true}
  if(m.public&&m.state==='results')$('mapSelect').disabled=true;
  if(m.state!=='playing'&&state!=='results'){if(online)leaveWorld();if(state!=='lobby')show('lobby')}
  else syncChat();
 },
 left(){},
 full(m){
  online=true;E.reset();particles=[];floats=[];flashes=[];me=null;$('feed').textContent='';useMap(m.map);
  time=m.time;E.time=time;net.left=m.left;net.lastSnap=performance.now();net.sentA=null;
  let c=0;for(let i=0;i<m.owner.length;i+=2){E.owner.fill(m.owner[i+1],c,c+m.owner[i]);c+=m.owner[i]}
  applyRoster(m.roster);me=players[m.you];
  for(const s of m.p)applyState(s,true);
  rebuildDirty(true);cam.x=me.x;cam.y=me.y;held.clear();mouse=null;
  document.documentElement.style.setProperty('--me',me.color);show('play');sfx.start();drawHud();feed('Match on! Claim your zone.',me.color);
 },
 roster(m){if(!online)return;const slot=me?players.indexOf(me):-1;applyRoster(m.roster);if(slot>=0)me=players[slot]},
 s(m){
  if(!online||!me)return;
  time=m.time;E.time=time;net.left=m.left;net.lastSnap=performance.now();
  for(const e of m.e)if(e[0]==='die'){const p=players[e[1]];if(p&&p.alive)fxDying(p)}
  const caps=m.e.filter(e=>e[0]==='cap'),gained=caps.map(()=>({cells:[],box:E.emptyBox()}));
  for(let i=0;i<m.o.length;i+=3){const[start,n,id]=[m.o[i],m.o[i+1],m.o[i+2]];
   for(let c=start;c<start+n;c++){if(E.owner[c]===id||(id&&!players[id-1]))continue;E.setOwner(c,id);
    const k=caps.findIndex(e=>e[1]===id-1);if(k>=0){gained[k].cells.push(c);E.grow(gained[k].box,c%G,(c/G)|0)}}}
  for(const s of m.p)applyState(s);
  for(const e of m.e){const p=players[e[1]];if(!p||p.gone)continue;
   if(e[0]==='die'){p.alive=false;E.clearTrail(p);fxDied(p,e[2]>=0?players[e[2]]:null,e[3])}
   else if(e[0]==='spawn'){fxSpawned(p);if(p===me&&(state==='over'||state==='dying')){respawnWait=0;show('play');sfx.start()}}
   else if(e[0]==='trap'&&p===me)feed('Trapped! Backing out',p.color)}
  caps.forEach((e,k)=>{const p=players[e[1]],g=gained[k];if(!p||!g.cells.length)return;for(const c of g.cells)E.work[c]=2;rebuild(p);p.peak=Math.max(p.peak,pct(p));fxCaptured(p,e[2],g.box);for(const c of g.cells)E.work[c]=0});
 },
 over(m){
  const won=m.rows[0]&&m.rows[0].key===m.you;
  $('resTitle').textContent=won?'You rule the world!':'Match over';
  $('resNext').textContent=m.public?`Next public round starts in ${m.next} seconds.`:'Ranked by territory held at the final whistle.';
  $('ranking').innerHTML=m.rows.map((r,i)=>`<div class="person"><span>${i+1}</span><b style="background:${esc(r.color)}"></b><div>${esc(r.name)}${r.key===m.you?' (you)':''}<small>${esc(r.id)} · peak ${+r.peak}% · ${+r.kills} KOs</small></div><span class="pill own">${+r.score}%</span></div>`).join('');
  $('resRoom').hidden=m.public;show('results');if(won)sfx.start();net.send({t:'me'});
 },
 found(m){
  $('found').innerHTML=m.list.length?m.list.map(p=>`<div class="person"><div>${esc(p.name)}<small>${esc(p.id)} · Best ${+p.best}% · ${+p.kills} KOs · ${+p.matches} matches</small></div><span class="pill${p.online?' yes':''}">${p.online?'Online':'Offline'}</span><button class="mini-btn" data-copy="${esc(p.id)}">Copy ID</button></div>`).join(''):'<p class="sub">No players match that. Try part of a name or a full ID.</p>';
 },
 history(m){clearChat();for(const x of m.list)addChat(x,true)},
 chat(m){addChat(m.m)}
};

/* ----- leaving ----- */
function leaveWorld(){online=false;me=null;useMap(cfg.map);newWorld(false)}
function leaveLocal(){net.room=null;history.replaceState(null,'',location.pathname);if(online)leaveWorld();show('menu');syncMenu()}
function leaveRoom(){if(net.up){net.leaving=true;net.send({t:'leave'})}leaveLocal()}

/* ----- chat ----- */
let chatMin=innerWidth<640||innerHeight<500,unread=0;
function syncChat(){
 const open=!!(net&&net.room);$('chat').hidden=!open;document.body.classList.toggle('chatting',open);
 $('chat').classList.toggle('min',chatMin);$('chatHead').setAttribute('aria-expanded',String(!chatMin));$('chatToggle').textContent=chatMin?'▴':'▾';
 if(!chatMin)unread=0;$('unread').hidden=!unread;$('unread').textContent=unread>99?'99+':unread;
}
function clearChat(){$('chatLog').textContent='';unread=0}
function addChat(m,old){
 const log=$('chatLog'),stick=log.scrollHeight-log.scrollTop-log.clientHeight<40,row=document.createElement('div');row.className='msg'+(m.sys?' sys':'');
 const t=document.createElement('time');t.textContent=new Date(m.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});row.append(t);
 if(!m.sys){const b=document.createElement('b');b.textContent=m.name;b.title=m.id;b.style.color=/^#[0-9a-f]{6}$/i.test(m.color)?m.color:'';row.append(b)}
 row.append(document.createTextNode(m.text));log.append(row);while(log.children.length>80)log.firstChild.remove();
 const mine=m.key===net.you;if(stick||mine)log.scrollTop=log.scrollHeight;
 if(!old&&!m.sys&&!mine&&chatMin){unread++;syncChat()}
}
function openChat(){chatMin=false;syncChat();held.clear();$('chatLog').scrollTop=1e9;$('chatInput').focus()}
$('chatHead').addEventListener('click',()=>{chatMin=!chatMin;syncChat();if(!chatMin)$('chatLog').scrollTop=1e9});
$('chatForm').addEventListener('submit',e=>{e.preventDefault();const text=$('chatInput').value.trim();if(!text){$('chatInput').blur();return}net.send({t:'chat',text});$('chatInput').value=''});
$('chatInput').addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();$('chatInput').blur()}});
$('chatInput').addEventListener('focus',()=>{held.clear();mouse=null});

/* ----- buttons ----- */
on('quickBtn',()=>net.need({t:'quick'}));
on('friendsBtn',()=>net.need(()=>show('friends')));
on('socialBtn',()=>net.need(()=>{show('social');net.send({t:'me'})}));
on('createBtn',()=>net.need({t:'create',map:cfg.map}));
$('joinForm').addEventListener('submit',e=>{e.preventDefault();const code=$('codeInput').value.trim();if(code)net.need({t:'join',code})});
$('nameForm').addEventListener('submit',e=>{e.preventDefault();audioInit();const name=$('nameInput').value.trim();if(name.length<2){toast('Usernames need 2 to 16 characters.');return}net.send({t:'register',name})});
$('renameForm').addEventListener('submit',e=>{e.preventDefault();net.send({t:'rename',name:$('renameInput').value});$('renameInput').value=''});
$('searchForm').addEventListener('submit',e=>{e.preventDefault();net.send({t:'search',q:$('searchInput').value})});
$('found').addEventListener('click',e=>{const b=e.target.closest('[data-copy]');if(b)copy(b.dataset.copy,b)});
on('copyIdBtn',()=>copy(net.profile.id,$('copyIdBtn')));
on('copyCodeBtn',()=>copy(net.room.code,$('copyCodeBtn')));
on('copyLinkBtn',()=>copy(location.origin+location.pathname+'?room='+net.room.code,$('copyLinkBtn')));
$('mapSelect').addEventListener('change',e=>net.send({t:'map',v:e.target.value}));
on('readyBtn',()=>{const mine=net.room.members.find(x=>x.key===net.you);net.send(mine.owner?{t:'start'}:{t:'ready',v:!mine.ready})});
on('resRoom',()=>{if(online)leaveWorld();show(net.room.state==='playing'?'play':'lobby')});
document.querySelectorAll('[data-leave]').forEach(b=>b.addEventListener('click',()=>{sfx.click();leaveRoom()}));
document.querySelectorAll('[data-home]').forEach(b=>b.addEventListener('click',()=>{sfx.click();net.pending=null;show('menu')}));

/* ----- is there a game server behind this page? ----- */
async function findServer(){
 let ok=false;
 if(location.protocol.startsWith('http')){try{const r=await fetch('health',{cache:'no-store'});ok=(await r.json()).zr===true}catch{}}
 net.server=ok;$('netStatus').textContent=ok?'Online play is ready.':'Practice mode only: no game server here.';
 if(!ok)return;
 const code=new URLSearchParams(location.search).get('room');
 if(code)net.need({t:'join',code});
 else if(store.get('zr_token',null))net.connect();
}

resize();useMap(cfg.map);toMenu();requestAnimationFrame(frame);findServer();
window.__zr={E,net,get me(){return me},get state(){return state},get online(){return online},cfg,start,show};
