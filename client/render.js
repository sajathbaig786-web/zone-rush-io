/* Effects, camera, world drawing, minimap and HUD. */
/* ---------- effects ---------- */
/* what the player sees and hears when the simulation reports something */
function fxSpawned(p){burst(p.x,p.y,p.color,28)}
function fxDying(p){for(let i=0;i<p.trail.length;i+=5)burst(p.trail[i].x,p.trail[i].y,p.color,2);if(p.shape)flashes.push({path:p.shape,col:p.color,t:0,dur:.8});burst(p.x,p.y,p.color,55)}
function fxDied(p,killer,why){
 if(killer&&killer!==p&&killer===me){floats.push({x:p.x,y:p.y,text:'Knockout!',col:'#7c3aed',t:0});sfx.kill();shake=7;vibrate(35)}
 const verb={cut:'cut off',collision:'bumped out',swallowed:'swallowed'}[why];
 if(state==='play')feed(killer&&verb?`${killer.name} ${verb} ${p===me?'you':p.name}`:`${p.name} was knocked out`,killer?killer.color:p.color);
 if(p===me){sfx.die();shake=12;vibrate(110);
  endRun('Knocked out',!killer?'You lost all your land.':why==='cut'?`${killer.name} cut your trail.`:why==='collision'?`You collided with ${killer.name}.`:`${killer.name} swallowed all your land.`)}
}
function fxCaptured(p,gained,got){
 const s=E.outline(E.work,2,got);flashes.push({path:s.path,col:'#ffffff',t:0,dur:.75,ring:p.color});
 for(let i=0;i<s.pts.length;i+=Math.max(1,s.pts.length/(p===me?40:10)|0))burst(s.pts[i][0],s.pts[i][1],p.color,p===me?3:1);
 if(p===me){floats.push({x:p.x,y:p.y,text:'+'+(gained/TOTAL*100).toFixed(2)+'%',col:p.color,t:0});shake=Math.min(8,1.5+gained/900);sfx.capture(gained);vibrate(16)}
}
function burst(x,y,col,n){for(let i=0;i<n&&particles.length<360;i++){const a=rnd(0,TAU),v=rnd(30,210);particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rnd(.35,.95),col,s:rnd(3,7)})}}
function feed(text,col){const f=$('feed'),e=document.createElement('div');e.textContent=text;e.style.borderColor=col;f.appendChild(e);while(f.children.length>3)f.firstChild.remove();setTimeout(()=>e.remove(),2800)}

