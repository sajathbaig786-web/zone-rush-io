/* Screens, practice mode and the frame loop. */
const SCREENS=['menu','custom_','name','offline','friends','lobby','social','results','select','pause','over'];
function show(s){state=s;for(const id of SCREENS)$(id).hidden=s!==id;$('hud').hidden=!['play','dying','pause','over','results'].includes(s);endTouch();
 syncChat();
 const f={menu:'quickBtn',select:'playBtn',pause:'resumeBtn',over:'respawnBtn',name:'nameInput',custom_:'customDone'}[s];
 if(f)$(f).focus({preventScroll:true});else if(document.activeElement!==$('chatInput'))document.activeElement?.blur?.()}
function demo(){online=false;E.reset();particles=[];floats=[];flashes=[];me=null;$('feed').textContent='';
 const colors=PALETTE.filter(c=>c.toLowerCase()!==cfg.color.toLowerCase()),styles=['hunter','expander','farmer','raider','guardian','drifter'];
 return{bots(n){for(let i=0;i<n;i++){const d=DIFF[cfg.diff],p=E.makePlayer(players.length+1,NAMES[i],colors[(i*5+1)%colors.length],SKINS[i%SKINS.length],styles[i%6]);p.ai={};players.push(p)}for(const p of players)if(!p.alive)E.spawn(p)}}}
function newWorld(withPlayer){
 const w=demo();
 if(withPlayer){me=E.makePlayer(1,'You',cfg.color,cfg.skin,null);players.push(me);E.spawn(me)}
 w.bots(+cfg.bots);overTimer=0;if(me){cam.x=me.x;cam.y=me.y}
}
function start(){audioInit();useMap(cfg.map);newWorld(true);me.record=false;held.clear();mouse=null;document.documentElement.style.setProperty('--me',cfg.color);show('play');sfx.start();drawHud();feed('Leave your land, curve around and come home',cfg.color)}
function endRun(title,why){
 if(state!=='play'&&!(online&&state==='pause'))return;const p=me;
 if(p.peak>best[bestKey()]){best[bestKey()]=p.peak;store.set('best2',best);p.record=true}
 $('overTitle').textContent=title;$('overWhy').textContent=why;$('newBest').hidden=!p.record;
 $('oPeak').textContent=p.peak.toFixed(2)+'%';$('oBest').textContent=best[bestKey()].toFixed(2)+'%';$('oKills').textContent=p.kills;
 const s=Math.floor(time-p.born);$('oTime').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 for(const id of['newBtn','mapBtn','menuBtn'])$(id).hidden=online;$('overLeave').hidden=!online;
 state='dying';overTimer=.9;respawnWait=online?3:0;endTouch();
}
let respawnWait=0;
function respawn(){audioInit();if(online){net.send({t:'respawn'});return}if(me.alive){start();return}E.spawn(me);me.record=false;held.clear();mouse=null;cam.x=me.x;cam.y=me.y;show('play');sfx.start()}
function toMenu(){useMap(cfg.map);newWorld(false);show('menu');syncMenu()}
function toMaps(){buildMaps();newWorld(false);show('select');syncMenu()}
function pause(){if(state!=='play')return;held.clear();
 $('pauseText').textContent=online?'The match keeps running while this menu is open.':'Take a breath. The arena is frozen.';
 $('restartBtn').hidden=$('quitBtn').hidden=online;$('pauseLeave').hidden=!online;show('pause')}
function resume(){if(state==='pause'){audioInit();mouse=null;show('play')}}

