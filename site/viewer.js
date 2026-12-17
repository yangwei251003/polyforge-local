const canvas=document.querySelector('#viewer'),ctx=canvas.getContext('2d'),status=document.querySelector('#model-status');
let faces=[],yaw=.65,pitch=.65,last=null,center=[0,0,0],extent=1;
const transform=([x,y,z])=>{x=(x-center[0])/extent;y=(y-center[1])/extent;z=(z-center[2])/extent;const a=x*Math.cos(yaw)-y*Math.sin(yaw),b=x*Math.sin(yaw)+y*Math.cos(yaw);return[a,z*Math.cos(pitch)-b*Math.sin(pitch),b*Math.cos(pitch)+z*Math.sin(pitch)];};
const measure=document.querySelector('#measure'),slice=document.querySelector('#slice'),plane=document.querySelector('#plane');
function section(w,h){
 const x=+plane.value;
 const scale=Math.min(w/185,h/105);
 const ox=(w-150*scale)/2,oy=(h+60*scale)/2;
 ctx.lineWidth=2;ctx.strokeStyle='#2bb2a3';
 for(const tri of faces){
  const hits=[];
  tri.forEach((a,i)=>{
   const b=tri[(i+1)%3];
   if((a[0]<x)===(b[0]<x))return;
   const ratio=(x-a[0])/(b[0]-a[0]);
   hits.push([ox+(a[1]+ratio*(b[1]-a[1]))*scale,oy-(a[2]+ratio*(b[2]-a[2]))*scale]);
  });
  if(hits.length===2){ctx.beginPath();ctx.moveTo(...hits[0]);ctx.lineTo(...hits[1]);ctx.stroke();}
 }
}
function draw(){const ratio=Math.min(devicePixelRatio,2),w=canvas.clientWidth,h=canvas.clientHeight;canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);const scale=Math.min(w,h)*.78;
 if(measure.checked){
   const pixels=slice.checked?Math.min(w/185,h/105)*25:25*scale/extent;
   ctx.fillStyle='#155952';ctx.fillRect(14,12,pixels+78,28);
   ctx.fillStyle='white';ctx.fillRect(24,26,pixels,2);ctx.font='13px system-ui';ctx.fillText('25 mm',31+pixels,30);
 }
 if(slice.checked){section(w,h);return;}
 const mapped=faces.map(face=>{const points=face.map(transform);return{points,depth:points.reduce((n,p)=>n+p[2],0)/3};}).sort((a,b)=>a.depth-b.depth);
 for(const {points}of mapped){const [a,b,c]=points,u=b.map((n,i)=>n-a[i]),v=c.map((n,i)=>n-a[i]),normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...normal)||1,shade=Math.abs((normal[0]*.3+normal[1]*.5+normal[2]*.8)/len);ctx.fillStyle=`rgb(${Math.round(56+shade*70)},${Math.round(108+shade*90)},${Math.round(100+shade*65)})`;ctx.beginPath();points.forEach((p,i)=>{const x=w/2+p[0]*scale,y=h/2-p[1]*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.fill();}
}
const views={front:[0,0,'正视'],side:[Math.PI/2,0,'侧视'],top:[0,Math.PI/2,'俯视'],reset:[.65,.65,'初始视角']};
function rotate(y,p,name='自由视角'){
  yaw=y;pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,p));
  const degrees=r=>Math.round(180*r/Math.PI);
  document.querySelector('#view-status').textContent=name+' · 水平 '+degrees(yaw% (Math.PI*2))+'° · 俯仰 '+degrees(pitch)+'°';
  draw();
}
canvas.addEventListener('pointerdown',e=>{last=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{
  if(!last)return;
  rotate(yaw+(e.clientX-last[0])*.009,pitch+(e.clientY-last[1])*.009);
  last=[e.clientX,e.clientY];
});
canvas.addEventListener('lostpointercapture',()=>last=null);
canvas.addEventListener('keydown',e=>{
  const step=Math.PI/12;
  const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}[e.key];
  if(e.key==='Home')rotate(...views.reset);
  else if(delta)rotate(yaw+delta[0],pitch+delta[1]);
  else return;
  e.preventDefault();
});
document.querySelectorAll('[data-view],#reset').forEach(b=>b.addEventListener('click',()=>rotate(...views[b.dataset.view||'reset'])));
for(const el of [measure,slice,plane])el.oninput=()=>{
 plane.disabled=!slice.checked;
 document.querySelector('#mm').textContent=plane.value+' mm';
 draw();
};
new ResizeObserver(draw).observe(canvas);
try{const response=await fetch('shelf.stl');if(!response.ok)throw Error('STL unavailable');const text=await response.text(),vertices=[...text.matchAll(/vertex\s+([-+\deE.]+)\s+([-+\deE.]+)\s+([-+\deE.]+)/g)].map(m=>m.slice(1).map(Number));if(!vertices.length||vertices.some(p=>p.some(n=>!Number.isFinite(n))))throw Error('Invalid STL');for(let i=0;i<vertices.length;i+=3)faces.push(vertices.slice(i,i+3));const min=[0,1,2].map(i=>Math.min(...vertices.map(p=>p[i]))),max=[0,1,2].map(i=>Math.max(...vertices.map(p=>p[i])));center=min.map((v,i)=>(v+max[i])/2);extent=Math.max(...min.map((v,i)=>max[i]-v));status.textContent=`实际 STL 已载入 · ${faces.length} 三角面 · ${max.map((v,i)=>v-min[i]).join(' × ')} mm · 拖动或按方向键旋转，Home 重置`;draw();}catch(error){status.textContent=`模型加载失败：${error.message}`;}
