/* ZONE RUSH.IO shared simulation. Runs unchanged in the browser (practice) and in Node (authoritative multiplayer server). */
(function(root){
'use strict';
function createEngine(env){
env=env||{};env.diff=env.diff||(()=>'normal');
const emit=(name,...args)=>{if(env[name])env[name](...args)};
const W_=3000,CELL=6,G=500,TOTAL=G*G,STEP=1/60,TAU=Math.PI*2;
const HEAD=13,CUT=11,SELF=8,GRACE=36,SPACING=6,SPAWN_R=66,SPEED=172;
const PALETTE=['#4f7cff','#8b5cf6','#ff4f8b','#ff8a1f','#12b886','#f03e3e','#e8b400','#0ca6c9','#d63fd6','#5c940d','#7a5230','#3b3f8f','#ff6f61','#009e73'];
const NAMES=['Vexa','Orbit','Kilo','Nyx','Pulsar','Pixel','Halo','Rift','Zenith','Moth'];
const SKINS=['classic','ring','star','kitty','robot','planet'];
const STYLES={farmer:{loop:[110,210],aggr:.15,raid:.4,caution:90},expander:{loop:[250,430],aggr:.2,raid:.9,caution:35},hunter:{loop:[140,260],aggr:.95,raid:1,caution:50},
 raider:{loop:[200,340],aggr:.45,raid:2.8,caution:45},guardian:{loop:[100,190],aggr:.75,raid:.6,caution:85},drifter:{loop:[100,380],aggr:.4,raid:1.2,caution:55}};
const DIFF={easy:{speed:.8,turn:3,aggr:.3,size:.75,blind:.4,hunt:150,think:.3,respawn:6},
 normal:{speed:.91,turn:3.8,aggr:.75,size:1,blind:.12,hunt:240,think:.18,respawn:4.5},
 hard:{speed:.98,turn:4.6,aggr:1.15,size:1.15,blind:.03,hunt:340,think:.1,respawn:3},
 expert:{speed:1.04,turn:5.2,aggr:1.5,size:1.25,blind:0,hunt:460,think:.05,respawn:2}};
/* ---------- helpers ---------- */
const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>v<a?a:v>b?b:v;
const wrap=a=>{while(a>Math.PI)a-=TAU;while(a<-Math.PI)a+=TAU;return a};
const cellOf=(x,y)=>clamp((y/CELL)|0,0,G-1)*G+clamp((x/CELL)|0,0,G-1);
function ptSeg(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;let t=l?((px-ax)*dx+(py-ay)*dy)/l:0;t=clamp(t,0,1);return Math.hypot(px-ax-dx*t,py-ay-dy*t)}
function segDist(ax,ay,bx,by,cx,cy,dx,dy){
 const o=(px,py,qx,qy,rx,ry)=>(qx-px)*(ry-py)-(qy-py)*(rx-px);
 if(o(ax,ay,bx,by,cx,cy)*o(ax,ay,bx,by,dx,dy)<0&&o(cx,cy,dx,dy,ax,ay)*o(cx,cy,dx,dy,bx,by)<0)return 0;
 return Math.min(ptSeg(ax,ay,cx,cy,dx,dy),ptSeg(bx,by,cx,cy,dx,dy),ptSeg(cx,cy,ax,ay,bx,by),ptSeg(dx,dy,ax,ay,bx,by))}

/* ---------- world ---------- */
const owner=new Uint8Array(TOTAL),work=new Uint8Array(TOTAL),queue=new Int32Array(TOTAL);
const players=[];let time=0;
const byId=id=>players[id-1];
const pct=p=>p.area/TOTAL*100;
const ownsAt=(p,x,y)=>owner[cellOf(x,y)]===p.id;
function grow(b,x,y){if(x<b[0])b[0]=x;if(y<b[1])b[1]=y;if(x>b[2])b[2]=x;if(y>b[3])b[3]=y}
const emptyBox=()=>[1e9,1e9,-1e9,-1e9];
function setOwner(c,id){const o=owner[c];if(o===id)return;if(env.onOwner)env.onOwner(c,id);if(o){const q=byId(o);q.area--;q.dirty=true}if(id){const p=byId(id);p.area++;p.dirty=true;grow(p.box,c%G,(c/G)|0)}owner[c]=id}
function disc(x,y,r,fn){const x0=Math.max(0,((x-r)/CELL)|0),x1=Math.min(G-1,((x+r)/CELL)|0),y0=Math.max(0,((y-r)/CELL)|0),y1=Math.min(G-1,((y+r)/CELL)|0);for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++)if(Math.hypot((i+.5)*CELL-x,(j+.5)*CELL-y)<=r)fn(j*G+i,i,j)}

/* ---------- trails: polyline with chunked bounding boxes ---------- */
function clearTrail(p){p.trail=[];p.chunks=[];p.len=0;p.low=0}
function addPoint(p,x,y){
 const n=p.trail.length;if(n){const a=p.trail[n-1];p.len+=Math.hypot(x-a.x,y-a.y)}
 p.trail.push({x,y,s:p.len});
 const k=Math.max(0,(p.trail.length-2)/16|0);let c=p.chunks[k];if(!c)c=p.chunks[k]=emptyBox();
 if(n){const a=p.trail[n-1];grow(c,a.x,a.y)}grow(c,x,y);
}
/* does segment (ax,ay)-(bx,by) come within r of q's trail? ignore: newest arc length to skip */
function hitsTrail(q,ax,ay,bx,by,r,ignore){
 const t=q.trail,n=t.length;if(!n)return false;
 const lx=Math.min(ax,bx)-r,hx=Math.max(ax,bx)+r,ly=Math.min(ay,by)-r,hy=Math.max(ay,by)+r,last=t[n-1];
 const tailLen=q.len+Math.hypot(q.x-last.x,q.y-last.y),lim=tailLen-ignore;
 for(let k=0;k<q.chunks.length;k++){const c=q.chunks[k];if(c[0]>hx||c[2]<lx||c[1]>hy||c[3]<ly)continue;
  for(let i=k*16+1;i<Math.min(n,k*16+17);i++){const a=t[i-1],b=t[i];if(a.s>lim)break;if(segDist(ax,ay,bx,by,a.x,a.y,b.x,b.y)<r)return true}}
 /* live piece from the last stored point to the head */
 if(!ignore&&segDist(ax,ay,bx,by,last.x,last.y,q.x,q.y)<r)return true;
 return false;
}

/* ---------- vector outlines: marching squares + smoothing ---------- */
const SEG=[[],[[3,2]],[[2,1]],[[3,1]],[[1,0]],[[3,2],[1,0]],[[2,0]],[[3,0]],[[0,3]],[[0,2]],[[0,3],[2,1]],[[0,1]],[[1,3]],[[1,2]],[[2,3]],[]];
function outline(field,val,box){
 const [x0,y0,x1,y1]=box,S=G+4,next=new Map(),pos=new Map();
 const at=(i,j)=>i>=0&&j>=0&&i<G&&j<G&&field[j*G+i]===val?1:0;
 for(let j=y0-1;j<=y1;j++){let tl=at(x0-1,j),bl=at(x0-1,j+1);
  for(let i=x0-1;i<=x1;i++){const tr=at(i+1,j),br=at(i+1,j+1),k=tl*8+tr*4+br*2+bl;
   if(k&&k!==15)for(const[f,t]of SEG[k]){
    const key=e=>e===0?((j+2)*S+i+2)*2:e===2?((j+3)*S+i+2)*2:e===3?((j+2)*S+i+2)*2+1:((j+2)*S+i+3)*2+1;
    const point=e=>e===0?[i+1,j+.5]:e===2?[i+1,j+1.5]:e===3?[i+.5,j+1]:[i+1.5,j+1];
    const a=key(f);next.set(a,key(t));pos.set(a,point(f))}
   tl=tr;bl=br}}
 const path=new Path2D(),pts=[];
 for(const start of next.keys()){
  let k=start,loop=[];while(next.has(k)){const p=pos.get(k);loop.push([p[0]*CELL,p[1]*CELL]);const n=next.get(k);next.delete(k);k=n}
  if(loop.length<4)continue;
  for(let s=0;s<3;s++){const n=loop.length;loop=loop.map((p,i)=>{const a=loop[(i+n-1)%n],b=loop[(i+1)%n];return[(a[0]+2*p[0]+b[0])/4,(a[1]+2*p[1]+b[1])/4]})}
  if(loop.length>12)loop=loop.filter((_,i)=>i%2===0);
  const n=loop.length;path.moveTo((loop[n-1][0]+loop[0][0])/2,(loop[n-1][1]+loop[0][1])/2);
  for(let i=0;i<n;i++){const p=loop[i],q=loop[(i+1)%n];path.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);if(i%3===0)pts.push(p)}
  path.closePath();
 }
 return{path,pts};
}
function rebuild(p){
 const b=emptyBox(),inner=[];let n=0;const o=p.box;
 for(let j=Math.max(0,o[1]);j<=Math.min(G-1,o[3]);j++)for(let i=Math.max(0,o[0]);i<=Math.min(G-1,o[2]);i++)if(owner[j*G+i]===p.id){grow(b,i,j);n++;if(inner.length<48)inner.push(j*G+i);else{const r=Math.random()*n|0;if(r<48)inner[r]=j*G+i}}
 p.box=b;p.dirty=false;p.built=time;p.inner=inner;
 if(!n||typeof Path2D==='undefined'){p.shape=null;p.edge=[];return}
 const s=outline(owner,p.id,b);p.shape=s.path;p.edge=s.pts;
}

/* ---------- life cycle ---------- */
function makePlayer(id,name,color,skin,style){return{low:0,id,name,color,skin,style,alive:false,area:0,box:emptyBox(),x:0,y:0,a:0,want:0,v:0,trail:[],chunks:[],len:0,kills:0,peak:0,born:0,respawnAt:0,max:SPEED,turn:5,ai:null,shape:null,edge:[],inner:[],dirty:false,built:0}}
function findSpawn(){
 let bx=W_/2,by=W_/2,bs=-1e9;
 for(let k=0;k<90;k++){const x=rnd(170,W_-170),y=rnd(170,W_-170);let s=0,near=600;disc(x,y,110,c=>{if(!owner[c])s++});
  for(const q of players)if(q.alive){near=Math.min(near,Math.hypot(q.x-x,q.y-y));for(let i=0;i<q.trail.length;i+=3)near=Math.min(near,Math.hypot(q.trail[i].x-x,q.trail[i].y-y))}
  s+=near*3-(near<220?4000:0);if(s>bs){bs=s;bx=x;by=y}}
 return[bx,by];
}
function spawn(p){
 const[x,y]=findSpawn(),d=DIFF[env.diff()];
 const a=Math.atan2(W_/2-y,W_/2-x);
 Object.assign(p,{alive:true,x,y,a,want:a,v:40,kills:0,peak:0,born:time,rewind:false,deep:0,last:-99,box:p.area?p.box:emptyBox()});clearTrail(p);
 if(p.ai){p.ai={mode:'home',t:0,way:null,i:0,prey:0,keen:false,blind:false};p.max=SPEED*d.speed;p.turn=d.turn}
 disc(x,y,SPAWN_R,c=>setOwner(c,p.id));p.peak=pct(p);rebuild(p);emit('spawned',p);checkLandless(null);
}
function reset(){owner.fill(0);players.length=0;time=0}
function die(p,killer,why){
 if(!p.alive)return;
 p.peak=Math.max(p.peak,pct(p));p.alive=false;
 emit('dying',p);
 clearTrail(p);
 if(p.area){const o=p.box;for(let j=Math.max(0,o[1]);j<=Math.min(G-1,o[3]);j++)for(let i=Math.max(0,o[0]);i<=Math.min(G-1,o[2]);i++)if(owner[j*G+i]===p.id)setOwner(j*G+i,0)}
 p.box=emptyBox();p.shape=null;p.edge=[];p.dirty=false;
 if(killer&&killer!==p)killer.kills++;
 if(p.ai)p.respawnAt=time+DIFF[env.diff()].respawn+rnd(0,2);
 emit('died',p,killer,why);
}
function checkLandless(by){for(const q of players)if(q.alive&&q.area<=0)die(q,by&&by!==q?by:null,'swallowed')}

/* ---------- capture: thicken the trail, then flood the outside; whatever is sealed off is yours ---------- */
function capture(p){
 if(!p.trail.length)return;
 addPoint(p,p.x,p.y);
 const before=p.area,b=p.box.slice();
 for(const q of p.trail){grow(b,clamp((q.x/CELL)|0,0,G-1),clamp((q.y/CELL)|0,0,G-1))}
 const x0=Math.max(0,b[0]-2),y0=Math.max(0,b[1]-2),x1=Math.min(G-1,b[2]+2),y1=Math.min(G-1,b[3]+2);
 for(let j=y0;j<=y1;j++)work.fill(0,j*G+x0,j*G+x1+1);
 const got=emptyBox(),take=(c,i,j)=>{if(owner[c]!==p.id){setOwner(c,p.id);work[c]=2;grow(got,i,j)}};
 for(let k=1;k<p.trail.length;k++){const a=p.trail[k-1],c=p.trail[k],n=Math.max(1,Math.ceil(Math.hypot(c.x-a.x,c.y-a.y)/3));for(let s=0;s<=n;s++)disc(a.x+(c.x-a.x)*s/n,a.y+(c.y-a.y)*s/n,5.5,take)}
 let h=0,t=0;const push=c=>{if(work[c]!==1&&owner[c]!==p.id){work[c]=1;queue[t++]=c}};
 for(let i=x0;i<=x1;i++){push(y0*G+i);push(y1*G+i)}for(let j=y0;j<=y1;j++){push(j*G+x0);push(j*G+x1)}
 while(h<t){const c=queue[h++],i=c%G,j=(c/G)|0;if(i>x0)push(c-1);if(i<x1)push(c+1);if(j>y0)push(c-G);if(j<y1)push(c+G)}
 for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const c=j*G+i;if(work[c]!==1&&owner[c]!==p.id)take(c,i,j)}
 clearTrail(p);
 const gained=p.area-before;p.peak=Math.max(p.peak,pct(p));
 if(gained>0)emit('captured',p,gained,got,work);
 rebuild(p);checkLandless(p);
}

