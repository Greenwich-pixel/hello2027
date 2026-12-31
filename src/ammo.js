const sides=['P1','P2'];
export const ammoLimit=999;
const ammoPickup=10;
const opposite={P1:'P2',P2:'P1'};
const points={
  P1:[{x:9,y:10},{x:11,y:8},{x:12,y:12}],
  P2:[{x:24,y:10},{x:21,y:9},{x:26,y:12}]
};

export function bindAmmo(view,run,house){
  const {state,render}=run.boards;
  const next={P1:0,P2:0}, timers={};
  let serial=0;
  const active=()=>run.phase==='scene-002'&&state.level===3&&state.ammoReady;

  function spawn(id){
    if(!active())return;
    const candidates=points[id];
    for(let i=0;i<candidates.length;i++){
      const index=(next[id]+i)%candidates.length, point=candidates[index];
      if(!house.path(id,state[id].position,point).length)continue;
      next[id]=(index+1)%candidates.length;
      state.targets.push({...point,id:'stone-'+ ++serial,side:id,kind:'stone',
        name:id==='P1'?'蓝石':'粉石',range:1});
      render();
      return;
    }
    timers[id]=setTimeout(()=>spawn(id),4000);
  }

  function enter({detail}){
    if(detail.runId!==run.runId||detail.level!==2||state.level!==3||state.ammoReady)return;
    for(const id of sides)state[id].ammo=0;
    state.ammoReady=true;
    for(const id of sides)spawn(id);
  }
  function restart({detail}){
    if(detail.runId!==run.runId||!active())return;
    for(const id of sides){
      clearTimeout(timers[id]);
      next[id]=0;
      state[id].ammo=0;
    }
    state.targets=state.targets.filter(target=>target.kind!=='stone');
    for(const id of sides)spawn(id);
  }

  function collect({detail:a}){
    if(!active()||a.runId!==run.runId||a.revision!==house.revision||a.action!=='stone')return;
    const index=state.targets.findIndex(target=>target.kind==='stone'&&target.id===a.targetId&&target.side===a.id);
    if(index<0)return;
    const stone=state.targets[index], player=state[a.id], receiver=state[opposite[a.id]];
    const foot=player.position;
    if(player.reading||player.down||receiver.ammo>=ammoLimit||
       Math.hypot(foot.x-stone.x,foot.y-stone.y)>stone.range+1e-9||!house.clearSight(foot,stone))return;
    state.targets.splice(index,1);
    const before=receiver.ammo;
    receiver.ammo=Math.min(ammoLimit,receiver.ammo+ammoPickup);
    view.dispatchEvent(new CustomEvent('ammo-supplied',{detail:{
      runId:run.runId,by:a.id,amount:receiver.ammo-before,attempt:state.battleAttempt
    }}));
    render();
    timers[a.id]=setTimeout(()=>spawn(a.id),4000);
  }

  view.addEventListener('level-complete',enter);
  view.addEventListener('target-action',collect);
  view.addEventListener('combat-retry',restart);
  return ()=>{
    state.ammoReady=false;
    for(const timer of Object.values(timers))clearTimeout(timer);
    view.removeEventListener('level-complete',enter);
    view.removeEventListener('target-action',collect);
    view.removeEventListener('combat-retry',restart);
  };
}