/* ---------- rendering ---------- */
const cv=$('game'),g=cv.getContext('2d',{alpha:false}),mini=$('mini'),mg=mini.getContext('2d');
mini.width=mini.height=240;
let VW=0,VH=0,DPR=1,maxDpr=Math.min(window.devicePixelRatio||1,lowMem?1.25:2),amb=[],quality=1;
const cam={x:W_/2,y:W_/2,z:1};
function resize(){const r=cv.getBoundingClientRect();VW=r.width;VH=r.height;DPR=Math.min(window.devicePixelRatio||1,maxDpr);cv.width=Math.max(1,Math.round(VW*DPR));cv.height=Math.max(1,Math.round(VH*DPR))}
window.addEventListener('resize',resize);if(window.ResizeObserver)new ResizeObserver(resize).observe(cv);
function leader(){let l=null;for(const p of players)if(p.alive&&(!l||p.area>l.area))l=p;return l}
function ambient(dt){
 const kind=MAPS[groundId].amb,want=Math.round(Math.min(60,VW*VH/15000)*quality);
 while(amb.length<want)amb.push({x:rnd(0,VW),y:rnd(0,VH),p:rnd(0,TAU),s:rnd(.6,1.4),k:Math.random()*5|0});
 if(amb.length>want)amb.length=want;
 for(const q of amb){
  const t=time+q.p;let vx=0,vy=0;
  if(kind==='leaf'){vx=28;vy=18+Math.sin(t*2)*18}else if(kind==='sand'){vx=170*q.s;vy=Math.sin(t*3)*12}else if(kind==='bubble'){vy=-28*q.s;vx=Math.sin(t*2)*14}
  else if(kind==='snow'){vy=44*q.s;vx=Math.sin(t)*22}else if(kind==='spark'){vy=-18;vx=Math.sin(t)*8}else if(kind==='star'){vx=-5*q.s}else{vy=24*q.s;vx=Math.sin(t)*14}
  q.x=(q.x+vx*dt+VW)%VW;q.y=(q.y+vy*dt+VH)%VH;
  const s=q.s;
  if(kind==='leaf'){g.fillStyle=q.k%2?'rgba(255,255,255,.75)':'rgba(214,240,100,.9)';g.beginPath();g.ellipse(q.x,q.y,6*s,3*s,t*2,0,TAU);g.fill()}
  else if(kind==='sand'){g.fillStyle='rgba(255,245,215,.65)';g.fillRect(q.x,q.y,14*s,1.6)}
  else if(kind==='bubble'){g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=1.5;g.beginPath();g.arc(q.x,q.y,5*s,0,TAU);g.stroke()}
  else if(kind==='snow'){g.fillStyle='#fff';g.strokeStyle='rgba(120,160,220,.7)';g.lineWidth=1;g.beginPath();g.arc(q.x,q.y,3.2*s,0,TAU);g.fill();g.stroke()}
  else if(kind==='spark'){g.fillStyle=['#37e8ff','#ff4fd8','#ffd23f','#8f7bff','#fff'][q.k];g.globalAlpha=.4+.5*Math.abs(Math.sin(t*3));g.fillRect(q.x,q.y,3*s,3*s)}
  else if(kind==='star'){g.fillStyle='#fff';g.globalAlpha=.2+.8*Math.abs(Math.sin(t*1.7));g.beginPath();g.arc(q.x,q.y,1.6*s,0,TAU);g.fill()}
  else{g.fillStyle=['#ff6f9f','#ffb648','#5ccfb0','#8e8cff','#fff'][q.k];g.save();g.translate(q.x,q.y);g.rotate(t);g.fillRect(-5*s,-1.8,10*s,3.6);g.restore()}
  g.globalAlpha=1;
 }
}
function render(dt){
 const focus=me?(me.alive?me:null):leader(),m=MAPS[groundId];
 const base=clamp(Math.min(VW,VH)/520,.62,1.5);
 const z=base*(focus?1-Math.min(.26,pct(focus)/120):.92);
 cam.z+=(z-cam.z)*(1-Math.exp(-dt*1.8));
 if(focus){const k=1-Math.exp(-dt*(me?8:1.5));cam.x+=(focus.x+Math.cos(focus.a)*40-cam.x)*k;cam.y+=(focus.y+Math.sin(focus.a)*40-cam.y)*k}
 shake*=Math.exp(-dt*9);
 const Z=cam.z,ox=VW/2-cam.x*Z+rnd(-shake,shake),oy=VH/2-cam.y*Z+rnd(-shake,shake);
 g.setTransform(DPR,0,0,DPR,0,0);g.fillStyle=m.out;g.fillRect(0,0,VW,VH);
 const vx0=Math.max(0,-ox/Z),vy0=Math.max(0,-oy/Z),vx1=Math.min(W_,(VW-ox)/Z),vy1=Math.min(W_,(VH-oy)/Z);
 g.setTransform(DPR*Z,0,0,DPR*Z,DPR*ox,DPR*oy);
 if(vx1>vx0&&vy1>vy0){const k=ground.width/W_;g.drawImage(ground,vx0*k,vy0*k,(vx1-vx0)*k,(vy1-vy0)*k,vx0,vy0,vx1-vx0,vy1-vy0)}
 g.save();g.beginPath();g.rect(0,0,W_,W_);g.clip();
 const seen=p=>p.shape&&p.box[0]*CELL<vx1+20&&p.box[2]*CELL>vx0-20&&p.box[1]*CELL<vy1+20&&p.box[3]*CELL>vy0-20;
 g.lineJoin='round';g.lineCap='round';
 for(const p of players){if(!seen(p))continue;
  g.save();g.translate(0,9);g.fillStyle=mix(p.color,.62);g.fill(p.shape,'evenodd');g.restore();
  g.fillStyle=p.color;g.globalAlpha=.9;g.fill(p.shape,'evenodd');g.globalAlpha=1;
  g.strokeStyle=mix(p.color,.45,255);g.lineWidth=3.5;g.stroke(p.shape)}
 let w=0;
 for(const f of flashes){f.t+=dt;if(f.t>f.dur)continue;flashes[w++]=f;const k=1-f.t/f.dur;
  g.globalAlpha=k*.75;g.fillStyle=f.col;g.fill(f.path,'evenodd');
  if(f.ring){g.strokeStyle='#fff';g.lineWidth=4+f.t*26;g.globalAlpha=k*.6;g.stroke(f.path)}}
 flashes.length=w;g.globalAlpha=1;
 for(const p of players){if(!p.alive||!p.trail.length)continue;
  const t=p.trail,path=new Path2D();path.moveTo(t[0].x,t[0].y);
  for(let i=1;i<t.length;i++)path.quadraticCurveTo(t[i-1].x,t[i-1].y,(t[i-1].x+t[i].x)/2,(t[i-1].y+t[i].y)/2);
  path.lineTo(t[t.length-1].x,t[t.length-1].y);path.lineTo(p.x,p.y);
  g.strokeStyle=p.color;g.globalAlpha=.28;g.lineWidth=24;g.stroke(path);g.globalAlpha=.85;g.lineWidth=12;g.stroke(path);
  g.globalAlpha=.9;g.strokeStyle='#fff';g.lineWidth=2.5;g.setLineDash([9,11]);g.lineDashOffset=-time*55;g.stroke(path);g.setLineDash([]);g.globalAlpha=1}
 g.restore();
 g.strokeStyle=m.edge;g.lineWidth=14;g.strokeRect(-7,-7,W_+14,W_+14);g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=3;g.strokeRect(-7,-7,W_+14,W_+14);
 const top=leader();g.textAlign='center';
 for(const p of players){if(!p.alive||p.x<vx0-60||p.x>vx1+60||p.y<vy0-60||p.y>vy1+60)continue;
  if(p===me){g.strokeStyle='#fff';g.globalAlpha=.5+.3*Math.sin(time*5);g.lineWidth=3;g.beginPath();g.arc(p.x,p.y,HEAD+9,0,TAU);g.stroke();g.globalAlpha=1}
  drawSkin(g,p.skin,p.color,p.x,p.y,p.a,HEAD+1,time);
  if(p===top){g.fillStyle='#ffc61a';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();[[-11,-38],[-12,-52],[-5,-45],[0,-55],[5,-45],[12,-52],[11,-38]].forEach((q,i)=>g[i?'lineTo':'moveTo'](p.x+q[0],p.y+q[1]));g.closePath();g.stroke();g.fill()}
  g.font='700 13px Outfit,sans-serif';g.lineWidth=3.5;g.strokeStyle='rgba(255,255,255,.95)';g.strokeText(p.name,p.x,p.y-24);g.fillStyle='#22264a';g.fillText(p.name,p.x,p.y-24)}
 w=0;
 for(const q of particles){q.life-=dt;if(q.life<=0)continue;particles[w++]=q;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.95;q.vy*=.95;g.globalAlpha=Math.min(1,q.life*2);g.fillStyle=q.col;g.beginPath();g.arc(q.x,q.y,q.s/2+1,0,TAU);g.fill()}
 particles.length=w;g.globalAlpha=1;
 w=0;
 for(const f of floats){f.t+=dt;if(f.t>1.35)continue;floats[w++]=f;g.globalAlpha=Math.min(1,(1.35-f.t)*2);g.font=`800 ${27+Math.max(0,.2-f.t)*70}px Outfit,sans-serif`;g.lineWidth=6;g.strokeStyle='#fff';const y=f.y-42-f.t*50;g.strokeText(f.text,f.x,y);g.fillStyle=mix(f.col,.75);g.fillText(f.text,f.x,y)}
 floats.length=w;g.globalAlpha=1;
 g.setTransform(DPR,0,0,DPR,0,0);ambient(dt);
}
function drawMini(){
 mg.setTransform(1,0,0,1,0,0);mg.drawImage(ground,0,0,240,240);
 mg.fillStyle=MAPS[groundId].dark?'rgba(0,0,0,.15)':'rgba(255,255,255,.3)';mg.fillRect(0,0,240,240);
 const k=240/W_;mg.setTransform(k,0,0,k,0,0);
 for(const p of players){if(p.shape){mg.fillStyle=p.color;mg.fill(p.shape,'evenodd')}if(p.trail.length){mg.strokeStyle=p.color;mg.lineWidth=18;mg.beginPath();for(let i=0;i<p.trail.length;i+=3)mg.lineTo(p.trail[i].x,p.trail[i].y);mg.lineTo(p.x,p.y);mg.stroke()}}
 for(const p of players)if(p.alive){mg.fillStyle=p.color;mg.strokeStyle=p===me?'#fff':'rgba(255,255,255,.6)';mg.lineWidth=p===me?30:10;mg.beginPath();mg.arc(p.x,p.y,p===me?52:30,0,TAU);mg.stroke();mg.fill()}
 mg.strokeStyle='#fff';mg.lineWidth=12;mg.strokeRect(cam.x-VW/2/cam.z,cam.y-VH/2/cam.z,VW/cam.z,VH/cam.z);
}
function drawHud(){
 if(!me)return;
 const v=me.alive?pct(me):0;
 $('pct').textContent=v.toFixed(2)+'%';$('bar').firstChild.style.width=Math.min(100,v)+'%';
 $('kills').textContent=me.kills+(me.kills===1?' KO':' KOs');
 if(me.alive){me.peak=Math.max(me.peak,v);if(me.peak>best[bestKey()]){best[bestKey()]=me.peak;store.set('best2',best);me.record=true}}
 $('best').textContent='Best '+best[bestKey()].toFixed(1)+'%';
 $('timer').hidden=!online;if(online){const s=Math.ceil(net.left);$('timer').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
 const list=players.filter(p=>p.alive&&!p.gone).sort((a,b)=>b.area-a.area),n=VW<640?4:6,show=list.slice(0,n);
 if(me.alive&&!show.includes(me))show[n-1]=me;
 $('rows').innerHTML=show.map(p=>`<div class="row${p===me?' me':''}"><span>${list.indexOf(p)+1}</span><b style="background:${p.color}"></b><span>${esc(p.name)}</span><span>${pct(p).toFixed(1)}%</span></div>`).join('');
}

