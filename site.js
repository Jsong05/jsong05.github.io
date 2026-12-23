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
 const action=page.querySelector('.fold-action');
 if(action)action.textContent=foldButton.querySelector('span').textContent;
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
function setupRenders(params){
 let index=0;
 const pic=$('#board');
 function change(delta){
  index=(index+delta+renders.length)%renders.length;
  const [num,alt]=renders[index];pic.src='/assets/board'+num+'.png';pic.alt='eFold concept. '+alt;
  $('#count').textContent=(index+1)+' / '+renders.length;
  updateQuery({render:index+1,demo:null,at:null});
  if(!reduced)pic.animate([{opacity:.35,transform:'translateX('+delta*9+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:320,easing:'ease-out'});
 }
 $('.prev').onclick=()=>change(-1);$('.next').onclick=()=>change(1);
 let startX;
 if(['1','2','3','4'].includes(params.get('render'))){
  change(+params.get('render')-1);
  requestAnimationFrame(()=>pic.closest('.renders')?.scrollIntoView({block:'center'}));
 }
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
// Move the existing viewers instead of starting a second WebGL renderer or decoder.
let releaseModel=()=>{};
function bringModel(id,params){
 const moves=[];
 function place(selector,dest){
  const node=$(selector), marker=document.createComment('viewer position');
  node.before(marker);
  page.querySelector(dest).append(node);
  moves.push(()=>marker.replaceWith(node));
 }
 let current=true;
 if(id==='fold'){
  const wasPhoto=hinge.hidden;
  place('#board-demo','.model-host');
  showStudy(true);boardUI();
  page.querySelector('.fold-action').onclick=()=>foldButton.click();
  if(!reduced&&progress===0)runBoard(1);
  if(wasPhoto)moves.push(()=>{setBoard(0);showStudy(false)});
 }else{
  const restoreTrek=window.rememberTrek();
  place('#trek-stage','.model-stage');place('#cut','.model-cut');
  place('#viewer','.model-host');place('.climb','.model-transport');place('#drive','.model-run');
  const hint=page.querySelector('.model-hint'), instructions=hint.textContent;
  hint.textContent='Loading the interactive assembly…';
  const cut=$('#cut');
  const cutChanged=()=>queueMicrotask(()=>{
   if(current)updateQuery({cut:cut.getAttribute('aria-pressed')==='true'?1:null});
  });
  cut.addEventListener('click',cutChanged);
  moves.push(()=>{cut.removeEventListener('click',cutChanged);restoreTrek()});
  window.launchTrekModel({autoplay:!reduced}).then(ok=>{
   if(!current)return;
   if(ok&&params?.get('cut')==='1')cut.click();
   hint.textContent=ok?instructions:'The 3D model is unavailable. Use Test to CAD to see the recorded climb.';
  });
 }
 releaseModel=()=>{
  current=false;
  if(id==='fold')stopBoard();
  moves.forEach(restore=>restore());
  releaseModel=()=>{};
 };
}
function inspectTrek(){
 const panel=page.querySelector('.cad-inspector'),host=panel.querySelector('.cad-host');
 const wait=host.firstElementChild,caption=page.querySelector('.cad-note');
 const buttons=[...panel.querySelectorAll('[data-inspect]')], [spread,turn]=panel.querySelectorAll('input');
 const reset=panel.querySelector('.cad-reset');
 let live=true,close;
 const controls=[...buttons,spread,turn,reset];
 controls.forEach(c=>c.disabled=true);
 releaseModel=()=>{live=false;close?.();releaseModel=()=>{}};
 window.prepareTrek().then(model=>{
  if(!live)return;
  if(!model){
   panel.hidden=true;caption.textContent='The interactive model could not load. The stair test is available above.';
   page.querySelector('[data-film=trial]').click();return;
  }
  const viewer=$('#viewer'),marker=document.createComment('home viewer'),restore=window.rememberTrek();
  const lost=()=>{if(live)page.querySelector('[data-film=trial]').click()};
  model.canvas.addEventListener('webglcontextlost',lost);
  window.pauseTrekForInspection();viewer.before(marker);host.append(viewer);wait.hidden=true;
  const label=viewer.getAttribute('aria-label');
  viewer.setAttribute('aria-label','TerraTrek R3 CAD assembly. Drag or use arrow keys to rotate.');
  viewer.classList.remove('in-test');model.canvas.style.opacity=1;
  controls.forEach(c=>c.disabled=false);
  let mode='all';
  function draw(){
   spread.closest('label').hidden=mode!=='all';
   spread.nextElementSibling.textContent=spread.value+'%';
   turn.nextElementSibling.textContent=turn.value+'°';
   model.inspectPart(mode,+spread.value/100,+turn.value);
  }
  function select(b){
   mode=b.dataset.inspect;
   buttons.forEach(el=>el.setAttribute('aria-pressed',el===b));
   caption.textContent={
    all:'Drag to rotate the R3 assembly. Slide the plates apart to see the drive on one side and the orange hopper on the other.',
    gear:'With the outer plate removed, turn the crank to see the two blue gears move in sync. The offset pins lift the frame 19.6 mm.',
    feed:'The 13-tooth pinion drives the orange 41-tooth drum gear. One turn of the crank rotates the drum 114°. Drag to see the pocket behind the gear.'
   }[mode];
   draw();
  }
  buttons.forEach(b=>b.onclick=()=>select(b));
  reset.onclick=()=>{spread.value=0;turn.value=0;model.reset();select(buttons[0])};
  spread.oninput=turn.oninput=draw;
  select(buttons[0]);
  close=()=>{model.canvas.removeEventListener('webglcontextlost',lost);marker.replaceWith(viewer);viewer.setAttribute('aria-label',label);restore()};
 });
}
function setupFilms(id,params,play){
 const videos=[...page.querySelectorAll('video')], picks=[...page.querySelectorAll('[data-film]')];
 const reels=[...page.querySelectorAll('[data-reel]')];
 const start=movie=>movie.play().catch(()=>{});
 function seek(movie,time){
  movie.preload='auto';
  movie.currentTime=time;
 }
 for(const movie of videos){
  movie.onplay=()=>videos.forEach(other=>{if(other!==movie)other.pause()});
  const chapters=[...movie.parentElement.querySelectorAll('[data-time]')];
  const update=()=>chapters.forEach((b,i)=>b.setAttribute('aria-pressed',movie.currentTime>=+b.dataset.time&&(!chapters[i+1]||movie.currentTime<+chapters[i+1].dataset.time)));
  for(const b of chapters)b.onclick=()=>{
   seek(movie,+b.dataset.time);start(movie);
   updateQuery({at:b.dataset.time,part:null,render:null,demo:movie.closest('[data-reel]')?.dataset.reel||params.get('demo')|| (id==='lab'?'video':null)});
  };
  movie.ontimeupdate=update;update();
 }
 function display(pick,userAction){
  releaseModel();
  videos.forEach(v=>v.pause());
  const demo=pick?.dataset.film;
  if(pick){
   selectOne(picks,picks.indexOf(pick));
   reels.forEach(r=>r.hidden=r.dataset.reel!==demo);
   if(userAction)updateQuery({demo:pick===picks[0]?null:demo,at:null,cut:null,render:null});
   if(demo==='assembly'){inspectTrek();return}
   if(demo==='interactive'){bringModel(id,userAction?null:params);return}
  }
  const movie=videos.find(v=>!v.closest('[hidden]'));
  if(!movie)return;
  const chapter=!userAction&&[...movie.parentElement.querySelectorAll('[data-time]')].find(b=>b.dataset.time===params.get('at'));
  if(chapter)seek(movie,+chapter.dataset.time);

  else if(userAction)seek(movie,0);
  else movie.preload='metadata';
  if((userAction||play)&&!reduced)start(movie);
 }
 for(const pick of picks)pick.onclick=()=>{
  if(pick.getAttribute('aria-pressed')!=='true')display(pick,true);
 };
 display(picks.find(b=>b.dataset.film===params.get('demo'))||picks[0],false);
}
function compareCraters(selected){
 const samples=[...document.querySelectorAll('.samples button')];
 const picture=page.querySelector('.micro-zoom'), group=page.querySelector('.chapters');
 function show(sample){
  const url=new URL(location.href);
  url.searchParams.set('pulse',sample.dataset.pulse);
  history.replaceState(history.state,'',url);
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
function selectOne(buttons, i){
 buttons.forEach((btn,n)=>btn.setAttribute('aria-pressed',String(i===n)));
}
function mountStack(slot,initial={}){
 slot.replaceChildren($('#stack-tool').content.cloneNode(true));
 const at=selector=>slot.querySelector(selector);
 const buttons=slot.querySelectorAll('.fit-options button');
 const fmt=v=>(v/100).toFixed(2);
 const slider=at('.minimum input');
 slider.value=initial.min??10;
 let selected;
 function choose(i){
  selected=i;
  // Hundredths of a millimeter. Worst cases assume independent dimensional limits.
  const sign=[0,1,-1][i], housing=3000-10*sign, a=1800+10*sign, b=1160+15*sign, left=housing-a-b;
  selectOne(buttons,i);
  at('.housing').textContent='Housing '+fmt(housing)+(i?'':' ± 0.10');
  at('.part-a').textContent=fmt(a)+(i?'':' ± 0.10');
  at('.part-b').textContent=fmt(b)+(i?'':' ± 0.15');
  at('.gap-text').textContent='Clearance '+fmt(left)+' mm';
  const width=left+4,x=412-width;
  at('.spacer').setAttribute('width',x-232);
  at('.grooves').setAttribute('d','M234 82H'+(x-2)+'M234 122H'+(x-2));
  at('.part-b').setAttribute('x',(232+x)/2);
  at('.gap').setAttribute('x',x);
  at('.gap').setAttribute('width',width);
  at('.leader').setAttribute('d','M'+(412-width/2)+' 111v76H354');
  at('.sum').textContent=fmt(housing)+' − '+fmt(a)+' − '+fmt(b)+' = '+fmt(left)+' mm';
  const minimum=Number(slider.value), margin=left-minimum, result=at('.fit-result');
  at('.minimum strong').textContent=fmt(minimum)+' mm';
  slider.setAttribute('aria-valuetext',fmt(minimum)+' mm');
  result.dataset.fit=margin<0?'fail':'pass';
  result.textContent=margin<0?'Fails · '+fmt(-margin)+' mm short':margin===0?'Passes · Exactly at minimum':'Passes · '+fmt(margin)+' mm to spare';
  if(page.contains(slot))updateQuery({fit:['nominal','tightest','loosest'][i],min:fmt(minimum)});
 }
 buttons.forEach((b,i)=>b.onclick=()=>choose(i));
 slider.oninput=()=>choose(selected);
 choose(initial.i??0);
 return ()=>({i:selected,min:slider.value});
}
const homeFit=mountStack($('.manufacturing .stack-slot'));
function jointPins(params){
 const captions=[
  ['Powered elbow','The orange pivot marks the axis of rotation. Watch the support swing around it as the motor turns.'],
  ['Forearm support','The long black support moves with the joint. Clearance near its base matters throughout the elbow’s range of motion.'],
  ['Forearm straps','The white straps secure the forearm to the support. I widened the strap so the same load would spread over a larger area.']
 ];
 const pins=page.querySelectorAll('[data-part]');
 pins.forEach((p,i)=>p.onclick=()=>{
  selectOne(pins,i);updateQuery({part:i+1,at:null});
  $('.joint strong').textContent=(i+1)+' · '+captions[i][0];
  $('.joint figcaption span').textContent=captions[i][1];
 });
 const selected=pins[Number(params.get('part'))-1];
 if(selected){selected.click();requestAnimationFrame(()=>selected.closest('.joint')?.scrollIntoView({block:'center'}))}
}
function labExample(params,play){
 // Park et al. (2023), Fig. 1B-D and Table S2. All three trials used copper at 18.7 J/cm².
 const records=[{pulses:1,depth:0.5,volume:57.5},{pulses:50,depth:2,volume:172.1},{pulses:200,depth:4.5,volume:582.6}];
 const panels=page.querySelector('.paper-panels');
 const buttons=page.querySelectorAll('.queries button');
 const answers=[
  ['200 pulses cut the deepest crater.', 'At the same total fluence, maximum depth increased from 0.5 μm with one pulse to 2 μm with 50 pulses and 4.5 μm with 200.'],
  ['50 pulses removed about three times as much copper as one pulse.', 'The study reports 172.1 μm³ for 50 pulses and 57.5 μm³ for one. The color maps above show depth across the crater. Each map has its own scale.'],
  ['The 200-pulse crater was nine times as deep.', 'I compared the maximum depths in panels B and D because the material and total fluence were the same. The difference was 4 μm.']
 ];
 function choose(i){
  selectOne(buttons,i);
  panels.replaceChildren();
  records.forEach((r,j)=>{
   if(i===2&&j===1)return;
   const cell=document.createElement('figure');
   const label=r.pulses+(j?' pulses':' pulse');
   const value=i===1?r.volume+' μm³':r.depth+' μm';
   cell.innerHTML=`<svg role="img" aria-label="Park et al. Figure 1${'BCD'[j]}, crater profile and depth map for ${label}" viewBox="${[0,350,704][j]} 591 346 370"><image width="1050" height="1215" href="${document.querySelector('.samples image').getAttribute('href')}"/></svg><figcaption>${label}<strong>${value}</strong></figcaption>`;
   panels.append(cell);
  });
  page.querySelector('.result strong').textContent=answers[i][0];
  page.querySelector('.result p').textContent=answers[i][1];
 }
 let q=[1,2,3].includes(+params.get('question'))?+params.get('question')-1:0;
 buttons.forEach((btn,i)=>btn.onclick=()=>{q=i;choose(i);updateQuery({question:i+1})});choose(q);
 if(params.get('demo')==='video')updateQuery({demo:null,at:null});
 if(play)requestAnimationFrame(()=>page.querySelector('.lookup')?.scrollIntoView({block:'start',behavior:'instant'}));
}
// Stable project URLs work on a static host. Keep older email links working too.
const projects={
 rebo:['orthosis','second-chance','Award-Winning EMG-Controlled Orthosis'],
 fold:['efold','efold','eFold'],
 trek:['terratrek','terratrek','TerraTrek'],
 lab:['cnice','cnice','C-NICE'],
 tolerance:['acm','acm','ACM Research'],
 micrograph:['cnice','cnice','Copper micrographs']
};
const sequence=['rebo','fold','trek','lab','tolerance'];
function route(){
 const params=new URLSearchParams(location.search);
 const slug=location.pathname.match(/^\/projects\/([^/]+)/)?.[1]||params.get('project');
 if(slug==='copper'||(slug==='cnice'&&params.get('view')==='copper'))return 'micrograph';
 return sequence.find(key=>projects[key][0]===slug);
}
function updateQuery(changes){
 const url=new URL(location.href);
 for(const [key,val] of Object.entries(changes)){
  if(val==null)url.searchParams.delete(key);else url.searchParams.set(key,val);
 }
 history.replaceState(history.state,'',url);
}
let activeProject='',copyTimer;
let detachGate;
function resetContent(){
 detachGate?.();detachGate=null;
 releaseModel();
 page.querySelectorAll('video').forEach(v=>v.pause());
 page.replaceChildren();
 clearTimeout(copyTimer);$('.share-status').textContent='';
}
function showProject(id,trigger){
 resetContent();activeProject=id;
 page.append($('#'+id).content.cloneNode(true));
 document.title=projects[id][2]+' — Jimmy Song';
 if(!dlg.open)dlg.showModal();
 stopBoard();syncArm();
 const params=new URLSearchParams(location.search);
 const play=trigger&&!trigger.hasAttribute('data-details');
 if(id==='fold')setupRenders(params);
 if(id==='rebo')jointPins(params);
 if(id==='tolerance'){
  const i=['nominal','tightest','loosest'].indexOf(params.get('fit'));
  const min=Number(params.get('min'));
  mountStack(page.querySelector('.stack-slot'),trigger?homeFit():{
   i:i<0?0:i, min:params.has('min')&&min>=0&&min<=.8?Math.round(min*100):10
  });
 }
 if(id==='micrograph'){
  compareCraters([...document.querySelectorAll('.samples button')].find(b=>b.dataset.pulse===params.get('pulse'))||$('.samples button'));
 }else{
  if(id==='lab')labExample(params,play);
  else setupFilms(id,params,play);
  if(id==='trek'){
   const box=page.querySelector('.gate-detail');
   window.prepareTrek().then(async model=>{
    if(!box.isConnected||!model)return;
    try{const dispose=await model.showGate(box);if(box.isConnected)detachGate=dispose;else dispose?.()}catch(e){box.hidden=true;console.warn(e)}
   });
  }
 }
 const next=id==='micrograph'?'lab':sequence[(sequence.indexOf(id)+1)%sequence.length];
 $('.next-case span').textContent='Next · '+projects[next][2];
 $('.next-case').onclick=()=>openProject(next,null,true);
 $('.close').focus({preventScroll:true});dlg.scrollTop=0;
}
function hideProject(){
 if(!dlg.open)return;
 resetContent();dlg.close();activeProject='';syncArm();
 document.title='Jimmy Song — Mechanical Engineering';
}
function dismiss(){
 if(history.state?.caseOpened){history.back();return}
 const section=projects[activeProject][1];
 history.replaceState(null,'','/#'+section);hideProject();
 const target=document.getElementById(section);
 target?.querySelector('[data-open]')?.focus({preventScroll:true});
 target?.scrollIntoView({block:'start',behavior:'instant'});
}
function openProject(id,trigger,replace=false){
 const url=new URL('/projects/'+projects[id][0]+'/',location.href);
 if(id==='micrograph'){url.searchParams.set('view','copper');url.searchParams.set('pulse',trigger.dataset.pulse)}
 if(id==='lab'&&trigger&&!trigger.hasAttribute('data-details'))url.searchParams.set('question','1');
 if(replace)history.replaceState(history.state,'',url);else history.pushState({caseOpened:true},'',url);
 showProject(id,trigger);
}
document.querySelectorAll('.samples button').forEach((b,i)=>b.dataset.pulse=[1,50,200][i]);
document.querySelectorAll('[data-open]').forEach(btn=>btn.onclick=()=>openProject(btn.dataset.open,btn));
$('.close').onclick=dismiss;
dlg.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
dlg.onclick=e=>{if(e.target===dlg)dismiss()};
$('.copy').onclick=async()=>{
 const link=new URL('/projects/'+projects[activeProject][0]+'/',location.href);
 const params=new URLSearchParams(location.search);
 for(const key of ['demo','at','question','part','fit','min','pulse','cut','render']){
  if(params.has(key))link.searchParams.set(key,params.get(key));
 }
 if(activeProject==='micrograph')link.searchParams.set('view','copper');
 try{
  await navigator.clipboard.writeText(link.href);
  $('.share-status').textContent='Link copied';
  clearTimeout(copyTimer);copyTimer=setTimeout(()=>$('.share-status').textContent='',1800);
 }catch{window.prompt('Copy this project link',link.href)}
};
addEventListener('popstate',()=>{
 const id=route();
 if(!id)hideProject();else showProject(id);
});
// A single silent film is the clock for the prototype and CAD sequence.
// Its baked-in simulation plays even before the optional 3D layer is ready.
(()=>{
 const view=$('#viewer'), film=$('#climb-film'), drive=$('#drive'), all=$('#full-cad');
 const slider=$('#climb-seek'), count=$('#stepcount'), cut=$('#cut'), stage=$('#trek-stage');
 const end=16, transition=3, fade=.4, cadSpeed=12;
 const original=view.getAttribute('aria-label');
 let full=false, moving=!reduced, shown=false, physical, raf, previous=0, position=0;
 let model=null, requested=false, failed=false, filmFailed=false, pendingFull=false;
 let lastModelTime=-1, seeds=0, pendingIdle=false, near=false;
 const limit=()=>full?model.finish/10:end;
 const clock=seconds=>'0:'+String(Math.floor(seconds)).padStart(2,'0');
 const active=()=>!view.closest('.cad-host')&&!document.hidden&&(!dlg.open||dlg.contains(view));
 const visible=()=>shown&&active();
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
   // Continue at the film's current pose, even on a slow connection.
   const at=full?position*10:model.finish-(end-position)*cadSpeed;
   if(!real&&at!==lastModelTime){seeds=model.render(at,full);lastModelTime=at}
  }
  const caption=real||!model?clock(position)+' / '+clock(end):'Target · '+seeds+(seeds===1?' seed':' seeds');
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
 function controls(){
  all.hidden=failed||filmFailed;
  all.disabled=pendingFull;
  all.setAttribute('aria-busy',String(pendingFull));
  all.textContent=pendingFull?'Loading…':full?'Video + CAD':'Full CAD';
  drive.textContent=filmFailed&&!model?'Watch test':moving?'Pause climb':position>=limit()?'Replay climb':position>0?'Resume climb':'Start climb';
 }
 function sync(){
  cancelAnimationFrame(raf);
  if(near&&active()&&!full&&!pendingFull&&!reduced&&!navigator.connection?.saveData&&film.preload==='none')film.preload='auto';
  const running=moving&&visible()&&(full||!filmFailed);
  if(running&&!full){
   film.play().catch(err=>{if(err.name!=='AbortError'&&!full&&!filmFailed){moving=false;sync()}});
  }else film.pause();
  if(running){previous=performance.now();raf=requestAnimationFrame(tick)}
  controls();
 }
 function seek(t){
  if(!full)film.currentTime=t;
  present(t);
 }
 function selectMode(onlyCAD){
  full=onlyCAD;physical=undefined;lastModelTime=-1;
  slider.max=limit();
  model?.reset();
  seek(0);sync();
 }

 // The self-contained assembly bundle calls setupClimb or fallback once built.
 // Bind the film controls only once, independent of that network request.
 let resolveModel;
 const ready=new Promise(resolve=>{resolveModel=resolve});
 window.fallback=()=>{
  if(failed)return;
  failed=true;
  view.querySelector('canvas')?.remove();
  model=null;physical=undefined;pendingFull=false;
  if(full){full=false;position=0;slider.max=end;if(!filmFailed)film.currentTime=0}
  present(position);sync();resolveModel(false);
 };
 window.setupClimb=assembly=>{
  if(failed){assembly.canvas.remove();return}
  model=assembly;
  model.canvas.addEventListener('webglcontextlost',window.fallback,{once:true});
  physical=undefined;
  if(!pendingFull){
   present(position);
   if(!reduced&&moving&&position>=transition+fade){
    model.canvas.animate?.([{opacity:0},{opacity:1}],{duration:200});
   }
  }
  resolveModel(true);
 };
 function loadModel(){
  if(!requested&&!failed){
   requested=true;
   const js=document.createElement('script');
   js.src='/assets/assembly.js?v=ffee6182';
   js.async=true;js.fetchPriority=pendingFull?'high':'low';
   js.onerror=window.fallback;
   document.body.append(js);
  }
  return ready;
 }
 // The first video frame takes priority. On data-saving connections only
 // download the assembly in response to an explicit interaction.
 film.addEventListener('playing',()=>{
  if(requested||pendingIdle||navigator.connection?.saveData)return;
  pendingIdle=true;
  const start=()=>{
   pendingIdle=false;
   if(visible()&&moving&&!full)loadModel();
  };
  if(window.requestIdleCallback)window.requestIdleCallback(start,{timeout:1200});
  else requestAnimationFrame(start);
 });
 // A case study may be opened halfway through the homepage film.
 // Return to that pose when the interactive viewer is returned to the grid.
 window.pauseTrekForInspection=()=>{moving=false;sync()};
 window.prepareTrek=async()=>await loadModel()?model:null;
 window.rememberTrek=()=>{
  const saved={full,position,moving,cutaway:cut.getAttribute('aria-pressed')==='true'};
  return ()=>{
   pendingFull=false;
   if(filmFailed&&!model)return;
   moving=saved.moving;
   selectMode(!!model&&(saved.full||filmFailed));
   seek(saved.position);
   if(model&&saved.cutaway&&!cut.hidden)cut.click();
   sync();
  };
 };
 window.launchTrekModel=async({autoplay=true}={})=>{
  if(failed)return false;
  pendingFull=true;controls();
  const loaded=await loadModel();
  if(!loaded||!pendingFull||!model)return false;
  pendingFull=false;moving=autoplay;selectMode(true);
  return true;
 };
 drive.onclick=()=>{
  if(filmFailed&&!model){$('[data-open=trek]').click();return}
  pendingFull=false;
  if(position>=limit()){model?.reset();seek(0)}
  moving=!moving;sync();
 };
 slider.oninput=()=>{
  pendingFull=false;moving=false;seek(+slider.value);sync();
  if(position>=transition)loadModel();
 };
 all.onclick=()=>{
  if(!full){window.launchTrekModel();return}
  moving=true;selectMode(false);
 };
 film.onended=()=>{if(!full){present(end);moving=false;sync()}};
 film.onerror=()=>{
  filmFailed=true;sync();
  if(!full&&!pendingFull)window.launchTrekModel();
 };
 $('#loading')?.remove();
 drive.disabled=false;$('.climb').hidden=false;
 slider.max=end;present(0);controls();
 new IntersectionObserver(([e])=>{near=e.isIntersecting;sync()},{rootMargin:'400px'}).observe(view);
 new IntersectionObserver(([e])=>{shown=e.intersectionRatio>=.45;sync()},{threshold:[0,.45]}).observe(view);
 new MutationObserver(sync).observe(dlg,{attributes:true,attributeFilter:['open']});
 document.addEventListener('visibilitychange',sync);
 if(film.error)film.onerror();
})();

if(route())showProject(route());
