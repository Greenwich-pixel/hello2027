const players=['P1','P2'];
const actions=['转交','归位','补弹','命中'];
const bucket=()=>({转交:new Set(),归位:new Set(),补弹:0,命中:0});
const perPlayer=()=>Object.fromEntries(players.map(id=>[id,bucket()]));
const elapsed=seconds=>[Math.floor(seconds/60),seconds%60]
  .map(value=>String(value).padStart(2,'0')).join(':');

export function bindResults(boardView,run){
  const {state,completionSeconds,render}=run.boards;
  const campaign=perPlayer();
  let battle=perPlayer();
  const matches=a=>a.runId===run.runId&&run.phase==='scene-002';
  function row(a){
    if(!matches(a)||!players.includes(a.by))return;
    if(state.level===2)return campaign[a.by];
    if(state.level===3&&a.attempt===state.battleAttempt)return battle[a.by];
  }
  boardView.addEventListener('item-transferred',({detail:a})=>row(a)?.转交.add(a.itemId));
  boardView.addEventListener('target-action',({detail:a})=>{
    if(a.action!=='place'||!matches(a))return;
    const item=run.inventory.records.get(a.itemId);
    if(item?.status!=='PLACED'||item.version!==a.version+1)return;
    row({...a,by:a.id,attempt:state.battleAttempt})?.归位.add(a.itemId);
  });
  for(const [event,key] of [['ammo-supplied','补弹'],['boss-hit','命中']]){
    boardView.addEventListener(event,({detail:a})=>{
      const entry=row(a);
      if(entry&&state.level===3)entry[key]+=event==='boss-hit'?1:a.amount;
    });
  }
  boardView.addEventListener('combat-retry',({detail:a})=>{
    if(matches(a)&&a.attempt===state.battleAttempt)battle=perPlayer();
  });
  boardView.addEventListener('level-complete',({detail:a})=>{
    if(!matches(a))return;
    if(a.level===2){
      state.level2Seconds=a.seconds;
      render();
    }
  });
  boardView.addEventListener('run-victory',({detail:a})=>{
    if(run.result||a!==run.victory||!run.level1Result||!run.level2Result)return;
    const contributions=players.map(id=>Object.freeze({
      id,收集:run.level1Result[id].length,
      转交:new Set([...campaign[id].转交,...battle[id].转交]).size,
      归位:new Set([...campaign[id].归位,...battle[id].归位]).size,
      补弹:battle[id].补弹,命中:battle[id].命中
    }));
    run.result=Object.freeze({
      stages:Object.freeze([
        Object.freeze({name:'寻找物品',count:contributions.reduce((sum,p)=>sum+p.收集,0),seconds:run.level1Result.seconds}),
        Object.freeze({name:'传递归位',count:run.level2Result.items.length,seconds:run.level2Result.seconds}),
        Object.freeze({name:'保卫房间',count:a.items.length,seconds:completionSeconds.get(3)??0})
      ]),
      contributions:Object.freeze(contributions),attempt:a.attempt
    });
  });
}

export function offerResults(view,result){
  if(!result)return;
  const box=view.querySelector('footer');
  const button=document.createElement('button');
  button.className='result-trigger';
  button.textContent='查看结算';
  box.append(button);
  button.addEventListener('click',()=>{
    const panel=document.createElement('div');
    panel.className='result-panel';
    panel.tabIndex=-1;
    panel.innerHTML='<h2>合作通关</h2><ul class="result-stages"></ul>'+
      '<table><caption>双人贡献</caption><thead><tr><th scope="col">玩家</th>'+
      ['收集',...actions].map(label=>'<th scope="col">'+label+'</th>').join('')+
      '</tr></thead><tbody></tbody></table>';
    const stages=panel.querySelector('ul'), body=panel.querySelector('tbody');
    const units=['件已收集','件已归位','件已恢复'];
    result.stages.forEach((stage,i)=>{
      const li=document.createElement('li');
      li.textContent=stage.name+' · '+stage.count+' '+units[i]+' · '+elapsed(stage.seconds);
      stages.append(li);
    });
    for(const contribution of result.contributions){
      const tr=body.insertRow();
      for(const key of ['id','收集',...actions])tr.insertCell().textContent=contribution[key];
    }
    view.append(panel);
    button.remove();
    panel.focus();
  },{once:true});
}