/* ---------- movement ---------- */
const OFFSETS=[0,.12,-.12,.28,-.28,.46,-.46,.68,-.68,.92,-.92,1.2,-1.2,1.5,-1.5,1.85,-1.85];
const inArena=(x,y)=>x>=HEAD&&y>=HEAD&&x<=W_-HEAD&&y<=W_-HEAD;
function clear(p,a,d){const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;return inArena(x,y)&&!(p.trail.length&&hitsTrail(p,p.x,p.y,x,y,SELF,GRACE))}
/* trapped by your own trail: retrace it until an opening appears (never crosses, never teleports, still cuttable) */
function retrace(p,d){
 const t=p.trail;
 while(d>0&&t.length){const l=t[t.length-1],gap=Math.hypot(l.x-p.x,l.y-p.y);
  if(gap>.01)p.a=Math.atan2(l.y-p.y,l.x-p.x);
  if(gap<=d){p.x=l.x;p.y=l.y;d-=gap;p.back+=gap;t.pop();p.len=t.length?t[t.length-1].s:0;p.chunks.length=t.length>1?((t.length-2)/16|0)+1:0;p.low=Math.min(p.low,t.length)}
  else{p.x+=(l.x-p.x)/gap*d;p.y+=(l.y-p.y)/gap*d;p.back+=d;d=0}}
 if(!t.length)return null;
 if(p.back<p.need)return undefined;
 for(const o of[0,.5,-.5,1,-1,1.57,-1.57,2.1,-2.1,2.7,-2.7,Math.PI]){const h=wrap(p.want+o);if(clear(p,h,34))return h}
 return undefined;
}
function move(p,dt){
 p.v+=(p.max-p.v)*(1-Math.exp(-dt*4));
 const ox=p.x,oy=p.y,d=p.v*dt;
 if(p.rewind){
  const h=retrace(p,d);
  if(h===null){p.rewind=false;clearTrail(p)}
  else if(h!==undefined){p.rewind=false;addPoint(p,p.x,p.y);p.a=h}
 }else{
  let a=wrap(p.a+clamp(wrap(p.want-p.a),-p.turn*dt,p.turn*dt));
  if(!clear(p,a,d)){
   /* never cross your own trail and never stall on a wall: take the nearest open heading */
   let found=null;const side=wrap(p.want-p.a)<0?-1:1;
   for(const o of OFFSETS){const c=wrap(a+o*side);if(clear(p,c,d)){found=c;break}}
   if(found===null){
    if(p.trail.length){p.rewind=true;p.back=0;p.deep=time-p.last<4?Math.min(p.deep+1,8):1;p.last=time;p.need=50*p.deep;emit('trapped',p)}
    else a=Math.atan2(W_/2-p.y,W_/2-p.x);
   }else a=found;
  }
  if(!p.rewind){p.a=a;p.x=clamp(ox+Math.cos(a)*d,HEAD,W_-HEAD);p.y=clamp(oy+Math.sin(a)*d,HEAD,W_-HEAD)}
 }
 /* swept collision against every rival trail */
 for(const q of players){if(q===p||!q.alive||!q.trail.length)continue;if(hitsTrail(q,ox,oy,p.x,p.y,CUT,0)){die(q,p,'cut');if(!p.alive)return}}
 /* head to head */
 for(const q of players){if(q===p||!q.alive||Math.hypot(q.x-p.x,q.y-p.y)>HEAD*1.7)continue;
  const ph=ownsAt(p,p.x,p.y),qh=ownsAt(q,q.x,q.y);
  if(ph&&!qh)die(q,p,'collision');else if(qh&&!ph){die(p,q,'collision');return}
  else if(p.trail.length||q.trail.length){const diff=p.len-q.len;if(Math.abs(diff)<20){die(q,p,'collision');die(p,q,'collision')}else if(diff>0)die(p,q,'collision');else die(q,p,'collision');if(!p.alive)return}}
 if(p.rewind){if(ownsAt(p,p.x,p.y)){p.rewind=false;clearTrail(p)}}
 else if(ownsAt(p,p.x,p.y)){if(p.trail.length)capture(p)}
 else if(!p.trail.length){addPoint(p,ox,oy);emit('left',p)}
 else{const l=p.trail[p.trail.length-1];if(Math.hypot(p.x-l.x,p.y-l.y)>=SPACING)addPoint(p,p.x,p.y)}
}

