'use strict';
window.LogstopPandaDemo = (() => {
 const color='#087f83';
 const query={key:'eventually_absent',domain:'Wildlife monitoring',text:'The red panda eventually disappears for the rest of the video.'};
 const clips=[{key:'disappears',title:'Video 1: Red panda disappears',credit:'albert patten',source:'https://www.pexels.com/video/a-raccoon-walking-in-the-zoo-5501957/'},{key:'visible',title:'Video 2: Red panda stays visible',credit:'Brixiv',source:'https://www.pexels.com/video/red-panda-walking-on-log-in-zoo-enclosure-35571097/'}];

 function initializePlayer(card){
  const data=window.LOGSTOP_RED_PANDA.overlays.clips[card.dataset.pandaVideoCard];
  const video=card.querySelector('video'),canvas=card.querySelector('canvas'),ctx=canvas.getContext('2d');
  let hasPlayed=false,lastPresentedTime=0,frameRequest=null,animationRequest=null,destroyed=false,sceneEnd=null;
  const sceneButton=card.querySelector('[data-panda-play-scene]');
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
    const detection=frame.detections.reduce((best,d)=>!best||d.score>best.score?d:best,null);
    if(detection&&detection.score>=window.LOGSTOP_RED_PANDA.overlays.display_threshold){
     const [x1,y1,x2,y2]=detection.box,x=ox+x1*vw,y=oy+y1*vh,w=(x2-x1)*vw,h=(y2-y1)*vh;
     ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);
     const label=`red panda ${detection.score.toFixed(2)}`;ctx.font='12px "Roboto", Arial, sans-serif';
     const tw=ctx.measureText(label).width+8,tx=Math.min(Math.max(ox,x),ox+vw-tw),ty=Math.max(oy,y-19);
     ctx.fillStyle=color;ctx.fillRect(tx,ty,tw,19);ctx.fillStyle='white';ctx.fillText(label,tx+4,ty+14);
    }
   }
   card.querySelector('[data-panda-score]').textContent=frame.scores.p.toFixed(2);
   card.querySelector('[data-panda-time]').textContent=lastPresentedTime.toFixed(2)+' s';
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
  listen('error',()=>{card.querySelector('[data-panda-time]').textContent='Video unavailable';});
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

 function mount(container){
  const data=window.LOGSTOP_RED_PANDA;
  container.innerHTML=`<div class="panda-formula formula-composition" role="group" aria-label="Temporal logic formula: eventually always not red panda"><div class="formula-line"><span class="formula-symbol">φ =</span><span class="logic-word">eventually</span><span class="logic-word">always</span><span class="logic-word">not</span><span class="local-property local-person">red panda</span></div></div>
   <div class="video-gallery panda-matching-gallery">${clips.map(clip=>{
    const result=data.results.clips[clip.key],relation=result.match?'&gt;':'&lt;',verdict=result.match?'Match':'Non-match';
    const first=data.predictions.clips[clip.key].frames[0];
    return `<article class="video-card matching-result panda-matching-card" data-panda-video-card="${clip.key}" data-query-match="${result.match}"><h3 class="video-card-title">${clip.title}</h3><div class="detector-player"><video controls playsinline preload="metadata" aria-label="${clip.title}" poster="media/red-panda/${clip.key}-poster.jpg" src="media/red-panda/${clip.key}.mp4"></video><canvas aria-hidden="true"></canvas></div><div class="video-card-body"><div class="detector-scores">At t = <span data-panda-time>0.00 s</span>, score for <span class="local-property local-person">red panda</span>: <strong class="local-property local-person" data-panda-score>${first.scores.p.toFixed(2)}</strong></div><div class="score-comparison matching-comparison" aria-label="LogSTOP ${result.score.toFixed(5)} ${result.match?'greater than':'less than'} adaptive threshold ${result.threshold.toFixed(5)}: ${verdict}"><span class="matching-score-label">LogSTOP for the video</span><span class="matching-threshold-label">Adaptive threshold</span><strong data-logstop-score>${result.score.toFixed(5)}</strong><span data-comparison-operator>${relation}</span><strong data-logstop-threshold>${result.threshold.toFixed(5)}</strong><span class="match-verdict" role="img" aria-label="${verdict}" title="${verdict}">${result.match?'✓':'✕'}</span></div><p class="video-credit">Video: <a href="${clip.source}">${clip.credit} / Pexels ↗</a></p></div></article>`;
   }).join('')}</div>
   `;
  const cleanups=Array.from(container.querySelectorAll('[data-panda-video-card]'),initializePlayer);
  return ()=>cleanups.forEach(cleanup=>cleanup());
 }

 const retrievalQuery={key:'panda_disappears_scene',domain:'Wildlife monitoring',text:'A 2–3 second scene where a red panda is visible and then disappears.'};
 function mountRetrieval(container){
  const data=window.LOGSTOP_PANDA_RETRIEVAL;
  const panda='<span class="local-property local-person">red panda</span>';
  container.innerHTML=`<div class="panda-formula formula-composition" role="group" aria-label="Temporal logic formula: red panda and next, red panda until not red panda"><div class="formula-line"><span class="formula-symbol">φ =</span>${panda}<span class="logic-word">and</span><span class="logic-word">next</span>(${panda}<span class="logic-word">until</span><span class="logic-word">not</span>${panda})</div></div>
   <div class="video-gallery panda-retrieval-gallery">${data.ranking.map(row=>{
    const clip=clips.find(clip=>clip.key===row.clip),verdict=row.match?'Match':'Non-match';
    const first=window.LOGSTOP_RED_PANDA.predictions.clips[clip.key].frames[0];
    return `<article class="video-card matching-result panda-matching-card panda-retrieval-card" data-panda-video-card="${clip.key}" data-query-match="${row.match}"><span class="scene-rank"><small>Rank</small>${row.rank}</span><div class="panda-retrieval-video"><div class="detector-player"><video controls playsinline preload="metadata" aria-label="Rank ${row.rank}: ${clip.title}" poster="media/red-panda/${clip.key}-poster.jpg" src="media/red-panda/${clip.key}.mp4"></video><canvas aria-hidden="true"></canvas></div></div><div class="video-card-body"><h3 class="video-card-title">${clip.title}</h3><div class="detector-scores">At t = <span data-panda-time>0.00 s</span>, score for ${panda}: <strong class="local-property local-person" data-panda-score>${first.scores.p.toFixed(2)}</strong></div><div class="panda-scene-summary"><span>Best scene: ${row.start_seconds.toFixed(2)}–${row.end_seconds.toFixed(2)} s</span><button type="button" class="scene-play panda-scene-play" data-panda-play-scene data-scene-start="${row.start_seconds}" data-scene-end="${row.end_seconds}" aria-label="Play best scene in video ${clip.key==='disappears'?'1':'2'}">Play best scene</button></div><div class="scene-timeline" role="img" aria-label="Selected scene from ${row.start_seconds.toFixed(2)} to ${row.end_seconds.toFixed(2)} seconds within the ${row.duration.toFixed(2)} second video"><span class="scene-highlight" style="left:${100*row.start_seconds/row.duration}%;width:${100*(row.end_seconds-row.start_seconds)/row.duration}%"></span></div><div class="score-comparison matching-comparison" aria-label="Scene LogSTOP ${row.score.toFixed(5)} ${row.match?'greater than':'less than'} adaptive threshold ${row.adaptive_threshold.toFixed(5)}: ${verdict}"><span class="matching-score-label">LogSTOP for the scene</span><span class="matching-threshold-label">Adaptive threshold</span><strong data-logstop-score>${row.score.toFixed(5)}</strong><span data-comparison-operator>${row.match?'&gt;':'&lt;'}</span><strong data-logstop-threshold>${row.adaptive_threshold.toFixed(5)}</strong><span class="match-verdict" role="img" aria-label="${verdict}" title="${verdict}">${row.match?'✓':'✕'}</span></div><p class="video-credit">Video: <a href="${clip.source}">${clip.credit} / Pexels ↗</a></p></div></article>`;
   }).join('')}</div>
${window.LogstopLocalSettings.render([{key:"p",property:`<span class="local-property local-person">red panda</span>`,predictor:"Grounding DINO Tiny",radius:0,threshold:0.5}])}
`;
  const cleanups=Array.from(container.querySelectorAll('[data-panda-video-card]'),initializePlayer);
  return ()=>cleanups.forEach(cleanup=>cleanup());
 }
 return {queries:[query],mount,retrievalQueries:[retrievalQuery],mountRetrieval};
})();
