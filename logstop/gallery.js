/* One query selector for all additional ranked-retrieval examples. */
(()=>{
 'use strict';
 const examples=[
  {key:'packages',module:window.LogstopPackageGallery,queryKey:'delivery'},
  {key:'truck',module:window.LogstopTruckDemo},
  {key:'bus',module:window.LogstopBusDemo},
  {key:'traffic',module:window.LogstopTrafficOrderDemo},
  {key:'actions',module:window.LogstopActionDemo},
  {key:'panda',module:window.LogstopPandaDemo},
  {key:'packages',module:window.LogstopPackageGallery,queryKey:'pickup'}
 ].flatMap(example=>example.module.retrievalQueries.filter(query=>!example.queryKey||query.key===example.queryKey).map(query=>({...example,query})));
 const selector=document.getElementById('gallery-search-query'),content=document.getElementById('gallery-example-content');
 let active=0,dispose=null;
 const op=text=>`<span class="logic-word">${text}</span>`;
 const term=name=>`<span class="composite-term">${name}</span>`;
 const compositeFormats={
  panda:p=>({
   expression:`${p('red panda')} ${op('and next')} (${p('red panda')} ${op('until not')} ${p('red panda')})`,
   definitions:[]
  }),
  truck:p=>({
   expression:`${op('always')} ${p('person beside truck')} ${op('and')} ${term('Carrying')} ${op('and next')} (${term('Carrying')} ${op('until always')} ${term('Loaded')})`,
   definitions:[['Carrying',p('person with box')],['Loaded',`${p('box inside truck')} ${op('and not')} ${p('person with box')}`]]
  }),
  bus:p=>({
   expression:`${p('person outside bus')} ${op('and next eventually')} ${term('Boarding')}`,
   definitions:[['Boarding',`${p('person at doorway')} ${op('and next always not')} ${p('person outside bus')}`]]
  }),
  traffic:p=>({
   expression:`${op('always')} ${p('person')} ${op('and')} ${term('No vehicles')} ${op('and')} (${term('No vehicles')} ${op('until')} (${term('Car only')} ${op('and next')} (${op('not')} ${p('bus')} ${op('until always')} ${term('Bus only')})))`,
   definitions:[['No vehicles',`${op('not')} ${p('car')} ${op('and not')} ${p('bus')}`],['Car only',`${p('car')} ${op('and not')} ${p('bus')}`],['Bus only',`${p('bus')} ${op('and not')} ${p('car')}`]]
  }),
  actions:p=>({
   expression:`${p('sitting')} ${op('and next')} (${p('sitting')} ${op('until')} (${term('Standing up')} ${op('and next eventually')} ${term('Walking away')}))`,
   definitions:[['Standing up',`${p('standing')} ${op('and not')} ${p('sitting')}`],['Walking away',`${p('walking')} ${op('and not')} ${p('sitting')}`]]
  })
 };
 function compactFormula(example){
  const format=compositeFormats[example.key];if(!format)return;
  const box=content.querySelector('.formula-composition');
  const properties=new Map([...box.querySelectorAll('.local-property')].map(element=>[element.textContent,element.outerHTML]));
  const {expression,definitions}=format(name=>properties.get(name));
  const definitionBlock=definitions.length?`<div class="composite-definitions" role="group" aria-label="Composite term definitions">${definitions.map(([name,definition])=>`<span class="composite-definition"><span class="composite-name">${term(name)}</span><span class="composite-equals">=</span><span class="composite-expression">${definition}</span></span>`).join('')}</div>`:'';
  box.innerHTML=`<div class="formula-line"><span class="formula-symbol">φ = </span>${expression}</div>${definitionBlock}`;
 }
 function decorate(example){
  compactFormula(example);
  content.querySelectorAll('.examples-mode-switch, .truck-score-plot, :scope > p.note').forEach(element=>element.remove());
  content.querySelectorAll('.local-settings').forEach((settings,index)=>{
   const table=settings.querySelector('table'),caption=table.querySelector('caption');
   const heading=document.createElement('p');
   heading.className='local-settings-heading';heading.id=`gallery-settings-heading-${index}`;heading.textContent=caption.textContent;
   const description=document.createElement('p');
   description.className='local-settings-description';description.id=`gallery-settings-description-${index}`;
   description.textContent='Frame thresholds define constant reference traces used to compute the adaptive matching threshold.';
   table.setAttribute('aria-labelledby',heading.id);table.setAttribute('aria-describedby',description.id);
   caption.remove();settings.prepend(heading,description);
  });
  content.querySelectorAll('.truck-local-scores, .detector-scores').forEach(label=>{
   [...label.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).forEach(node=>{
    node.textContent=node.textContent.replace(/^,\s*(?:(?:(?:raw|action)\s+)?scores:|score\s+for\s*)/,': ');
   });
  });
  formatScores();
 }
 function formatScores(){
  content.querySelectorAll('.matching-comparison').forEach(comparison=>{
   const score=comparison.querySelector('[data-logstop-score]');
   const threshold=comparison.querySelector('[data-logstop-threshold]');
   score.textContent=Number(score.textContent).toFixed(2);
   threshold.textContent=Number(threshold.textContent).toFixed(2);
   const operator=comparison.querySelector('[data-comparison-operator]').textContent;
   const relation=operator==='>'?'greater than':operator==='<'?'less than':'equal to';
   const verdict=comparison.querySelector('.match-verdict').getAttribute('aria-label');
   comparison.setAttribute('aria-label',`Scene LogSTOP ${score.textContent} ${relation} adaptive threshold ${threshold.textContent}: ${verdict}`);
  });
 }
 function render(){
  content.querySelectorAll('video').forEach(video=>video.pause());
  if(dispose){dispose();dispose=null;}
  const example=examples[active];
  selector.querySelector('.query-cycle-text').textContent=example.query.text;
  selector.querySelector('.query-cycle-count').textContent=`${active+1} / ${examples.length}`;
  content.dataset.example=example.key;
  dispose=example.module.mountRetrieval(content,example.query.key);
  decorate(example);
 }
 function cycle(direction){active=(active+direction+examples.length)%examples.length;render();}
 selector.querySelectorAll('[data-gallery-cycle]').forEach(button=>button.addEventListener('click',()=>cycle(Number(button.dataset.galleryCycle))));
 selector.addEventListener('keydown',event=>{
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();cycle(event.key==='ArrowLeft'?-1:1);}
 });
 render();
})();
