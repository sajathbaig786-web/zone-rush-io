/* Seven generated maps and the player skins. */
const MAPS={
 valley:{name:'Green Valley',blurb:'Meadows, flowers and ponds',base:'#9fd878',edge:'#4f8f45',out:'#6fae58',amb:'leaf'},
 desert:{name:'Desert World',blurb:'Rolling dunes and cacti',base:'#f0d196',edge:'#b9813f',out:'#d9ad6c',amb:'sand'},
 ocean:{name:'Ocean World',blurb:'Waves, reefs and bubbles',base:'#8fd9ee',edge:'#1c7fb0',out:'#3ba9cf',amb:'bubble'},
 snow:{name:'Snow Kingdom',blurb:'Drifts, pines and snowfall',base:'#eef5fd',edge:'#7fa6d6',out:'#bcd3ee',amb:'snow'},
 neon:{name:'Neon City',blurb:'Glowing blocks and streets',base:'#251b4d',edge:'#ff4fd8',out:'#120c2c',amb:'spark',dark:true},
 space:{name:'Space Arena',blurb:'Stars, nebulae and planets',base:'#0d1030',edge:'#7b8cff',out:'#05061a',amb:'star',dark:true},
 candy:{name:'Candy Land',blurb:'Sprinkles and lollipops',base:'#ffd9ec',edge:'#ec6aac',out:'#f5aed2',amb:'sprinkle'}};

