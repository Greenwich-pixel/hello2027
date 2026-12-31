import { drawPath } from './path.js';
import { createHud } from './hud.js';

// One elapsed clock per cooperative task. Derive whole seconds from the start
// instant so background throttling never loses time or changes game progress.
function createTaskClock(view) {
  const display=document.createElement('output');
  display.className='elapsed';
  display.setAttribute('role','timer');
  display.setAttribute('aria-label','任务用时');
  const times=new Map();
  let level, attempt, start, timeout;
  function refresh(){
    clearTimeout(timeout);
    const elapsed=performance.now()-start;
    const seconds=times.get(level)??Math.floor(elapsed/1000);
    display.textContent=[Math.floor(seconds/60),seconds%60]
      .map(n=>String(n).padStart(2,'0')).join(':');
    if (!times.has(level) && view.contains(display))
      timeout=setTimeout(refresh,Math.ceil(1000-elapsed%1000));
  }
  function update(snapshot){
    if(snapshot.battlePending)return;
    if (level!==snapshot.level||(snapshot.level===3&&attempt!==snapshot.battleAttempt)){
      level=snapshot.level;
      attempt=snapshot.battleAttempt;
      start=performance.now();
      times.delete(level);
      refresh();
    }
    const complete=level===3 ? snapshot.bossHp===0 :
      level===1 ? snapshot.P1.collected+snapshot.P2.collected>=(snapshot.required??6) :
      [snapshot.P1,snapshot.P2].every(p=>p.placed>=3);
    if (complete && !times.has(level)){
      times.set(level,Math.floor((performance.now()-start)/1000));
      refresh();
    }
  }
  return {display,times,update};
}

// Each board keeps a fixed camera in world units, with its own actor and collision queries.
export function mountBoards(view, house, players, positions, paint) {
  const width=house.data.width/2;
  const clock=createTaskClock(view);
  const hud=createHud(view,clock.display);
  const sides=players.map((player,i)=>{
    const panel=view.querySelector('[data-side="'+player.id+'"]');
    const canvas=panel.querySelector('canvas');
    const x=i*width;
    return {
      id:player.id, x, width, canvas,
      canMove:(from,to)=>house.canMove(player.id,from,to),
      path:(from,to)=>house.path(player.id,from,to),
      toWorld(clientX,clientY){
        const box=canvas.getBoundingClientRect();
        return {x:x+(clientX-box.left)*width/box.width,
          y:(clientY-box.top)*house.data.height/box.height};
      },
      draw(state){
        const actor={...player,position:state[player.id].position};
        const stones=(state.targets??[]).filter(target=>target.kind==='stone');
        const local=[...state.items,...stones].filter(p=>p.x>=x && p.x<x+width);
        paint(canvas,house,[actor],local,{id:player.id,x,width,level:state.level,
          attack:state.attack,projectiles:state.projectiles,bossHp:state.bossHp});
        const path=state[player.id].path;
        if(path)drawPath(this,actor.position,path);
        this.refreshInteraction?.();
        const pos=actor.position;
        canvas.dataset.x=String(pos.x);
        canvas.dataset.y=String(pos.y);
        canvas.dataset.facing=pos.facing;
        canvas.dataset.route=path?(path.invalid?'invalid':'moving'):'idle';
      }
    };
  });
  const state={level:1,items:house.data.points.filter(p=>!p.name.endsWith('落点')).map(p=>({...p}))};
  for(const pos of positions) state[pos.id]={position:{...pos},carried:[],collected:0};
  function render(snapshot=state,changedSide=null){
    for(const side of sides) if(!changedSide || side.id===changedSide) side.draw(snapshot);
    hud(snapshot);
    clock.update(snapshot);
  }
  render();
  view.hidden=false;
  view.focus();
  return {state,sides,render,completionSeconds:clock.times};
}
