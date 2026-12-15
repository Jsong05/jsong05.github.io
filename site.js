const $=s=>document.querySelector(s), reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const renders=[[22,'Board shown open and folded'],[27,'Deck and underside views'],[34,'Three stages of the fold'],[32,'End views of the folded board']];
const dlg=$('dialog'),page=$('#page');
const hinge=$('#hinge'),track=$('#fold-seek'),foldButton=$('#fold-toggle'),art=$('.boardart');
let progress=0,dir=1,playing=false,drag,zoom=1,raf,seekFrame;
// Each half contains the same CAD frames in opposite order. Direction
// changes map to the matching frame, including during a partial fold.
const fps=48,last=224/fps,total=449/fps;
function poseBoard(value){
 progress=Math.max(0,Math.min(1,value));
 track.value=Math.round(progress*1000);
 const pct=Math.round(progress*100);
 track.setAttribute('aria-valuetext',pct===0?'Open':pct===100?'Folded':pct+'% folded');
 let t=Math.min(1,progress/.21);
 hinge.style.setProperty('--size',1+(zoom-1)*(1-t*t*(3-2*t)));
}
new ResizeObserver(()=>{
 zoom=Math.max(1,Math.min(2.3,art.clientWidth/Math.max(1,art.clientHeight)*820/1200));
 poseBoard(progress);
}).observe(art);
function boardUI(){
 foldButton.querySelector('span').textContent=playing?'Pause':dir>0?'Fold board':'Unfold board';
 foldButton.querySelector('use').setAttribute('href',playing?'#pause':'#play');
}
function stopBoard(){
 playing=false;cancelAnimationFrame(raf);cancelAnimationFrame(seekFrame);hinge.pause();boardUI()
}
function setBoard(value){
 const prev=progress;
 stopBoard();poseBoard(value);
 if(progress===0)dir=1;else if(progress===1)dir=-1;else if(progress!==prev)dir=progress>prev?1:-1;
 boardUI();
 seekFrame=requestAnimationFrame(()=>{hinge.currentTime=progress*last});
}
function advance(){
 if(!playing)return;
 const t=hinge.currentTime;
 const next=dir===1?t/last:(total-t)/last;
 if(hinge.ended||(dir===1?t>=last:t>=total)){
   setBoard(dir===1?1:0);return
 }
 poseBoard(next);raf=requestAnimationFrame(advance);
}
function runBoard(direction){
 stopBoard();dir=direction;
 if((dir===1&&progress===1)||(dir===-1&&progress===0)){setBoard(progress);return}
 hinge.currentTime=dir===1?progress*last:total-progress*last;
 playing=true;boardUI();
 hinge.play().catch(error=>{if(error.name!=='AbortError')stopBoard()});
 raf=requestAnimationFrame(advance)
}
foldButton.onclick=()=>playing?stopBoard():runBoard(dir);
$('#riding').onclick=()=>runBoard(-1);
$('#carry').onclick=()=>runBoard(1);
track.oninput=()=>setBoard(+track.value/1000);
art.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return;
 art.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,p:progress,wasPlaying:playing,moved:false};
};
art.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 let dx=e.clientX-drag.x;
 if(!drag.moved&&Math.abs(dx)<4)return;
 drag.moved=true;setBoard(drag.p+dx/(art.clientWidth*.63))
};
art.onpointerup=e=>{
 if(drag?.id===e.pointerId&&!drag.moved)foldButton.click();
 drag=null;
};
art.onlostpointercapture=()=>drag=null;
hinge.onloadedmetadata=()=>{if(!playing)hinge.currentTime=progress*last};
hinge.onerror=()=>{foldButton.querySelector('span').textContent='Watch film';foldButton.onclick=()=>$('[data-open=fold]').click();$('.fold-controls').hidden=true};
boardUI();
function setupRenders(){
 let index=0;
 const pic=$('#board');
 function change(delta){
  index=(index+delta+renders.length)%renders.length;
  const [num,alt]=renders[index];pic.src='assets/board'+num+'.png';pic.alt='eFold concept. '+alt;
  $('#count').textContent=(index+1)+' / '+renders.length;
  if(!reduced)pic.animate([{opacity:.35,transform:'translateX('+delta*9+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:320,easing:'ease-out'});
 }
 $('.prev').onclick=()=>change(-1);$('.next').onclick=()=>change(1);
 let startX;
 pic.draggable=false;pic.style.touchAction='pan-y';
 pic.onpointerdown=e=>{startX=e.clientX;pic.setPointerCapture(e.pointerId)};
 pic.onpointerup=e=>{if(Math.abs(startX-e.clientX)>36)change(Math.sign(startX-e.clientX))};
}
const bench=$('#bench'),benchButton=$('#bench-toggle');
let visibleArm=false,autoArm=!reduced;
function syncArm(){
 if(autoArm&&visibleArm&&!document.hidden&&!dlg.open)bench.play().catch(()=>{});
 else bench.pause()
}
function updateArm(){
 benchButton.querySelector('use').setAttribute('href',bench.paused?'#play':'#pause');
 benchButton.setAttribute('aria-label',(bench.paused?'Play':'Pause')+' prototype video')
}
bench.onplay=bench.onpause=updateArm;
benchButton.onclick=()=>{autoArm=bench.paused;visibleArm=true;syncArm()};
new IntersectionObserver(([e])=>{visibleArm=e.intersectionRatio>=.35;syncArm()},{threshold:[0,.35]}).observe(bench);
document.addEventListener('visibilitychange',()=>{syncArm();if(document.hidden)stopBoard()});
document.querySelectorAll('[data-open]').forEach(btn=>btn.onclick=()=>{
 page.replaceChildren($('#'+btn.dataset.open).content.cloneNode(true));
 if(btn.dataset.open==='fold')setupRenders();
 dlg.showModal();dlg.scrollTop=0;stopBoard();syncArm();
 const movie=page.querySelector('video'),chaps=[...page.querySelectorAll('[data-time]')];
 for(const b of chaps)b.onclick=()=>{movie.currentTime=+b.dataset.time;movie.play().catch(()=>{})};
 movie.ontimeupdate=()=>chaps.forEach((b,i)=>b.setAttribute('aria-pressed',movie.currentTime>=+b.dataset.time&&(!chaps[i+1]||movie.currentTime<+chaps[i+1].dataset.time)));
 if('details' in btn.dataset){
   const story=page.querySelector('.story');
   dlg.scrollTop=story.offsetTop-68;
   movie.addEventListener('loadedmetadata',()=>{if(dlg.open&&page.contains(story))dlg.scrollTop=story.offsetTop-68},{once:true});
 }
 else if(!reduced)movie.play().catch(()=>{});
});
$('.close').onclick=()=>dlg.close();
dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
dlg.onclose=()=>{page.querySelector('video')?.pause();page.replaceChildren();syncArm()};
const beam=$('#beam'),panel=$('.laser'),ctx=beam.getContext('2d');
let tx=.53,ty=.59;
function scan(){
 const ratio=Math.min(devicePixelRatio,2),w=beam.clientWidth,h=beam.clientHeight;
 if(!w)return;
 beam.width=Math.round(w*ratio);beam.height=Math.round(h*ratio);
 ctx.scale(ratio,ratio);const x=w*tx,y=h*ty;
 const glow=(x,y,r,c)=>{let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)};
 ctx.globalCompositeOperation='lighter';
 for(let i=0;i<54;i++){
 const a=(i-28)/27;
 ctx.beginPath();
 for(let j=-1;j<=102;j++){
 const u=j*w/100,dx=(u-x)/w;
 const v=y+h*(a*.145+.09*Math.sin(4.3*dx+a*.48)-.066*Math.cos(6*dx-a*1.3)+.064)-h*.052*Math.exp(-dx*dx*62)*Math.cos(a*2);
 ctx.lineTo(u,v);
 }
 ctx.lineWidth=.68;ctx.strokeStyle='rgba('+(a>0?'56,99,228':'89,151,255')+','+(.33*(1-a*a)+.025)+')';ctx.stroke()
 }
 const py=y-.054*h;glow(x,py,w*.24,'#1a4097');glow(x,py,w*.09,'#317fff');glow(x,py,w*.045,'#5cd7ff');
 for(let [n,alpha] of [[34,.08],[13,.18],[4,.55],[1.3,1]]){
 let g=ctx.createLinearGradient(x-60,0,x,py);g.addColorStop(0,'transparent');g.addColorStop(.38,'rgba(62,92,249,0.06)');g.addColorStop(1,'rgba(139,213,255,'+alpha+')');ctx.beginPath();ctx.moveTo(x-w*.2,-12);ctx.lineTo(x,py);ctx.strokeStyle=g;ctx.lineWidth=n;ctx.stroke()
 }
 ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(x,py,5,2,-.1,0,Math.PI*2);ctx.fill();
 for(let i=1;i<65;i++){ctx.fillStyle='rgba(110,190,255,'+(.4+.35*Math.sin(i))+')';ctx.fillRect(x+Math.sin(35*i)*i*.75,py-Math.abs(Math.sin(i*2))*i,1.2,1.2)}
}
new ResizeObserver(scan).observe(beam);
if(!reduced){panel.onpointermove=e=>{let b=panel.getBoundingClientRect();tx=.27+.5*(e.clientX-b.left)/b.width;ty=.52+.14*(e.clientY-b.top)/b.height;requestAnimationFrame(scan)};panel.onpointerleave=()=>{tx=.53;ty=.59;scan()}}
let loaded=false;
function fallback(){
 const v=document.createElement('video');v.src='assets/trek.mp4#t=61';v.playsInline=true;v.muted=true;v.controls=true;
 $('.climb').hidden=true;$('#cut').hidden=true;
 $('#viewer').setAttribute('aria-label','TerraTrek stair climb video');$('#viewer').replaceChildren(v);$('#drive').disabled=false;$('#drive').textContent='Watch climb';$('#drive').onclick=()=>$('[data-open=trek]').click();
}
new IntersectionObserver(([e],obs)=>{if(!e.isIntersecting||loaded)return;loaded=true;obs.disconnect();
 let js=document.createElement('script');js.src='assets/assembly.js';js.onerror=fallback;document.body.append(js)
},{rootMargin:'400px'}).observe($('#viewer'));
