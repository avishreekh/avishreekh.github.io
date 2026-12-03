'use strict';
window.LogstopActionDemo=(()=>{
 const properties=[
  {key:'sitting',text:'sitting',className:'local-person',color:'#087f83'},
  {key:'standing',text:'standing',className:'local-package',color:'#a65322'},
  {key:'walking',text:'walking',className:'local-cargo',color:'#53629b'}
 ];
 const query={key:'get_up_and_leave',domain:'Human activity',text:'A 7-second scene where a seated person stands up and then walks away.'};
 const property=key=>{const prop=properties.find(prop=>prop.key===key);return `<span class="local-property ${prop.className}">${prop.text}</span>`;};
 const operator=text=>`<span class="logic-word">${text}</span>`;
 function initializePlayer(card){
  const data=window.LOGSTOP_AVA_ACTIONS.overlays.clips[card.dataset.actionVideoCard];
  const video=card.querySelector('video'),canvas=card.querySelector('canvas'),ctx=canvas.getContext('2d');
  let hasPlayed=false,lastPresentedTime=0,frameRequest=null,animationRequest=null,destroyed=false,sceneEnd=null;
  const sceneButton=card.querySelector('[data-action-play-scene]');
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
   const actions=window.LOGSTOP_AVA_ACTIONS.action_predictions.clips[card.dataset.actionVideoCard].frames;
   const action=actions[Math.max(0,Math.min(actions.length-1,Math.round(lastPresentedTime*2)))];
   if(hasPlayed&&video.readyState>=2&&!video.seeking){
    const scale=Math.min(rect.width/video.videoWidth,rect.height/video.videoHeight),vw=video.videoWidth*scale,vh=video.videoHeight*scale,ox=(rect.width-vw)/2,oy=(rect.height-vh)/2;
    if(frame.box&&frame.score>=window.LOGSTOP_AVA_ACTIONS.overlays.display_threshold){
     const [x1,y1,x2,y2]=frame.box,x=ox+x1*vw,y=oy+y1*vh,w=(x2-x1)*vw,h=(y2-y1)*vh;
     const topAction=properties.reduce((best,prop)=>action.scores[prop.key]>action.scores[best.key]?prop:best);
     ctx.strokeStyle=topAction.color;ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);
     ctx.font='12px "Roboto", Arial, sans-serif';
     const label=`${topAction.text} ${action.scores[topAction.key].toFixed(2)}`;
     const tw=ctx.measureText(label).width+8;
     const preferredX=x+w+4+tw<=ox+vw?x+w+4:x-tw-4;
     const tx=Math.max(ox,Math.min(preferredX,ox+vw-tw)),ty=Math.max(oy,Math.min(y,oy+vh-19));
     ctx.fillStyle=topAction.color;ctx.fillRect(tx,ty,tw,19);ctx.fillStyle='white';ctx.fillText(label,tx+4,ty+14);
    }
   }
   for(const prop of properties)card.querySelector(`[data-action-score="${prop.key}"]`).textContent=action.scores[prop.key].toFixed(2);
   card.querySelector('[data-action-time]').textContent=action.time.toFixed(2)+' s';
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
  listen('error',()=>{card.querySelector('[data-action-time]').textContent='Video unavailable';});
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
 } function mountRetrieval(container){
  const data=window.LOGSTOP_AVA_ACTIONS;
  container.innerHTML=`
   <div class="formula-composition truck-formula" role="group" aria-label="Temporal logic formula for sitting, standing, then walking">
    <div class="formula-line">φ = ${property('sitting')} ${operator('and next')} ( ${property('sitting')} ${operator('until')} (${property('standing')} ${operator('and not')} ${property('sitting')} ${operator('and next eventually')} (${property('walking')} ${operator('and not')} ${property('sitting')})))</div>
   </div>
   <div class="video-gallery panda-retrieval-gallery action-retrieval-gallery">${data.results.map(row=>{
    const clip=data.clips[row.clip],first=data.action_predictions.clips[row.clip].frames[0],verdict=row.match?'Match':'Non-match';
    return `<article class="video-card matching-result panda-matching-card panda-retrieval-card truck-retrieval-card" style="--truck-video-ratio:${clip.width}/${clip.height}" data-action-video-card="${row.clip}" data-query-match="${row.match}">
     <span class="scene-rank"><small>Rank</small><span>${row.rank}</span></span>
     <div class="panda-retrieval-video"><div class="detector-player"><video controls playsinline preload="metadata" aria-label="Rank ${row.rank}: ${clip.title}" poster="media/ava-actions/${row.clip}-poster.jpg?v=20261025-max-action-v3" src="media/ava-actions/${row.clip}.mp4"></video><canvas aria-hidden="true"></canvas></div></div>
     <div class="video-card-body"><h3 class="video-card-title">${clip.title}</h3>
      <div class="truck-local-scores">At t = <span data-action-time>0.00 s</span>, action scores:<div class="truck-score-values">${properties.map(prop=>`<span>${property(prop.key)}: <strong class="local-property ${prop.className}" data-action-score="${prop.key}">${first.scores[prop.key].toFixed(2)}</strong></span>`).join('')}</div></div>
      <div class="panda-scene-summary"><span>Best scene: ${row.start.toFixed(2)}–${row.end.toFixed(2)} s</span><button type="button" class="scene-play panda-scene-play" data-action-play-scene data-scene-start="${row.start}" data-scene-end="${row.end}" aria-label="Play best scene in video ${clip.number}">Play best scene</button></div>
      <div class="scene-timeline" role="img" aria-label="Selected scene from ${row.start.toFixed(2)} to ${row.end.toFixed(2)} seconds within the ${clip.duration.toFixed(2)} second video"><span class="scene-highlight" style="left:${100*row.start/clip.duration}%;width:${100*(row.end-row.start)/clip.duration}%"></span></div>
      <div class="score-comparison matching-comparison" aria-live="polite" aria-label="Scene LogSTOP ${row.score.toFixed(5)} ${row.match?'greater than':'less than'} adaptive threshold ${row.threshold.toFixed(5)}: ${verdict}"><span class="matching-score-label">LogSTOP for the scene</span><span class="matching-threshold-label">Adaptive threshold</span><strong data-logstop-score>${row.score.toFixed(5)}</strong><span data-comparison-operator>${row.match?'&gt;':'&lt;'}</span><strong data-logstop-threshold>${row.threshold.toFixed(5)}</strong><span class="match-verdict" role="img" aria-label="${verdict}" title="${verdict}">${row.match?'✓':'✕'}</span></div>
      <p class="video-credit">Video: <a href="${clip.source}">${clip.creator} / Pexels ↗</a></p>
     </div>
    </article>`;
   }).join('')}</div>
${window.LogstopLocalSettings.render([{key:"sitting",property:`${property('sitting')}`,predictor:"Slow R50 (AVA) + Grounding DINO person box",radius:0,threshold:0.3},{key:"standing",property:`${property('standing')}`,predictor:"Slow R50 (AVA) + Grounding DINO person box",radius:0,threshold:0.3},{key:"walking",property:`${property('walking')}`,predictor:"Slow R50 (AVA) + Grounding DINO person box",radius:0,threshold:0.3}])}
   `;
  const cleanups=Array.from(container.querySelectorAll('[data-action-video-card]'),initializePlayer);
  return ()=>cleanups.forEach(cleanup=>cleanup());
 }
 return {retrievalQueries:[query],mountRetrieval};
})();