/* ---------- AI ---------- */
function nearestHome(p){let bd=1e18,bx=p.x,by=p.y;for(const c of p.inner){if(owner[c]!==p.id)continue;const x=(c%G+.5)*CELL,y=(((c/G)|0)+.5)*CELL,d=(x-p.x)**2+(y-p.y)**2;if(d<bd){bd=d;bx=x;by=y}}
 for(let i=0;i<p.edge.length;i+=2){const e=p.edge[i],d=(e[0]-p.x)**2+(e[1]-p.y)**2;if(d<bd&&ownsNear(p,e[0],e[1])){bd=d;bx=e[0];by=e[1]}}
 if(bd===1e18){const b=p.box;bx=(b[0]+b[2])/2*CELL;by=(b[1]+b[3])/2*CELL;bd=(bx-p.x)**2+(by-p.y)**2}
 return{x:bx,y:by,d:Math.sqrt(bd)}}
function ownsNear(p,x,y){return ownsAt(p,x+5,y)||ownsAt(p,x-5,y)||ownsAt(p,x,y+5)||ownsAt(p,x,y-5)}
function planLoop(p){
 const st=STYLES[p.style],df=DIFF[env.diff()];let bs=-1e9,out=p.a;
 for(let k=0;k<14;k++){const a=rnd(-Math.PI,Math.PI);let s=rnd(0,5)-Math.abs(wrap(a-p.a))*1.5;
  for(let d=50;d<=420;d+=46){const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;if(!inArena(x,y)){s-=5;continue}const o=owner[cellOf(x,y)];if(o!==p.id)s+=o?st.raid*(byId(o).ai?1:df.aggr):1.3}
  if(s>bs){bs=s;out=a}}
 const len=rnd(st.loop[0],st.loop[1])*df.size,wide=len*rnd(.45,.95),side=Math.random()<.5?1:-1;
 /* points along a rounded lobe */
 const way=[[.65,0],[1,.3],[1,.75],[.65,1],[.2,.95]].map(([f,s])=>{const x=p.x+Math.cos(out)*len*f+Math.cos(out+side*Math.PI/2)*wide*s,y=p.y+Math.sin(out)*len*f+Math.sin(out+side*Math.PI/2)*wide*s;return[clamp(x,50,W_-50),clamp(y,50,W_-50)]});
 p.ai.way=way;p.ai.i=0;p.ai.age=0;
}
function think(p){
 const a=p.ai,st=STYLES[p.style],df=DIFF[env.diff()],out=p.trail.length>0;
 if(!out){if(a.mode==='return'){a.mode='home';a.way=null}a.blind=Math.random()<df.blind}
 /* hunt exposed trails */
 let prey=null,pd=1e9,px=0,py=0;
 for(const q of players){if(q===p||!q.alive||!q.trail.length)continue;for(let i=0;i<q.trail.length;i+=3){const t=q.trail[i],d=Math.hypot(t.x-p.x,t.y-p.y);if(d<pd){pd=d;prey=q;px=t.x;py=t.y}}}
 let goal=null;
 if(prey&&pd<df.hunt){if(a.prey!==prey.id){a.prey=prey.id;a.keen=Math.random()<st.aggr*df.aggr}if(a.keen&&p.len<750)goal=[px,py]}else a.prey=0;
 if(out&&!goal){
  const home=nearestHome(p);
  if(a.mode!=='return'&&!a.blind){let threat=1e9;
   for(const q of players){if(q===p||!q.alive)continue;threat=Math.min(threat,Math.hypot(q.x-p.x,q.y-p.y));for(let i=0;i<p.trail.length;i+=5)threat=Math.min(threat,Math.hypot(p.trail[i].x-q.x,p.trail[i].y-q.y))}
   if(threat<home.d+st.caution)a.mode='return'}
  if(p.len>st.loop[1]*3.4*df.size)a.mode='return';
  if(a.mode==='return')goal=[home.x,home.y];
 }
 if(!goal){
  if(!a.way)planLoop(p);
  a.age+=df.think;
  let w=a.way[a.i];
  if(Math.hypot(w[0]-p.x,w[1]-p.y)<55||a.age>4){a.i++;a.age=0;if(a.i>=a.way.length){if(p.trail.length){a.mode='return';const h=nearestHome(p);a.way=null;goal=[h.x,h.y]}else planLoop(p)}}
  if(!goal)goal=a.way[a.i];
 }
 let h=Math.atan2(goal[1]-p.y,goal[0]-p.x);
 if(p.style==='drifter'&&a.mode!=='return')h+=Math.sin(time*3+p.id)*.6;
 /* steer around walls and own trail before reaching them */
 for(const o of [0,.4,-.4,.85,-.85,1.35,-1.35,1.9,-1.9,2.5,-2.5]){if(clear(p,h+o,62)){h+=o;break}}
 p.want=wrap(h);
}

function update(dt){
 time+=dt;
 for(const p of players){
  if(!p.alive){if(p.ai&&time>=p.respawnAt)spawn(p);continue}
  if(p.ai){p.ai.t-=dt;if(p.ai.t<=0){p.ai.t=DIFF[env.diff()].think;think(p)}}
  move(p,dt);
 }
 let n=0;for(const p of players)if(p.alive&&p.dirty&&time-p.built>.12&&n<3){rebuild(p);n++}
}


return{W_,CELL,G,TOTAL,STEP,TAU,HEAD,CUT,PALETTE,NAMES,SKINS,STYLES,DIFF,rnd,clamp,wrap,cellOf,owner,work,players,
 get time(){return time},set time(v){time=v},byId,pct,ownsAt,grow,emptyBox,setOwner,disc,clearTrail,addPoint,hitsTrail,outline,rebuild,makePlayer,spawn,reset,die,checkLandless,capture,move,think,update};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createEngine;else root.createEngine=createEngine;
})(typeof globalThis!=='undefined'?globalThis:this);
