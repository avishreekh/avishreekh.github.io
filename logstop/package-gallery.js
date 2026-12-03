/* Package examples reuse the original detector traces and precomputed LogSTOP results. */
window.LogstopPackageGallery=(()=>{
 'use strict';
 const colors={person:'#087f83',box:'#d5793e'};
 const clips={
  delivery:{number:1,title:'Video 1: Package delivery',credit:'Tima Miroshnichenko',source:'https://www.pexels.com/video/woman-delivering-parcel-at-the-doorstep-6170051/'},
  pickup:{number:2,title:'Video 2: Package pickup',credit:'ArtHouse Studio',source:'https://www.pexels.com/video/woman-picking-up-the-packages-at-door-entrance-6031871/'}
 };
 const retrievalQueries=[
  {key:'delivery',text:'An 11-second scene where a person brings a package to a doorstep, leaves it there, and walks away.'},
  {key:'pickup',text:'An 11-second scene where a person picks up a package from a doorstep and takes it away.'}
 ];
 const prop=(key,present=true)=>`${present?'':'<span class="logic-word">not</span> '}<span class="local-property local-${key==='person'?'person':'package'}">${key==='person'?'person':'package'}</span>`;
 const op=word=>`<span class="logic-word">${word}</span>`;
 const states={empty:{name:'Empty doorstep',p:false,b:false},both:{name:'Person with package',p:true,b:true},only:{name:'Package only',p:false,b:true}};
 const state=key=>`<span class="composite-term">${states[key].name}</span>`;
 function formula(key){
  const used=key==='delivery'?['empty','both','only']:['only','both','empty'];
  const [a,b,c]=used.map(state);
  const expression=`${a} ${op('and')} (${a} ${op('until')} (${b} ${op('and')} (${b} ${op('until')} ${c})))`;
  const definitions=used.map(key=>`<span class="composite-definition"><span class="composite-name">${state(key)}</span><span class="composite-equals">=</span><span class="composite-expression">${prop('person',states[key].p)} ${op('and')} ${prop('box',states[key].b)}</span></span>`).join('');
  return `<div class="formula-composition" role="group" aria-label="Temporal logic formula"><div class="formula-line"><span class="formula-symbol">φ = </span>${expression}</div><div class="composite-definitions" role="group" aria-label="Composite term definitions">${definitions}</div></div>`;
 }
 function comparison(row,retrieval){
  const match=row.score>row.adaptive_threshold,verdict=match?'Match':'Non-match';
  return `<div class="score-comparison matching-comparison" aria-label="LogSTOP ${row.score.toFixed(5)} ${match?'greater than':'less than'} adaptive threshold ${row.adaptive_threshold.toFixed(5)}: ${verdict}"><span class="matching-score-label">LogSTOP for the ${retrieval?'scene':'video'}</span><span class="matching-threshold-label">Adaptive threshold</span><strong data-logstop-score>${row.score.toFixed(5)}</strong><span data-comparison-operator>${match?'&gt;':'&lt;'}</span><strong data-logstop-threshold>${row.adaptive_threshold.toFixed(5)}</strong><span class="match-verdict" role="img" aria-label="${verdict}" title="${verdict}">${match?'✓':'✕'}</span></div>`;
 }
 function card(key,row,retrieval){
  const clip=clips[key],match=row.score>row.adaptive_threshold,first=window.LOGSTOP_OVERLAYS.clips[key].frames[0];
  return `<article class="video-card matching-result panda-matching-card panda-retrieval-card gallery-package-card" data-package-clip="${key}" data-package-mode="${retrieval?'retrieval':'matching'}" data-query-match="${match}">
   ${retrieval?`<span class="scene-rank"><small>Rank</small>${row.rank}</span>`:''}
   <div class="panda-retrieval-video"><div class="detector-player"><video controls playsinline preload="metadata" poster="media/${key}-poster.jpg" src="media/${key}.mp4" aria-label="${clip.title}"></video><canvas aria-hidden="true"></canvas></div></div>
   <div class="video-card-body"><h3 class="video-card-title">${clip.title}</h3>
    <div class="truck-local-scores">At t = <span data-package-time>0.00 s</span>, scores:<div class="truck-score-values">${['person','box'].map(property=>`<span>${prop(property)}: <strong class="local-property local-${property==='person'?'person':'package'}" data-package-score="${property}">${first.scores[property].toFixed(2)}</strong></span>`).join('')}</div></div>
    ${retrieval?`<div class="panda-scene-summary"><span>Best scene: ${row.start_seconds.toFixed(2)}–${row.end_seconds.toFixed(2)} s</span><button type="button" class="scene-play panda-scene-play" data-package-play-scene data-scene-start="${row.start_seconds}" data-scene-end="${row.end_seconds}" aria-label="Play best scene in video ${clip.number}">Play best scene</button></div><div class="scene-timeline" role="img" aria-label="Best scene from ${row.start_seconds.toFixed(2)} to ${row.end_seconds.toFixed(2)} seconds"><span class="scene-highlight" style="left:${100*row.start_seconds/row.duration}%;width:${100*(row.end_seconds-row.start_seconds)/row.duration}%"></span></div>`:''}
    ${comparison(row,retrieval)}
    <p class="video-credit">Video: <a href="${clip.source}">${clip.credit} / Pexels ↗</a></p>
   </div></article>`;
 }
 function initializePlayer(card){
  const key=card.dataset.packageClip,overlays=window.LOGSTOP_OVERLAYS.clips[key];
  const video=card.querySelector('video'),canvas=card.querySelector('canvas'),ctx=canvas.getContext('2d');
  let played=false,time=0,frameRequest=null,animationRequest=null,destroyed=false,sceneEnd=null;
  const listeners=[];
  function listen(event,handler){video.addEventListener(event,handler);listeners.push([event,handler]);}
  function draw(){
   if(destroyed||!video.videoWidth)return;
   const rect=canvas.getBoundingClientRect(),dpr=devicePixelRatio||1;if(!rect.width||!rect.height)return;
   const width=Math.round(rect.width*dpr),height=Math.round(rect.height*dpr);
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,rect.width,rect.height);
   const index=Math.max(0,Math.min(overlays.frames.length-1,Math.round(time*overlays.fps))),frame=overlays.frames[index];
   if(played&&video.readyState>=2&&!video.seeking){
    const scale=Math.min(rect.width/video.videoWidth,rect.height/video.videoHeight),vw=video.videoWidth*scale,vh=video.videoHeight*scale,ox=(rect.width-vw)/2,oy=(rect.height-vh)/2;
    const best=Object.values(frame.detections.reduce((best,d)=>{if(!best[d.label]||best[d.label].score<d.score)best[d.label]=d;return best;},{}));
    for(const detection of best){
     if(!colors[detection.label])continue;
     const [x0,y0,x1,y1]=detection.box,x=ox+x0*vw,y=oy+y0*vh;
     ctx.strokeStyle=colors[detection.label];ctx.lineWidth=2;ctx.strokeRect(x,y,(x1-x0)*vw,(y1-y0)*vh);
     const text=`${detection.label==='box'?'package':'person'} ${detection.score.toFixed(2)}`;
     ctx.font='12px Arial, sans-serif';const tw=ctx.measureText(text).width+8,tx=Math.min(Math.max(ox,x),ox+vw-tw),ty=Math.max(oy,y-19);
     ctx.fillStyle=colors[detection.label];ctx.fillRect(tx,ty,tw,19);ctx.fillStyle='#fff';ctx.fillText(text,tx+4,ty+14);
    }
   }
   card.querySelector('[data-package-time]').textContent=time.toFixed(2)+' s';
   for(const property of ['person','box'])card.querySelector(`[data-package-score="${property}"]`).textContent=frame.scores[property].toFixed(2);
  }
  function schedule(){
   if(destroyed)return;
   if(video.requestVideoFrameCallback){
    if(frameRequest!==null)return;
    frameRequest=video.requestVideoFrameCallback((_,meta)=>{frameRequest=null;if(destroyed)return;time=meta.mediaTime;played=true;draw();if(sceneEnd!==null&&time>=sceneEnd){sceneEnd=null;video.pause();return;}if(!video.paused&&!video.ended)schedule();});
   }else if(animationRequest===null){
    animationRequest=requestAnimationFrame(()=>{animationRequest=null;if(destroyed||video.paused)return;time=video.currentTime;played=true;draw();if(sceneEnd!==null&&time>=sceneEnd){sceneEnd=null;video.pause();return;}if(!video.ended)schedule();});
   }
  }
  listen('playing',schedule);
  listen('play',()=>document.querySelectorAll('video').forEach(other=>{if(other!==video)other.pause();}));
  listen('seeked',()=>{time=video.currentTime;draw();if(!video.paused)schedule();});
  listen('seeking',()=>{if(sceneEnd!==null&&video.currentTime>sceneEnd)sceneEnd=null;});
  listen('timeupdate',()=>{if(sceneEnd!==null&&video.currentTime>=sceneEnd){sceneEnd=null;video.pause();}});
  for(const event of ['loadedmetadata','loadeddata','pause','ended'])listen(event,draw);
  const button=card.querySelector('[data-package-play-scene]');
  async function playScene(){
   if(video.readyState<1){await new Promise(resolve=>video.addEventListener('loadedmetadata',resolve,{once:true}));if(destroyed)return;}
   sceneEnd=Number(button.dataset.sceneEnd);video.currentTime=Number(button.dataset.sceneStart);
   video.play().catch(()=>{if(!destroyed)button.textContent='Use the video play control';});
  }
  if(button)button.addEventListener('click',playScene);
  const observer=new ResizeObserver(draw);observer.observe(video);
  document.fonts?.ready.then(draw);if(video.readyState>=1)draw();
  return ()=>{destroyed=true;video.pause();observer.disconnect();listeners.forEach(([event,handler])=>video.removeEventListener(event,handler));if(button)button.removeEventListener('click',playScene);if(frameRequest!==null)video.cancelVideoFrameCallback?.(frameRequest);if(animationRequest!==null)cancelAnimationFrame(animationRequest);};
 }
 function mountRetrieval(container,queryKey=retrievalQueries[0].key){
   const rows=window.LOGSTOP_RETRIEVAL.queries[queryKey];
   container.innerHTML=`${formula(queryKey)}
    <div class="video-gallery panda-retrieval-gallery">${rows.map(row=>card(row.clip,row,true)).join('')}</div>
    ${window.LogstopLocalSettings.render([{key:'person',property:prop('person'),predictor:'Grounding DINO Tiny (“person”)',radius:0,threshold:.5},{key:'box',property:prop('box'),predictor:'Grounding DINO Tiny (“shipping carton”)',radius:0,threshold:.5}])}`;
   const cleanups=[...container.querySelectorAll('[data-package-clip]')].map(initializePlayer);
   return ()=>cleanups.forEach(cleanup=>cleanup());
 }
 return {retrievalQueries,mountRetrieval};
})();
