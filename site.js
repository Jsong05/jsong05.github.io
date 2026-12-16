const $=s=>document.querySelector(s), reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const renders=[[22,'Board shown open and folded'],[27,'Deck and underside views'],[34,'Three stages of the fold'],[32,'End views of the folded board']];
const dlg=$('dialog'),page=$('#page');
const hinge=$('#hinge'),track=$('#fold-seek'),foldButton=$('#fold-toggle'),art=$('.boardart');
const rx1=$('#rx1'),boardLabel=$('#board-label'),showRx=$('#show-rx1'),foldControls=$('.fold-controls');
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
function showStudy(study){
 rx1.hidden=study;
 $('#board-intro').classList.toggle('concealed',study);
 $('#fold-note').hidden=!study;
 hinge.hidden=showRx.hidden=foldControls.hidden=!study;
 art.classList.toggle('study',study);
 art.title=study?'Drag left or right to fold and unfold':'';
 boardLabel.textContent=study?'Original eFold CAD':'Zephyr RX-1 · The team’s later design';
 if(study&&!hinge.hasAttribute('src'))hinge.src=hinge.dataset.src;
}
foldButton.onclick=()=>{
 if(hinge.hidden)showStudy(true);
 playing?stopBoard():runBoard(dir);
};
showRx.onclick=()=>{
 setBoard(0);showStudy(false);foldButton.focus({preventScroll:true});
};
$('#riding').onclick=()=>runBoard(-1);
$('#carry').onclick=()=>runBoard(1);
track.oninput=()=>setBoard(+track.value/1000);
art.onpointerdown=e=>{
 if(hinge.hidden||!e.isPrimary||e.button!==0)return;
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
hinge.onerror=()=>{stopBoard();showStudy(false);foldButton.querySelector('span').textContent='Watch film';foldButton.onclick=()=>$('[data-open=fold]').click()};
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
function setupFilms(){
 const videos=[...page.querySelectorAll('video')];
 const picks=[...page.querySelectorAll('[data-film]')];
 for(const movie of videos){
  const chapters=[...movie.parentElement.querySelectorAll('[data-time]')];
  const update=()=>chapters.forEach((b,i)=>b.setAttribute('aria-pressed',movie.currentTime>=+b.dataset.time&&(!chapters[i+1]||movie.currentTime<+chapters[i+1].dataset.time)));
  for(const b of chapters)b.onclick=()=>{movie.currentTime=+b.dataset.time;movie.play().catch(()=>{})};
  movie.ontimeupdate=update;update();
 }
 for(const pick of picks)pick.onclick=()=>{
  if(pick.getAttribute('aria-pressed')==='true')return;
  for(const btn of picks)btn.setAttribute('aria-pressed',btn===pick);
  for(const movie of videos){
   const reel=movie.closest('[data-reel]');
   reel.hidden=reel.dataset.reel!==pick.dataset.film;
   if(reel.hidden)movie.pause();
   else if(!reduced)movie.play().catch(()=>{});
   else if(!movie.readyState)movie.preload='metadata';
  }
 };
 return videos[0];
}
function compareCraters(selected){
 const samples=[...document.querySelectorAll('.samples button')];
 const picture=page.querySelector('.micro-zoom'), group=page.querySelector('.chapters');
 function show(sample){
  const caption=document.createElement('p');
  caption.textContent=sample.querySelector('span').textContent+' · '+sample.querySelector('strong').textContent+' maximum depth';
  picture.replaceChildren(sample.querySelector('svg').cloneNode(true),caption);
  samples.forEach((item,i)=>group.children[i].setAttribute('aria-pressed',item===sample));
 }
 for(const sample of samples){
  const button=document.createElement('button');
  button.textContent=sample.querySelector('span').textContent;
  button.onclick=()=>show(sample);
  group.append(button)
 }
 show(selected)
}
document.querySelectorAll('[data-open]').forEach(btn=>btn.onclick=()=>{
 page.replaceChildren($('#'+btn.dataset.open).content.cloneNode(true));
 if(btn.dataset.open==='fold')setupRenders();
 dlg.showModal();dlg.scrollTop=0;stopBoard();syncArm();
 if(btn.dataset.open==='micrograph'){compareCraters(btn);return}
 const movie=setupFilms();
 if('details' in btn.dataset){
   const story=page.querySelector('.story');
   dlg.scrollTop=story.offsetTop-68;
   movie.addEventListener('loadedmetadata',()=>{if(dlg.open&&page.contains(story))dlg.scrollTop=story.offsetTop-68},{once:true});
 }
 else if(!reduced)movie.play().catch(()=>{});
});
$('.close').onclick=()=>dlg.close();
dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
dlg.onclose=()=>{page.querySelectorAll('video').forEach(v=>v.pause());page.replaceChildren();syncArm()};
// A single silent film is the clock for the prototype and CAD sequence.
// The live 3D canvas covers its CAD portion on devices with WebGL.
function setupClimb(model){
 const view=$('#viewer'), film=$('#climb-film'), drive=$('#drive'), all=$('#full-cad');
 const slider=$('#climb-seek'), count=$('#stepcount'), cut=$('#cut'), stage=$('#trek-stage');
 const end=16, transition=3, fade=.4, cadSpeed=12;
 const original=view.getAttribute('aria-label');
 let full=false, moving=!reduced, shown=false, physical, raf, previous=0, position=0;
 let lastModelTime=-1,seeds=0;
 const limit=()=>full?model.finish/10:end;
 const clock=seconds=>'0:'+String(Math.floor(seconds)).padStart(2,'0');
 function present(t){
  position=Math.max(0,Math.min(limit(),t));
  const real=!full&&position<transition;
  if(physical!==real){
   physical=real;
   view.classList.toggle('in-test',real||!model);
   view.setAttribute('aria-label',real?'TerraTrek prototype climbing the wooden stairs':full?'Full CAD climb. Drag or use the arrow keys to rotate.':model?original:'TerraTrek CAD simulation climbing the stairs');
   stage.textContent=real?'Prototype · 8×':full?'CAD · 10×':model?'CAD · '+cadSpeed+'×':'CAD replay';
   cut.hidden=real||!model;
   count.classList.toggle('elapsed',real||!model);
  }
  if(model){
   const blend=full?1:Math.max(0,Math.min(1,(position-transition)/fade));
   model.canvas.style.opacity=blend*blend*(3-2*blend);
   // Match the recorded climb and reach the landing on the last frame.
   const at=full?position*10:model.finish-(end-position)*cadSpeed;
   if(!real&&at!==lastModelTime){seeds=model.render(at,full);lastModelTime=at}
  }
  const caption=real||!model?clock(position)+' / '+clock(end):full?seeds+' / 8 seeds':seeds+(seeds===1?' seed':' seeds');
  if(count.textContent!==caption)count.textContent=caption;
  slider.value=position;
  slider.setAttribute('aria-valuetext',(real?'Prototype':'CAD')+', '+Math.round(position)+' seconds, '+caption);
 }
 function tick(ms){
  if(full)present(position+Math.min(.09,(ms-previous)/1000));
  else present(film.currentTime);
  previous=ms;
  if(position>=limit()){moving=false;sync();return}
  raf=requestAnimationFrame(tick);
 }
 function sync(){
  cancelAnimationFrame(raf);
  const running=moving&&shown&&!document.hidden&&!dlg.open;
  if(running&&!full){
   film.play().catch(err=>{if(err.name!=='AbortError'&&!full){moving=false;sync()}});
  }else film.pause();
  if(running){previous=performance.now();raf=requestAnimationFrame(tick)}
  drive.textContent=moving?'Pause climb':position>=limit()?'Replay climb':position>0?'Resume climb':'Start climb';
 }
 function seek(t){
  if(!full)film.currentTime=t;
  present(t);
 }
 function selectMode(onlyCAD){
  full=onlyCAD;physical=undefined;lastModelTime=-1;
  all.textContent=full?'Video + CAD':'Full CAD';
  slider.max=limit();
  model?.reset();
  seek(0);sync();
 }
 drive.onclick=()=>{
  if(position>=limit()){model?.reset();seek(0)}
  moving=!moving;sync()
 };
 slider.oninput=()=>{moving=false;seek(+slider.value);sync()};
 all.onclick=()=>{moving=true;selectMode(!full)};
 film.onended=()=>{if(!full){present(end);moving=false;sync()}};
 film.onerror=()=>{
  if(model){moving=false;selectMode(true);all.hidden=true}
  else {drive.textContent='Watch test';drive.onclick=()=>$('[data-open=trek]').click()}
 };
 $('#loading')?.remove();
 all.hidden=!model;drive.disabled=false;$('.climb').hidden=false;
 selectMode(false);
 new IntersectionObserver(([e])=>{shown=e.intersectionRatio>=.45;sync()},{threshold:[0,.45]}).observe(view);
 new MutationObserver(sync).observe(dlg,{attributes:true,attributeFilter:['open']});
 document.addEventListener('visibilitychange',sync);
}
function fallback(){
 $('#viewer canvas')?.remove();
 setupClimb(null);
}
new IntersectionObserver(([e],obs)=>{
 if(!e.isIntersecting)return;
 obs.disconnect();
 $('#climb-film').preload='auto';
 const js=document.createElement('script');js.src='assets/assembly.js?v=2a25d5e3';js.onerror=fallback;document.body.append(js);
},{rootMargin:'400px'}).observe($('#viewer'));
