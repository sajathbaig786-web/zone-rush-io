/* ---------- input: mouse, keys, joystick, drag ---------- */
const held=new Set();let mouse=null,touch=null;
const KEYS={ArrowUp:'u',KeyW:'u',ArrowRight:'r',KeyD:'r',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l'};
function keyHeading(){const x=(held.has('r')?1:0)-(held.has('l')?1:0),y=(held.has('d')?1:0)-(held.has('u')?1:0);if(x||y)me.want=Math.atan2(y,x)}
window.addEventListener('keydown',e=>{
 if(e.target.closest&&e.target.closest('input,select'))return;
 if(e.code==='Enter'&&state==='play'&&online){e.preventDefault();openChat();return}
 if(e.code==='Escape'||e.code==='KeyP'){if(state==='play')pause();else if(state==='pause')resume();e.preventDefault();return}
 if(e.code in KEYS&&state==='play'){e.preventDefault();held.add(KEYS[e.code]);mouse=null;keyHeading()}
});
window.addEventListener('keyup',e=>{if(e.code in KEYS)held.delete(KEYS[e.code])});
function mouseHeading(){if(!mouse||!me||!me.alive)return;const sx=VW/2+(me.x-cam.x)*cam.z,sy=VH/2+(me.y-cam.y)*cam.z,dx=mouse[0]-sx,dy=mouse[1]-sy;if(dx*dx+dy*dy>144)me.want=Math.atan2(dy,dx)}
function endTouch(){touch=null;$('stick').hidden=true}
const local=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
cv.addEventListener('pointerdown',e=>{
 if(state!=='play')return;audioInit();e.preventDefault();
 if(e.pointerType==='mouse'){mouse=local(e);return}
 if(touch)return;try{cv.setPointerCapture(e.pointerId)}catch{}
 const[x,y]=local(e);touch={id:e.pointerId,x,y};mouse=null;
 if(cfg.touch==='joystick'){const s=$('stick');s.hidden=false;s.style.left=x+'px';s.style.top=y+'px';$('knob').style.transform=''}
});
cv.addEventListener('pointermove',e=>{
 if(state!=='play'||!me?.alive)return;
 if(e.pointerType==='mouse'){mouse=local(e);return}
 if(!touch||e.pointerId!==touch.id)return;
 const[x,y]=local(e),dx=x-touch.x,dy=y-touch.y,m=Math.hypot(dx,dy),joy=cfg.touch==='joystick';
 if(joy){const k=m>42?42/m:1;$('knob').style.transform=`translate(${dx*k}px,${dy*k}px)`}
 if(m<(joy?8:10))return;
 me.want=Math.atan2(dy,dx);
 if(!joy){touch.x=x;touch.y=y}else if(m>60){touch.x=x-dx/m*60;touch.y=y-dy/m*60;$('stick').style.left=touch.x+'px';$('stick').style.top=touch.y+'px'}
});
for(const ev of['pointerup','pointercancel'])cv.addEventListener(ev,e=>{if(touch&&e.pointerId===touch.id)endTouch()});
document.addEventListener('contextmenu',e=>{if(e.target===cv)e.preventDefault()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!online)pause()});
window.addEventListener('blur',()=>{held.clear();if(!online)pause()});

