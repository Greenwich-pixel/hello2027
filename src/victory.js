const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

export function bindVictory(view,run,house,onVictory){
  const {state,render}=run.boards;
  const {records,restoreItem}=run.inventory;
  let started=false;
  const home=item=>item.kind==='furniture'?item.initial:house.data.slots.find(slot=>slot.name===item.slot);
  const correct=item=>{
    const point=home(item);
    return item.status==='PLACED'&&item.x===point.x&&item.y===point.y;
  };

  async function finish({detail}){
    if(started||detail.runId!==run.runId||detail.attempt!==state.battleAttempt||
       run.phase!=='scene-002'||state.bossHp!==0)return;
    started=true;
    run.controls.dispose();
    run.disposeInteraction?.();
    const required=[...records.values()].filter(item=>item.goal||item.kind==='furniture')
      .sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    state.warning='Boss 已击败 · 正在恢复房间';
    render();
    while(required.some(item=>item.status==='FLYING'))await pause(30);
    for(const item of required.filter(item=>!correct(item))){
      const start=item.holder?state[item.holder].position:item;
      const end=home(item);
      const tag=document.createElement('span');
      tag.className='flying-item';
      tag.textContent=item.name+' · 回到原位';
      const position=p=>({
        left:(p.x+(p.x>=16?8:0))*2.5+'%',
        top:(4.25+p.y)/22.5*100+'%'
      });
      state.warning='正在归位 · '+item.name;
      render();
      view.append(tag);
      await tag.animate([position(start),position(end)],{duration:350,easing:'ease-in-out'}).finished;
      tag.remove();
      if(!restoreItem(item.id)){
        state.warning='归位受阻 · '+item.name;
        render();
        return;
      }
      state.restored=required.filter(item=>item.kind==='furniture'&&correct(item)).length;
      render();
    }
    if(!required.every(correct))return;
    state.warning='房间恢复完成';
    render();
    await pause(1000);
    run.victory=Object.freeze({
      runId:run.runId,attempt:state.battleAttempt,seconds:state.seconds,
      completedLevels:Object.freeze([1,2,3]),
      items:Object.freeze(required.map(({id,name,kind,x,y,slot})=>Object.freeze({id,name,kind,x,y,slot}))),
      furniture:Object.freeze(house.furniture.map(item=>Object.freeze(item)))
    });
    run.phase='scene-003';
    view.dispatchEvent(new CustomEvent('run-victory',{bubbles:true,detail:run.victory}));
    onVictory(run.victory);
  }

  view.addEventListener('boss-defeated',finish);
  return ()=>view.removeEventListener('boss-defeated',finish);
}
