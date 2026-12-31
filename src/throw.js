export function landing(house,to,item,occupied){
  const {points,width,height,step,spawns}=house.data;
  const anchor=points.find(p=>p.name===(to==='P1'?'左落点':'右落点'));
  const candidates=[];
  const left=to==='P1'?0:width/2;
  for(let y=0;y<=height;y+=step)for(let x=left;x<=left+width/2;x+=step){
    candidates.push({x,y,d:(x-anchor.x)**2+(y-anchor.y)**2});
  }
  for(const p of candidates.sort((a,b)=>a.d-b.d)){
    if(occupied.some(b=>2*Math.abs(p.x-b.x)<item.w+b.w&&2*Math.abs(p.y-b.y)<item.h+b.h))continue;
    if(house.canMove(to,p,p,Math.max(.35,item.w/2,item.h/2))&&house.path(to,spawns[to],p).length)
      return {x:p.x,y:p.y};
  }
  return null;
}

export function animateThrow(view,run,id){
  const {flight,version,name,side}=run.inventory.records.get(id);
  const {start,end,to,by}=flight;
  const tag=document.createElement('span');
  tag.className='flying-item';
  tag.textContent=name;
  view.append(tag);
  // Each map cell spans 2.5% of board width. The HUD occupies eight cells.
  const screenX=p=>p.x+(p.x>=16?8:0);
  const fromX=start.x+(side==='P2'?8:0),toX=screenX(end);
  const position=(x,y)=>({left:x*2.5+'%',top:(4.25+y)/22.5*100+'%'});
  const frames=Array.from({length:25},(_,i)=>{
    const t=i/24,x=fromX*(1-t)+toX*t;
    const y=start.y*(1-t)+end.y*t-6*t*(1-t);
    return position(x,y);
  });
  function finish(hit){
    tag.remove();
    if(run.phase!=='scene-002'||!run.inventory.land(id,version))return;
    if(by)view.dispatchEvent(new CustomEvent('item-transferred',{detail:{
      runId:run.runId,itemId:id,by,attempt:run.boards.state.battleAttempt
    }}));
    run.boards.state.transfer=hit
      ? name+' 砸中 '+to+' · 已落地可拾取'
      : name+' 已落地 · '+to+' 可拾取';
    run.boards.render();
  }
  const duration=550, travel=tag.animate(frames,duration);
  let lastX=fromX;
  let lastFoot={...run.boards.state[to].position};
  function checkFlight(){
    const item=run.inventory.records.get(id);
    if(run.phase!=='scene-002'||![2,3].includes(run.boards.state.level)||item.version!==version){
      travel.cancel();
      tag.remove();
      return;
    }
    const t=Math.min(1,(travel.currentTime??0)/duration);
    const x=fromX+(toX-fromX)*t;
    const foot=run.boards.state[to].position;
    // Sweep relative X so a fast frame cannot skip over a moving receiver.
    const before=lastX-screenX(lastFoot), after=x-screenX(foot);
    const fraction=Math.max(0,Math.min(1,before===after?1:before/(before-after)));
    const gap=before+(after-before)*fraction;
    const y=lastFoot.y+(foot.y-lastFoot.y)*fraction;
    if(run.boards.state.level===2&&Math.abs(gap)<=.35&&Math.abs(y-start.y)<=1+1e-9){
      const impact=run.inventory.hit(id,version);
      if(impact){
        travel.cancel();
        tag.textContent=name+' · 砸中 '+to;
        run.boards.state.transfer=tag.textContent;
        run.boards.render();
        tag.animate([
          position(screenX(impact.foot),impact.foot.y-.8),
          position(screenX(impact.end),impact.end.y)
        ],{duration:240,easing:'ease-in'}).onfinish=()=>finish(true);
        return;
      }
    }
    if(t===1){
      finish(false);
      return;
    }
    lastX=x;
    lastFoot={...foot};
    requestAnimationFrame(checkFlight);
  }
  requestAnimationFrame(checkFlight);
}