/* ---------- map art (generated, seeded) ---------- */
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(h,k,to=0)=>`rgb(${rgb(h).map(v=>Math.round(v*k+to*(1-k))).join(',')})`;
function paintMap(id,size){
 const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d'),m=MAPS[id];
 let seed=Object.keys(MAPS).indexOf(id)*977+13;const R=(a=0,b=1)=>{seed=(seed*16807)%2147483647;return a+seed/2147483647*(b-a)};
 x.scale(size/W_,size/W_);x.fillStyle=m.base;x.fillRect(0,0,W_,W_);
 const circle=(px,py,r,col)=>{x.fillStyle=col;x.beginPath();x.arc(px,py,Math.max(0,r),0,TAU);x.fill()};
 const many=(n,fn)=>{for(let i=0;i<n;i++)fn(R(0,W_),R(0,W_),i)};
 const blob=(px,py,r,col)=>{const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,col);g.addColorStop(1,col.replace(/[\d.]+\)$/,'0)'));x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2)};
 const poly=(pts,col)=>{x.fillStyle=col;x.beginPath();pts.forEach((p,i)=>x[i?'lineTo':'moveTo'](p[0],p[1]));x.fill()};
 x.lineCap='round';
 if(id==='valley'){
  many(70,(a,b,i)=>blob(a,b,R(90,260),i%2?'rgba(190,235,120,.7)':'rgba(88,170,80,.45)'));
  many(7,(a,b)=>{x.fillStyle='#e6d9a2';x.beginPath();x.ellipse(a,b,96,66,R(0,3),0,TAU);x.fill();circle(a,b,52,'#6cc7e8');circle(a-12,b-10,22,'#9bdcf2')});
  x.strokeStyle='rgba(62,140,58,.55)';x.lineWidth=3.5;many(1100,(a,b)=>{x.beginPath();x.moveTo(a-7,b-8);x.lineTo(a,b+3);x.lineTo(a+7,b-9);x.stroke()});
  many(300,(a,b,i)=>{const col=['#fff','#ffd43b','#ff8fb8','#c9a7ff'][i%4];for(let k=0;k<5;k++)circle(a+Math.cos(k*1.257)*7,b+Math.sin(k*1.257)*7,5,col);circle(a,b,4,'#f59f00')});
  many(75,(a,b)=>{circle(a+12,b+16,30,'rgba(30,80,30,.22)');circle(a,b,29,'#459c4a');circle(a-8,b-8,19,'#62b85c');circle(a-12,b-12,8,'#86d075')});
 }else if(id==='desert'){
  for(let k=0;k<75;k++){const a=R(-100,W_),b=R(0,W_),w=R(180,520),h=R(30,95);x.fillStyle='rgba(205,153,84,.35)';x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+w/2,b-h,a+w,b);x.quadraticCurveTo(a+w/2,b-h*.35,a,b);x.fill();x.strokeStyle='rgba(255,240,205,.85)';x.lineWidth=6;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+w/2,b-h,a+w,b);x.stroke()}
  many(2600,(a,b,i)=>circle(a,b,R(1.5,4),i%3?'rgba(176,122,60,.35)':'rgba(255,246,220,.7)'));
  many(55,(a,b)=>{x.strokeStyle='rgba(110,75,35,.2)';x.lineWidth=18;x.beginPath();x.moveTo(a+4,b+26);x.lineTo(a+40,b+36);x.stroke();x.strokeStyle='#4e9a62';x.lineWidth=17;x.beginPath();x.moveTo(a,b+28);x.lineTo(a,b-38);x.moveTo(a,b);x.lineTo(a-22,b);x.lineTo(a-22,b-22);x.moveTo(a,b+10);x.lineTo(a+22,b+10);x.lineTo(a+22,b-14);x.stroke()});
  many(90,(a,b)=>{circle(a+5,b+7,R(12,24),'rgba(110,75,35,.2)');circle(a,b,15,'#c39263');circle(a-4,b-4,7,'#d9ad7e')});
 }else if(id==='ocean'){
  many(60,(a,b,i)=>blob(a,b,R(120,330),i%2?'rgba(40,150,200,.5)':'rgba(190,245,245,.6)'));
  x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=5;many(520,(a,b)=>{x.beginPath();x.moveTo(a-30,b);x.quadraticCurveTo(a-15,b-14,a,b);x.quadraticCurveTo(a+15,b+14,a+30,b);x.stroke()});
  many(34,(a,b)=>{circle(a,b,78,'rgba(255,255,255,.35)');circle(a,b,62,'#f4dfa8');for(let k=0;k<6;k++)circle(a+R(-35,35),b+R(-35,35),R(9,18),['#ff7f72','#ffa94d','#c77dff','#38b2a0'][k%4])});
  many(80,(a,b)=>{const d=R(0,1)<.5?1:-1;x.fillStyle='#ffa033';x.beginPath();x.ellipse(a,b,17,9,0,0,TAU);x.fill();poly([[a-d*13,b],[a-d*29,b-11],[a-d*29,b+11]],'#ff8426');circle(a+d*8,b-2,2.5,'#223')});
 }else if(id==='snow'){
  many(70,(a,b,i)=>blob(a,b,R(100,280),i%2?'rgba(190,214,245,.65)':'rgba(255,255,255,.95)'));
  x.strokeStyle='rgba(145,180,225,.4)';x.lineWidth=7;many(120,(a,b)=>{x.beginPath();x.arc(a,b+55,R(50,90),4,5.4);x.stroke()});
  many(900,(a,b)=>circle(a,b,R(2,4.5),'rgba(150,190,235,.55)'));
  many(95,(a,b)=>{x.fillStyle='rgba(80,110,160,.18)';x.beginPath();x.ellipse(a+20,b+32,34,11,0,0,TAU);x.fill();for(let k=0;k<3;k++){const w=34-k*8,t=b+26-k*21;poly([[a-w,t],[a,t-34],[a+w,t]],'#3f7f78');poly([[a-w*.45,t-19],[a,t-34],[a+w*.45,t-19]],'#fff')}});
  many(14,(a,b)=>{circle(a,b+20,28,'#fff');circle(a,b-16,19,'#fff');circle(a-6,b-20,3,'#334');circle(a+6,b-20,3,'#334');poly([[a,b-15],[a+17,b-11],[a,b-9]],'#ff922b')});
 }else if(id==='neon'){
  for(let j=0;j<10;j++)for(let i=0;i<10;i++){const a=i*300+35,b=j*300+35;x.fillStyle=['#2f2263','#33245c','#29275f'][(i+j)%3];x.fillRect(a,b,230,230);
   for(let k=0;k<3;k++){const px=a+R(10,140),py=b+R(10,140),w=R(40,90),h=R(40,90),col=['#37e8ff','#ff4fd8','#ffd23f','#8f7bff'][(R(0,4))|0];x.fillStyle=col+'1f';x.fillRect(px,py,w,h);x.strokeStyle=col+'99';x.lineWidth=4;x.strokeRect(px,py,w,h);x.fillStyle=col+'cc';for(let n=0;n<4;n++)x.fillRect(px+R(6,w-14),py+R(6,h-14),8,8)}}
  x.strokeStyle='rgba(120,230,255,.45)';x.lineWidth=4;x.setLineDash([26,24]);for(let i=0;i<=10;i++){x.beginPath();x.moveTo(i*300,0);x.lineTo(i*300,W_);x.moveTo(0,i*300);x.lineTo(W_,i*300);x.stroke()}x.setLineDash([]);
 }else if(id==='space'){
  many(26,(a,b,i)=>blob(a,b,R(220,520),['rgba(120,70,230,.34)','rgba(40,130,220,.3)','rgba(220,70,160,.24)'][i%3]));
  many(2100,(a,b,i)=>circle(a,b,i%17?R(1,2.8):R(3.5,5.5),i%5?'rgba(255,255,255,.8)':'#ffe9a8'));
  many(13,(a,b,i)=>{const r=R(32,82),col=['#e8825a','#5aa9e8','#b97be8','#5ed1a8'][i%4];blob(a,b,r*1.9,'rgba(160,180,255,.22)');circle(a,b,r,col);circle(a+r*.24,b+r*.24,r*.7,'rgba(10,8,40,.28)');circle(a-r*.35,b-r*.3,r*.18,'rgba(255,255,255,.4)');if(i%3===0){x.strokeStyle='rgba(255,230,180,.75)';x.lineWidth=8;x.beginPath();x.ellipse(a,b,r*1.65,r*.45,-.4,0,TAU);x.stroke()}});
 }else{
  x.strokeStyle='rgba(255,255,255,.45)';x.lineWidth=70;for(let k=-W_;k<W_*2;k+=260){x.beginPath();x.moveTo(k,0);x.lineTo(k+W_,W_);x.stroke()}
  many(1300,(a,b,i)=>{const t=R(0,TAU);x.strokeStyle=['#ff6f9f','#ffb648','#5ccfb0','#8e8cff','#fff'][i%5];x.lineWidth=7;x.beginPath();x.moveTo(a,b);x.lineTo(a+Math.cos(t)*18,b+Math.sin(t)*18);x.stroke()});
  many(62,(a,b,i)=>{x.strokeStyle='#fff';x.lineWidth=10;x.beginPath();x.moveTo(a,b);x.lineTo(a+34,b+62);x.stroke();const col=['#ff5c8a','#7c6cf0','#2fc4b2','#ff9f43'][i%4];circle(a+7,b+10,38,'rgba(150,50,110,.18)');circle(a,b,38,col);x.strokeStyle='#fff';x.lineWidth=7;x.beginPath();for(let t=0;t<14;t+=.3)x.lineTo(a+Math.cos(t)*t*2.5,b+Math.sin(t)*t*2.5);x.stroke()});
  many(70,(a,b,i)=>{circle(a+5,b+7,23,'rgba(150,50,110,.16)');circle(a,b,23,['#b8835a','#ff9ac4','#8fe3d0'][i%3]);circle(a,b,8,'#ffd9ec')});
 }
 return c;
}
let ground=null,groundId='';
const lowMem=(navigator.deviceMemory||8)<=4;
function useMap(id){if(groundId!==id){ground=paintMap(id,lowMem?1024:1500);groundId=id;amb=[]}}

