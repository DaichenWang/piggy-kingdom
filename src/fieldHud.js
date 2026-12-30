// Small, always available travel controls. The original buttons own their hotkeys.
const symbols = {
  char:'M4 9 2 4l6 3a12 12 0 0 1 8 0l6-3-2 6a9 8 0 1 1-16-1 M8 12h.2M16 12h.2M9 16a3 2 0 1 0 6 0a3 2 0 1 0-6 0',
  fashion:'M8 3 2 6l2 5 3-1-1 11h12L17 10l3 1 2-5-6-3a4 4 0 0 1-8 0Z',
  'season-cam':'M3 7h4l2-3h6l2 3h4v13H3ZM8 13a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  guide:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1V20M6 9l3 1m-3 3 3 1',
  overview:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
  toolbox:'M5 6h14M5 12h14M5 18h14M9 4v4m6 2v4m-6 2v4'
};
export function setupHud(){
  const dock=document.querySelector('.top-dock'),hud=document.querySelector('#hud');
  hud.prepend(document.querySelector('#map-launch'));
  Object.entries(symbols).forEach(([id,path],i)=>{
    const item=document.getElementById('btn-'+id);
    const label=['角色','衣橱','相机','导览','全景','更多'][i];
    if(id==='toolbox')item.replaceChildren();
    item.className='field-action';
    item.setAttribute('aria-label',label);
    item.insertAdjacentHTML('beforeend','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg><b>'+label+'</b>');
    dock.append(item);
  });
}
export function anchorPrompt(el,point,camera){
  el.classList.remove('out-of-frame');
  el.classList.toggle('at-person',!!point);
  if(!point){el.style.removeProperty('left');el.style.removeProperty('top');return}
  camera.updateMatrixWorld();
  const p=point.project(camera);
  if(Math.abs(p.z)>1||Math.abs(p.x)>1||Math.abs(p.y)>1){
    el.classList.add('out-of-frame');return;
  }
  const edge=el.offsetWidth/2+6;
  el.style.left=Math.max(edge,Math.min(innerWidth-edge,(1+p.x)*innerWidth/2))+'px';
  el.style.top=Math.max(58,(1-p.y)*innerHeight/2-8)+'px';
}
