'use strict';
window.LogstopLocalSettings=(()=>{
 function render(rows){
  return `<div class="local-settings"><div class="local-settings-scroll"><table class="local-settings-table"><caption>Local properties and scoring settings</caption><thead><tr><th scope="col">Local property</th><th scope="col">Predictor</th><th scope="col">Smoothing radius</th><th scope="col">Frame threshold</th></tr></thead><tbody>${rows.map(row=>`<tr><th scope="row">${row.property}</th><td>${row.predictor}</td><td data-local-radius="${row.key}">${row.radius}</td><td>${row.threshold.toFixed(2)}</td></tr>`).join('')}</tbody></table></div></div>`;
 }
 function updateRadii(container,radii){
  container.querySelectorAll('[data-local-radius]').forEach(cell=>{
   if(Object.hasOwn(radii,cell.dataset.localRadius))cell.textContent=String(radii[cell.dataset.localRadius]);
  });
 }
 return {render,updateRadii};
})();