/* ---------- skins ---------- */
function drawSkin(c,skin,col,x,y,a,r,t){
 c.save();c.translate(x,y);
 const circle=(px,py,rr,f)=>{c.fillStyle=f;c.beginPath();c.arc(px,py,rr,0,TAU);c.fill()};
 circle(2,6,r,'rgba(20,20,50,.25)');
 c.rotate(a);
 if(skin==='kitty'){c.fillStyle=col;for(const s of[-1,1]){c.beginPath();c.moveTo(-r*.15,s*r*.75);c.lineTo(r*.15,s*r*1.55);c.lineTo(r*.8,s*r*.55);c.fill()}}
 if(skin==='robot'){c.fillStyle=col;c.beginPath();for(const[px,py]of[[-1,-.65],[-.65,-1],[.65,-1],[1,-.65],[1,.65],[.65,1],[-.65,1],[-1,.65]])c.lineTo(px*r,py*r);c.fill()}else circle(0,0,r,col);
 c.strokeStyle='#fff';c.lineWidth=r*.17;c.stroke();
 if(skin==='ring'){c.beginPath();c.arc(0,0,r*.55,0,TAU);c.stroke();circle(0,0,r*.22,'#fff')}
 else if(skin==='star'){c.rotate(t*2);c.fillStyle='#fff';c.beginPath();for(let i=0;i<10;i++){const q=i*Math.PI/5,k=i%2?r*.3:r*.7;c.lineTo(Math.cos(q)*k,Math.sin(q)*k)}c.fill()}
 else if(skin==='planet'){circle(-r*.25,-r*.25,r*.28,'rgba(255,255,255,.55)');c.rotate(.6);c.strokeStyle='#fff';c.lineWidth=r*.2;c.beginPath();c.ellipse(0,0,r*1.45,r*.42,0,0,TAU);c.stroke()}
 else if(skin==='robot'){c.fillStyle='#16203f';c.fillRect(r*.1,-r*.65,r*.5,r*1.3);circle(r*.36,-r*.3,r*.14,'#6ff7ff');circle(r*.36,r*.3,r*.14,'#6ff7ff')}
 else{for(const s of[-1,1]){circle(r*.35,s*r*.38,r*.29,'#fff');circle(r*.45,s*r*.38,r*.15,'#1a1d3d')}}
 c.restore();
}

