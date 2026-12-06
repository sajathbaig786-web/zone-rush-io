// End-to-end test: starts the server, drives several real browser players. Needs Playwright (dev only).
const {spawn}=require('child_process'),path=require('path'),fs=require('fs'),os=require('os');
const {chromium,devices}=require('playwright');
const root=path.join(__dirname,'..'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'zr-')),shots=process.env.SHOTS||dir;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let failures=0;const check=(name,ok,extra='')=>{console.log((ok?'PASS ':'FAIL ')+name+' '+extra);if(!ok)failures++};
(async()=>{
 const start=()=>spawn('node',['server.js'],{cwd:root,env:{...process.env,PORT:'3911',DATA_DIR:dir,MATCH_SECONDS:'25',BREAK_SECONDS:'4'},stdio:['ignore','ignore','inherit']});
 let server=start();await wait(600);
 const url='http://localhost:3911/',b=await chromium.launch(),errors=[];
 async function player(name,opts={viewport:{width:1100,height:700}},to=url){
  const ctx=await b.newContext(opts),p=await ctx.newPage();p.on('pageerror',e=>errors.push(name+': '+e.message));
  await p.goto(to);await p.waitForFunction(()=>window.__zr&&window.__zr.net.server);
  return p}
 async function register(p,name){await p.waitForSelector('#nameInput',{state:'visible'});await p.fill('#nameInput',name);await p.press('#nameInput','Enter')}
 const info=p=>p.evaluate(()=>({state:__zr.state,id:__zr.net.profile&&__zr.net.profile.id,code:__zr.net.room&&__zr.net.room.code,online:__zr.online}));
 const a=await player('a');await a.screenshot({path:shots+'/menu.png'});
 await a.click('#friendsBtn');await register(a,'Sadiq');await a.waitForSelector('#createBtn',{state:'visible'});await a.click('#createBtn');await a.waitForSelector('#lobby',{state:'visible'});
 const A=await info(a);check('profile id and room code',/^ZR-\d{5}$/.test(A.id)&&/^ZR-\d{5}$/.test(A.code),A.id+' room '+A.code);
 const c=await player('c',{...devices['iPhone 13']},url+'?room='+A.code);await register(c,'<img src=x>');await c.waitForSelector('#lobby',{state:'visible'});
 const C=await info(c);check('join by invite link, unique ids',C.code===A.code&&C.id!==A.id);
 await a.waitForFunction(()=>document.querySelectorAll('#members .person').length===2);
 check('start blocked until ready',await a.isDisabled('#readyBtn'));
 check('name shown as text, not markup',await a.evaluate(()=>!document.querySelector('#members img')));
 await a.fill('#chatInput','hello from the owner');await a.press('#chatInput','Enter');
 await c.waitForFunction(()=>document.querySelector('#unread').textContent==='1');check('unread badge on minimised chat',true);
 await c.screenshot({path:shots+'/mlobby.png',scale:'css'});
 await c.tap('#chatHead');check('chat message delivered',await c.evaluate(()=>chatLog.textContent.includes('hello from the owner')));await c.tap('#chatHead');
 await c.tap('#readyBtn');await a.waitForFunction(()=>!readyBtn.disabled);await a.screenshot({path:shots+'/lobby.png'});await a.click('#readyBtn');
 await a.waitForFunction(()=>__zr.online&&__zr.state==='play');await c.waitForFunction(()=>__zr.online&&__zr.state==='play');check('owner starts the match',true);
 const pos=()=>c.evaluate(()=>{const q=__zr.E.players.find(p=>p.name==='Sadiq');return[q.x,q.y]});
 const p0=await pos();await wait(700);const p1=await pos();check('opponent moves in real time',Math.hypot(p1[0]-p0[0],p1[1]-p0[1])>60);
 // steer a loop with the mouse so territory is captured
 const before=await c.evaluate(()=>__zr.E.players.find(p=>p.name==='Sadiq').area);
 await a.evaluate(()=>new Promise(done=>{const me=__zr.me,hx=me.x,hy=me.y,a0=me.a,t0=performance.now();(function f(){const t=(performance.now()-t0)/1000;if(t<.9)me.want=a0;else if(t<2.6)me.want=a0+(t-.9)*2.4;else me.want=Math.atan2(hy-me.y,hx-me.x);if(t<5.5)setTimeout(f,30);else done()})()}));
 await wait(300);
 const after=await c.evaluate(()=>__zr.E.players.find(p=>p.name==='Sadiq').area);check('capture is visible to the other player',after>before,before+' -> '+after);
 await a.screenshot({path:shots+'/match.png'});await c.screenshot({path:shots+'/mmatch.png',scale:'css'});
 const hash=p=>p.evaluate(()=>[...new Set(__zr.E.players.filter(q=>!q.gone))].map(q=>q.name+':'+q.area).join('|'));
 let same=false;for(let i=0;i<8&&!same;i++){same=await hash(a)===await hash(c);await wait(120)}check('both screens agree on territory',same,await hash(a));
 await a.keyboard.press('Enter');await a.keyboard.type('wasd pp');check('typing in chat does not pause or steer',(await info(a)).state==='play');await a.keyboard.press('Escape');
 await a.waitForSelector('#results',{state:'visible',timeout:40000});await c.waitForSelector('#results',{state:'visible'});await a.screenshot({path:shots+'/results.png'});
 check('match ends with rankings',await a.evaluate(()=>document.querySelectorAll('#ranking .person').length===2));
 await wait(4600);await a.click('#resRoom');await a.waitForSelector('#lobby',{state:'visible'});check('back to room after a match',true);
 await c.tap('#resRoom');await c.waitForSelector('#lobby',{state:'visible'});await c.tap('#lobby [data-leave]');
 await a.waitForFunction(()=>document.querySelectorAll('#members .person').length===1);check('friend can leave the room',(await info(c)).state==='menu');
 await a.click('#lobby [data-leave]');
 // public matches
 await a.click('#quickBtn');await c.tap('#quickBtn');await a.waitForFunction(()=>__zr.online);await c.waitForFunction(()=>__zr.online);
 const d=await player('d');await d.click('#quickBtn');await register(d,'Maya');await d.waitForFunction(()=>__zr.online);
 const P=[await info(a),await info(c),await info(d)];check('three players share one public match',new Set(P.map(x=>x.code)).size===1);
 await a.waitForFunction(()=>__zr.E.players.filter(p=>!p.gone).length===3);check('no bots in online matches',await a.evaluate(()=>__zr.E.players.every(p=>!p.ai)));
 await d.context().close();await a.waitForFunction(()=>__zr.E.players.filter(p=>!p.gone).length===2);check('disconnect frees the player',true);
 // forged input cannot teleport or speed up
 const s0=await a.evaluate(()=>[__zr.me.x,__zr.me.y]);await a.evaluate(()=>{__zr.net.send({t:'in',a:1e300,x:0,v:9999});__zr.net.send({t:'start'})});await wait(500);
 const s1=await a.evaluate(()=>[__zr.me.x,__zr.me.y]);check('server ignores forged speed',Math.hypot(s1[0]-s0[0],s1[1]-s0[1])<150);
 // respawn
 await a.evaluate(()=>{__zr.me.want=0});await a.waitForFunction(()=>__zr.me.x>2900||__zr.state!=='play',null,{timeout:22000}).catch(()=>{});
 await a.keyboard.press('Escape');await a.click('#pauseLeave');check('leave a match from the menu',(await info(a)).state==='menu');
 // search
 await a.click('#socialBtn');await a.fill('#searchInput','may');await a.press('#searchInput','Enter');await a.waitForSelector('#found .person');check('player search by name',await a.evaluate(()=>found.textContent.includes('Maya')));
 await a.fill('#searchInput',C.id);await a.press('#searchInput','Enter');await a.waitForFunction(id=>found.textContent.includes(id),C.id);check('player search by id',true);await a.screenshot({path:shots+'/search.png'});
 // profiles persist across a server restart
 server.kill('SIGTERM');await wait(500);server=start();await wait(600);await a.reload();await a.waitForFunction(()=>__zr.net.profile);
 check('profile survives restart',(await info(a)).id===A.id);
 // practice mode still works
 await a.click('#chooseBtn');await a.click('#playBtn');await wait(1500);check('practice vs AI still works',await a.evaluate(()=>__zr.state!=='menu'&&!__zr.online&&__zr.E.players.length===9));
 await a.screenshot({path:shots+'/practice.png'});
 // opened as a file, without a server
 const f=await b.newPage();f.on('pageerror',e=>errors.push('file: '+e.message));await f.goto('file://'+root+'/dist/practice.html');await f.waitForTimeout(500);await f.screenshot({path:shots+'/file.png'});await f.click('#quickBtn');check('offline copy explains itself',await f.isVisible('#offline'));
 await f.click('#offline [data-home]');await f.click('#chooseBtn');await f.click('#playBtn');await f.waitForTimeout(800);check('offline practice runs',await f.evaluate(()=>__zr.state==='play'));
 check('no page errors',errors.length===0,errors.slice(0,5).join(' / '));
 await b.close();server.kill();console.log(failures?failures+' FAILED':'ALL PASSED');process.exit(failures?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