function syncMenu(){
 document.querySelectorAll('.seg[data-key]').forEach(s=>s.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(String(cfg[s.dataset.key]).toLowerCase()===b.dataset.v.toLowerCase()))));
 document.querySelectorAll('.map').forEach(b=>b.setAttribute('aria-pressed',String(cfg.map===b.dataset.v)));
 $('custom').value=cfg.color;$('menuBest').textContent=best[cfg.diff].toFixed(2)+'%';$('muteBtn').textContent='Sound: '+cfg.sound;
 document.querySelectorAll('.skin').forEach(b=>{const c=b.firstChild.getContext('2d');c.clearRect(0,0,72,72);drawSkin(c,b.dataset.v,cfg.color,36,34,-Math.PI/2,21,.2)});
}
['Blue','Purple','Pink','Orange','Green'].forEach((n,i)=>{const b=document.createElement('button');b.type='button';b.className='sw';b.dataset.v=PALETTE[i];b.style.setProperty('--c',PALETTE[i]);b.setAttribute('aria-label',n);$('colors').insertBefore(b,$('custom'))});
for(const s of SKINS){const b=document.createElement('button');b.className='skin';b.dataset.v=s;b.setAttribute('aria-label',s+' skin');const c=document.createElement('canvas');c.width=c.height=72;b.appendChild(c);$('skins').appendChild(b)}
for(const[id,m]of Object.entries(MAPS))$('mapSelect').add(new Option(m.name,id));
let thumbs=false;
function buildMaps(){if(thumbs)return;thumbs=true;
 for(const[id,m]of Object.entries(MAPS)){const b=document.createElement('button');b.className='map';b.dataset.v=id;
  const c=document.createElement('canvas');c.width=240;c.height=180;const art=paintMap(id,900);c.getContext('2d').drawImage(art,60,60,520,390,0,0,240,180);art.width=1;
  b.append(c);b.insertAdjacentHTML('beforeend',`<strong>${m.name}</strong><small>${m.blurb}</small>`);$('maps').appendChild(b);
  b.addEventListener('click',()=>{audioInit();sfx.click();cfg.map=id;saveCfg();useMap(id);newWorld(false);syncMenu()})}}
document.querySelectorAll('.seg[data-key]').forEach(s=>s.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;cfg[s.dataset.key]=b.dataset.v;saveCfg();audioInit();sfx.click();if(['bots','color','diff'].includes(s.dataset.key))newWorld(false);syncMenu()}));
$('custom').addEventListener('change',e=>{cfg.color=e.target.value;saveCfg();newWorld(false);syncMenu()});
const on=(id,fn)=>$(id).addEventListener('click',()=>{audioInit();sfx.click();fn()});
on('chooseBtn',()=>{toMaps()});on('backBtn',()=>{show('menu');syncMenu()});on('playBtn',start);
on('customBtn',()=>{show('custom_');syncMenu()});on('customDone',()=>{show('menu')});
on('resumeBtn',resume);on('restartBtn',start);on('quitBtn',toMenu);on('respawnBtn',respawn);on('newBtn',start);on('mapBtn',toMaps);on('menuBtn',toMenu);on('pauseBtn',pause);
on('muteBtn',()=>{cfg.sound=cfg.sound==='on'?'off':'on';saveCfg();syncMenu()});

let prev=performance.now(),acc=0,uiT=0,slow=0;
function frame(now){
 const raw=(now-prev)/1000,dt=clamp(raw,0,.1);prev=now;
 if(state==='play'){if(held.size)keyHeading();mouseHeading()}
 if(online)net.frame(dt,now);
 else if(state!=='pause'){acc+=dt;while(acc>=STEP){E.update(STEP);acc-=STEP}time=E.time;
  if(state==='play'&&me&&me.alive&&pct(me)>=99)endRun('Arena conquered!','The whole world is yours.')}
 if(state==='dying'&&(overTimer-=dt)<=0)show('over');
 if(respawnWait>0)respawnWait=Math.max(0,respawnWait-dt);
 $('respawnBtn').disabled=respawnWait>0;$('respawnBtn').textContent=respawnWait>0?'Respawn in '+Math.ceil(respawnWait):'Respawn';
 render(state==='pause'&&!online?0:dt);
 uiT+=dt;if(uiT>.15&&me&&!$('hud').hidden){uiT=0;drawHud();drawMini()}
 if(raw>.026&&raw<.2)slow++;else if(slow>0)slow--;
 if(slow>80){slow=0;if(maxDpr>1){maxDpr=Math.max(1,maxDpr-.5);resize()}else if(quality>.2)quality*=.5;else if(maxDpr>.75){maxDpr=.75;resize()}}
 requestAnimationFrame(frame);
}
