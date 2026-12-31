const ids=['P1','P2'];

export async function loadLevel1(){
  const response=await fetch(new URL('./levels.json',import.meta.url));
  if(!response.ok)throw new Error('关卡配置加载失败 '+response.status);
  const {collection}=await response.json();
  const {targets,required}=collection;
  if(!Number.isInteger(required)||required<1||required>targets.length||new Set(targets).size!==targets.length)
    throw new Error('第一关目标重复或缺失');
  return collection;
}

export function bindLevel1(view,run,{targets,required}){
  const {state,render,completionSeconds}=run.boards;
  const {records}=run.inventory;
  const credited={P1:[],P2:[]},seen=new Set();
  if(!targets.every(key=>records.get(key)?.goal))throw new Error('第一关目标未定义');
  state.required=required;
  render();
  function onPickup({detail:a}){
    if(state.level!==1||run.phase!=='scene-002'||a.runId!==run.runId||a.action!=='pickup')return;
    const item=records.get(a.itemId);
    if(!item||item.version!==a.version+1||item.holder!==a.id||item.status!=='HELD'||
       !targets.includes(item.id)||seen.has(item.id))return;
    seen.add(item.id);
    const player=state[a.id];
    player.collected=credited[a.id].push(item.id);
    player.task='✓ 已拾取'+item.name;
    render(state,a.id);
    if(state.P1.collected+state.P2.collected<required)return;
    view.removeEventListener('target-action',onPickup);
    const result=Object.freeze({
      runId:run.runId,level:1,seconds:completionSeconds.get(1),
      P1:Object.freeze([...credited.P1]),P2:Object.freeze([...credited.P2])
    });
    run.level1Result=result;
    run.controls.reset();
    state.level=2;
    for(const id of ids){
      const p=state[id];
      p.placed=0;
      delete p.task;
    }
    state.transfer='携带物品前往投掷区';
    state.collectionSeconds=result.seconds;
    view.dispatchEvent(new CustomEvent('level-complete',{bubbles:true,detail:result}));
    render();
  }
  view.addEventListener('target-action',onPickup);
  return ()=>view.removeEventListener('target-action',onPickup);
}
