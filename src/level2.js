export function bindLevel2(view,run,house,targets){
  const {state,render,completionSeconds}=run.boards;
  const {records}=run.inventory;
  const goals=targets.map(id=>records.get(id));
  const slots=house.data.slots.map(slot=>{
    const item=goals.find(goal=>goal?.slot===slot.name);
    if(!item||house.roomAt(slot)!==item.room)throw new Error('归位槽配置无效 '+slot.name);
    return {...slot,id:slot.name,kind:'slot',accepts:item.name};
  });
  if(goals.length!==slots.length||new Set(slots.map(slot=>slot.name)).size!==slots.length)
    throw new Error('归位槽缺失或重复');
  state.targets=slots;

  function onPlace({detail:a}){
    if(state.level!==2||run.phase!=='scene-002'||a.runId!==run.runId||a.action!=='place')return;
    const item=records.get(a.itemId);
    if(!item||item.status!=='PLACED'||item.version!==a.version+1||!goals.includes(item))return;
    const placed=goals.filter(goal=>goal.status==='PLACED');
    for(const id of ['P1','P2'])state[id].placed=placed.filter(goal=>goal.side===id).length;
    state.transfer='✓ '+item.name+' 已归位 · '+item.slot;
    render();
    if(placed.length!==goals.length)return;
    const result=Object.freeze({
      runId:run.runId,level:2,seconds:completionSeconds.get(2),
      items:Object.freeze(placed.map(({id,x,y,side,slot})=>Object.freeze({id,x,y,side,slot})))
    });
    run.level2Result=result;
    run.controls.reset();
    state.targets=[];
    state.battlePending=true;
    state.level=3;
    view.dispatchEvent(new CustomEvent('level-complete',{bubbles:true,detail:result}));
    render();
  }
  view.addEventListener('target-action',onPlace);
  return ()=>view.removeEventListener('target-action',onPlace);
}
