'use strict';
window.LogstopTrafficOrderDemo=(()=>{
 const properties=[
  {key:'person',text:'person',overlay:'person',className:'local-person',color:'#087f83'},
  {key:'car',text:'car',overlay:'car',className:'local-package',color:'#a65322'},
  {key:'bus',text:'bus',overlay:'bus',className:'local-cargo',color:'#53629b'}
 ];
 const query={key:'car_before_bus',domain:'Road monitoring',text:'A 6-second scene where a person stays in view as a car drives by and a bus eventually arrives.'};
 const property=key=>{const prop=properties.find(prop=>prop.key===key);return `<span class="local-property ${prop.className}">${prop.text}</span>`;};
 const operator=text=>`<span class="logic-word">${text}</span>`;
 function initializePlayer(card){
  const data=window.LOGSTOP_TRAFFIC_ORDER.overlays.clips[card.dataset.trafficVideoCard];
  const video=card.querySelector('video'),canvas=card.querySelector('canvas'),ctx=canvas.getContext('2d');
  let hasPlayed=false,lastPresentedTime=0,frameRequest=null,animationRequest=null,destroyed=false,sceneEnd=null;
  const sceneButton=card.querySelector('[data-traffic-play-scene]');
  const originalSource=video.getAttribute('src');
  const sourceAbort=new AbortController();
  let bufferedSource=null,sourcePreparation=null,sourceAttempted=false;
  const listeners=[];
  function listen(event,callback){video.addEventListener(event,callback);listeners.push([event,callback]);}
  function draw(){
   if(destroyed||!video.videoWidth)return;
   const rect=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
   if(!rect.width||!rect.height)return;
   const cw=Math.round(rect.width*dpr),ch=Math.round(rect.height*dpr);
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,rect.width,rect.height);
   const fi=Math.max(0,Math.min(data.frames.length-1,Math.round(lastPresentedTime*data.fps))),frame=data.frames[fi];
   if(hasPlayed&&video.readyState>=2&&!video.seeking){
    const scale=Math.min(rect.width/video.videoWidth,rect.height/video.videoHeight),vw=video.videoWidth*scale,vh=video.videoHeight*scale,ox=(rect.width-vw)/2,oy=(rect.height-vh)/2;
    for(const detection of frame.detections){
     if(!detection.box||detection.score<window.LOGSTOP_TRAFFIC_ORDER.overlays.display_threshold)continue;
     const prop=properties.find(prop=>prop.key===detection.label);
     if(!prop)continue;
     const [x1,y1,x2,y2]=detection.box,x=ox+x1*vw,y=oy+y1*vh,w=(x2-x1)*vw,h=(y2-y1)*vh;
     ctx.strokeStyle=prop.color;ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);
     const label=`${prop.overlay} ${detection.score.toFixed(2)}`;ctx.font='12px "Roboto", Arial, sans-serif';
     const tw=ctx.measureText(label).width+8,tx=Math.min(Math.max(ox,x),ox+vw-tw),ty=Math.max(oy,y-19);
     ctx.fillStyle=prop.color;ctx.fillRect(tx,ty,tw,19);ctx.fillStyle='white';ctx.fillText(label,tx+4,ty+14);
    }
   }
   for(const prop of properties)card.querySelector(`[data-traffic-score="${prop.key}"]`).textContent=frame.scores[prop.key].toFixed(2);
   card.querySelector('[data-traffic-time]').textContent=lastPresentedTime.toFixed(2)+' s';
  }
  function scheduleFrame(){
   if(destroyed)return;
   if(video.requestVideoFrameCallback){
    if(frameRequest!==null)return;
    frameRequest=video.requestVideoFrameCallback((_,metadata)=>{
     frameRequest=null;if(destroyed)return;
     lastPresentedTime=metadata.mediaTime;
     if(!video.paused||hasPlayed){hasPlayed=true;draw();}
     if(sceneEnd!==null&&metadata.mediaTime>=sceneEnd){sceneEnd=null;video.pause();return;}
     if(!video.paused&&!video.ended)scheduleFrame();
    });
   }else if(animationRequest===null){
    animationRequest=requestAnimationFrame(()=>{
     animationRequest=null;if(destroyed)return;
     if(!video.paused){lastPresentedTime=video.currentTime;hasPlayed=true;draw();if(sceneEnd!==null&&video.currentTime>=sceneEnd){sceneEnd=null;video.pause();return;}if(!video.ended)scheduleFrame();}
    });
   }
  }
  function canSeekTo(time){return video.seekable.length>0&&video.seekable.end(video.seekable.length-1)>=time;}
  async function prepareSource(time){
   if(sourcePreparation)return sourcePreparation;
   if(canSeekTo(time)||sourceAttempted)return;
   sourceAttempted=true;
   sourcePreparation=(async()=>{
    // Metadata-only playback on servers without byte ranges cannot seek. A
    // same-origin blob provides a seekable source without changing the server.
    video.removeAttribute('src');video.load();
    const response=await fetch(originalSource,{signal:sourceAbort.signal});
    if(!response.ok)throw new Error('Video could not be loaded');
    const blob=await response.blob();
    if(destroyed)return;
    bufferedSource=URL.createObjectURL(blob);
    await new Promise((resolve,reject)=>{
     video.addEventListener('loadedmetadata',resolve,{once:true});
     video.addEventListener('error',reject,{once:true});
     video.src=bufferedSource;video.load();
    });
   })().catch(()=>{
    if(destroyed)return;
    video.src=originalSource;video.load();
    if(sceneButton)sceneButton.textContent='Use the video play control';
   });
   return sourcePreparation;
  }
  async function playScene(){
   const start=Number(sceneButton.dataset.sceneStart);
   await prepareSource(start);if(destroyed)return;
   sceneEnd=Number(sceneButton.dataset.sceneEnd);
   video.currentTime=start;
   video.play().catch(()=>{sceneButton.textContent='Use the video play control';});
  }
  if(sceneButton)sceneButton.addEventListener('click',playScene);
  listen('playing',scheduleFrame);
  listen('play',()=>{
   document.querySelectorAll('video').forEach(other=>{if(other!==video)other.pause();});
  });
  listen('seeked',()=>{if(video.paused){lastPresentedTime=video.currentTime;draw();}else scheduleFrame();});
  ['loadedmetadata','loadeddata','pause','ended'].forEach(event=>listen(event,draw));
  listen('error',()=>{card.querySelector('[data-traffic-time]').textContent='Video unavailable';});
  const observer=new ResizeObserver(draw);observer.observe(video);
  if(document.fonts)document.fonts.ready.then(draw);
  if(video.readyState>=1)draw();
  return ()=>{
   destroyed=true;video.pause();observer.disconnect();
   sourceAbort.abort();
   if(sceneButton)sceneButton.removeEventListener('click',playScene);
   listeners.forEach(([event,callback])=>video.removeEventListener(event,callback));
   if(frameRequest!==null)video.cancelVideoFrameCallback(frameRequest);
   if(animationRequest!==null)cancelAnimationFrame(animationRequest);
   if(bufferedSource)URL.revokeObjectURL(bufferedSource);
  };
 }
 function mountRetrieval(container){
  const data=window.LOGSTOP_TRAFFIC_ORDER;
  let radius=1;
  container.innerHTML=`
   <div class="formula-composition truck-formula" role="group" aria-label="Temporal logic formula for a car before a bus">
    <div class="formula-line">φ = ${operator('always')} ${property('person')} ${operator('and')} (${operator('not')} ${property('car')} ${operator('and not')} ${property('bus')}) ${operator('and')} ((${operator('not')} ${property('car')} ${operator('and not')} ${property('bus')}) ${operator('until')} (${property('car')} ${operator('and not')} ${property('bus')} ${operator('and next')} (${operator('not')} ${property('bus')} ${operator('until always')} (${property('bus')} ${operator('and not')} ${property('car')}))))</div>
   </div>
   <div class="examples-mode-switch truck-smoothing-switch" role="group" aria-label="Road-monitoring scoring evidence"><span>LogSTOP input:</span><button type="button" data-traffic-radius="0" aria-pressed="false">Raw scores</button><button type="button" data-traffic-radius="1" aria-pressed="true">Person smoothed (radius 1)</button></div>
   <div class="video-gallery panda-retrieval-gallery truck-retrieval-gallery">${data.variants['1'].map(row=>{
    const clip=data.clips[row.clip],first=data.overlays.clips[row.clip].frames[0],verdict=row.match?'Match':'Non-match';
    return `<article class="video-card matching-result panda-matching-card panda-retrieval-card truck-retrieval-card" data-traffic-video-card="${row.clip}" data-query-match="${row.match}" style="--truck-video-ratio:${clip.width}/${clip.height}">
     <span class="scene-rank"><small>Rank</small><span data-traffic-rank>${row.rank}</span></span>
     <div class="panda-retrieval-video"><div class="detector-player"><video controls playsinline preload="metadata" aria-label="Rank ${row.rank}: ${clip.title}" poster="media/traffic-order/${row.clip}-poster.jpg" src="media/traffic-order/${row.clip}.mp4"></video><canvas aria-hidden="true"></canvas></div></div>
     <div class="video-card-body"><h3 class="video-card-title">${clip.title}</h3>
      <div class="truck-local-scores">At t = <span data-traffic-time>0.00 s</span>, raw scores:<div class="truck-score-values">${properties.map(prop=>`<span>${property(prop.key)}: <strong class="local-property ${prop.className}" data-traffic-score="${prop.key}">${first.scores[prop.key].toFixed(2)}</strong></span>`).join('')}</div></div>
      <div class="panda-scene-summary"><span>Best scene: <span data-traffic-interval>${row.start.toFixed(2)}–${row.end.toFixed(2)} s</span></span><button type="button" class="scene-play panda-scene-play" data-traffic-play-scene data-scene-start="${row.start}" data-scene-end="${row.end}" aria-label="Play best scene in video ${clip.number}">Play best scene</button></div>
      <div class="scene-timeline" role="img" aria-label="Selected scene from ${row.start} to ${row.end} seconds within the ${clip.duration.toFixed(2)} second video"><span class="scene-highlight" style="left:${100*row.start/clip.duration}%;width:${100*(row.end-row.start)/clip.duration}%"></span></div>
      <div class="score-comparison matching-comparison" aria-live="polite" aria-label="Scene LogSTOP ${row.score.toFixed(5)} ${row.match?'greater than':'less than'} adaptive threshold ${row.threshold.toFixed(5)}: ${verdict}"><span class="matching-score-label">LogSTOP for the scene</span><span class="matching-threshold-label">Adaptive threshold</span><strong data-logstop-score>${row.score.toFixed(5)}</strong><span data-comparison-operator>${row.match?'&gt;':'&lt;'}</span><strong data-logstop-threshold>${row.threshold.toFixed(5)}</strong><span class="match-verdict" role="img" aria-label="${verdict}" title="${verdict}">${row.match?'✓':'✕'}</span></div>
      <p class="video-credit">Video: <a href="${clip.source}">${clip.creator} / Pexels ↗</a></p>
     </div>
    </article>`;
   }).join('')}</div>
${window.LogstopLocalSettings.render([{key:"person",property:`${property('person')}`,predictor:"Grounding DINO Tiny",radius:radius,threshold:0.5},{key:"car",property:`${property('car')}`,predictor:"Grounding DINO Tiny + road region",radius:0,threshold:0.3},{key:"bus",property:`${property('bus')}`,predictor:"Grounding DINO Tiny + road region",radius:0,threshold:0.3}])}

   <p class="note">The car-before-bus scene ranks first with raw or smoothed evidence. With the demo reference scores, video 1 is above the adaptive threshold and video 2 is below it.</p>
   `;
  const cleanups=Array.from(container.querySelectorAll('[data-traffic-video-card]'),initializePlayer);
  function updateScoring(nextRadius){
   radius=nextRadius;
   window.LogstopLocalSettings.updateRadii(container,{person:radius,car:0,bus:0});
   container.querySelectorAll('[data-traffic-radius]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.trafficRadius)===radius)));
   data.variants[String(radius)].forEach(row=>{
    const card=container.querySelector(`[data-traffic-video-card="${row.clip}"]`),clip=data.clips[row.clip],verdict=row.match?'Match':'Non-match';
    card.dataset.queryMatch=String(row.match);
    card.querySelector('[data-traffic-rank]').textContent=row.rank;
    card.querySelector('video').setAttribute('aria-label',`Rank ${row.rank}: ${clip.title}`);
    card.querySelector('[data-logstop-score]').textContent=row.score.toFixed(5);
    card.querySelector('[data-logstop-threshold]').textContent=row.threshold.toFixed(5);
    card.querySelector('[data-comparison-operator]').textContent=row.match?'>':'<';
    const comparison=card.querySelector('.matching-comparison');comparison.setAttribute('aria-label',`Scene LogSTOP ${row.score.toFixed(5)} ${row.match?'greater than':'less than'} adaptive threshold ${row.threshold.toFixed(5)}: ${verdict}`);
    const mark=card.querySelector('.match-verdict');mark.textContent=row.match?'✓':'✕';mark.setAttribute('aria-label',verdict);mark.title=verdict;
    card.querySelector('[data-traffic-interval]').textContent=`${row.start.toFixed(2)}–${row.end.toFixed(2)} s`;
    const button=card.querySelector('[data-traffic-play-scene]');button.dataset.sceneStart=row.start;button.dataset.sceneEnd=row.end;
    const timeline=card.querySelector('.scene-timeline');timeline.setAttribute('aria-label',`Selected scene from ${row.start} to ${row.end} seconds within the ${clip.duration.toFixed(2)} second video`);
    const highlight=timeline.querySelector('.scene-highlight');highlight.style.left=100*row.start/clip.duration+'%';highlight.style.width=100*(row.end-row.start)/clip.duration+'%';
    // Reordering with appendChild can interrupt an active video in Safari.
    // This pair has the same rank order in both scoring modes.
   });
  }
  const handlers=Array.from(container.querySelectorAll('[data-traffic-radius]'),button=>{
   const handler=()=>updateScoring(Number(button.dataset.trafficRadius));button.addEventListener('click',handler);return[button,handler];
  });
  return ()=>{handlers.forEach(([button,handler])=>button.removeEventListener('click',handler));cleanups.forEach(cleanup=>cleanup());};
 }
 return {retrievalQueries:[query],mountRetrieval};
})();
