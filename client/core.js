/* Settings, sound and the connection to the shared engine. */
const $=id=>document.getElementById(id);
const store={get(k,d){try{const v=localStorage.getItem('tx_'+k);return v===null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem('tx_'+k,JSON.stringify(v))}catch{}}};
let me=null,state='menu',time=0,overTimer=0,particles=[],floats=[],flashes=[],shake=0,online=false;
const E=createEngine({diff:()=>cfg.diff,
 spawned:p=>fxSpawned(p),dying:p=>fxDying(p),died:(p,k,why)=>fxDied(p,k,why),captured:(p,n,got)=>fxCaptured(p,n,got),
 left:p=>{if(p===me)sfx.leave()},trapped:p=>{if(p===me)feed('Trapped! Backing out',p.color)}});
const {W_,CELL,G,TOTAL,STEP,TAU,HEAD,PALETTE,NAMES,SKINS,DIFF,rnd,clamp,wrap,cellOf,players,byId,pct,rebuild}=E;
const cfg=Object.assign({diff:'normal',bots:'8',color:PALETTE[0],skin:'classic',map:'valley',touch:'joystick',sound:'on'},store.get('cfg2',{}));
if(!DIFF[cfg.diff])cfg.diff='normal';if(!/^#[0-9a-f]{6}$/i.test(cfg.color))cfg.color=PALETTE[0];
const best=Object.assign({easy:0,normal:0,hard:0,expert:0,online:0},store.get('best2',{}));
const bestKey=()=>online?'online':cfg.diff;
const saveCfg=()=>store.set('cfg2',cfg);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

/* ---------- audio ---------- */
let ac=null,master=null;
function audioInit(){try{if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ac=new C();master=ac.createGain();master.gain.value=.3;master.connect(ac.destination)}if(ac.state==='suspended')ac.resume()}catch{}}
function tone(f,dur,type='sine',vol=.4,to=0,delay=0){if(!ac||cfg.sound!=='on')return;const t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.02)}
const sfx={capture(n){const k=Math.min(5,2+Math.floor(n/500));[523,659,784,1047,1319].slice(0,k).forEach((f,i)=>tone(f,.2,'triangle',.35,0,i*.06))},leave(){tone(340,.1,'sine',.15,560)},
 kill(){tone(880,.2,'square',.18,220);tone(1320,.18,'triangle',.25,0,.09)},die(){tone(340,.65,'sawtooth',.25,50)},click(){tone(620,.06,'sine',.2,820)},start(){[392,523,659].forEach((f,i)=>tone(f,.2,'triangle',.3,0,i*.08))}};
function vibrate(ms){try{if(cfg.sound==='on'&&navigator.vibrate&&navigator.userActivation?.hasBeenActive)navigator.vibrate(ms)}catch{}}

