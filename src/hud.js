import {ammoLimit} from './ammo.js';

const goals = {
  1:['寻找物品','双方合计拾取不同物品'],
  2:['传递归位','把物品送到对面，放回原位'],
  3:['保卫房间','为对方补给弹药，击退 Boss']
};

function element(tag,text,style='') {
  const node=document.createElement(tag);
  node.className=style;
  node.textContent=text;
  return node;
}

export function createHud(view,elapsed){
  const shared=view.querySelector('.shared');
  const timer=element('div','','task-clock');
  timer.append(element('span','任务用时'),elapsed);
  const cards=[...view.querySelectorAll('.personal')].map(card=>{
    const id=card.dataset.player;
    const source=document.querySelector('#opening [data-player="'+id+'"]');
    const face=source.querySelector('svg').cloneNode(true);
    face.setAttribute('viewBox','0 0 140 140');
    card.dataset.role=source.dataset.role;
    const heading=element('div','','identity');
    const status=element('span','');
    heading.append(face,element('b',id),status);
    const slots=element('div','','slots');
    const stats=element('div','','stats');
    card.replaceChildren(heading,element('div','携带物品 · 先入先出','caption'),slots,stats);
    const note=view.querySelector('[data-side="'+id+'"] footer span');
    return state=>{
      const p=state[id];
      const fight=state.level===3;
      status.textContent=fight&&!state.battlePending?(p.down?'倒地 '+Math.ceil(p.down)+' 秒':
        state.bossHp===0?'战斗结束':'战斗中'):
        state.level===1?'已拾取 '+p.collected+' 件':'归位 '+p.placed+' / 3';
      slots.replaceChildren(...[0,1,2].map(i=>element('span',p.carried[i]??'—',p.carried[i]?'filled':'')));
      stats.textContent=fight&&!state.battlePending?'生命 '+p.hp+' / 3　弹药 '+p.ammo+' / '+ammoLimit:
        fight&&state.ammoReady?'弹药 '+p.ammo+' / '+ammoLimit:'';
      note.classList.toggle('success',state.level===1&&p.collected>0);
      note.textContent=state.battlePending&&!state.ammoReady?'归位完成':p.task??['','寻找并拾取物品','传递物品，接收并归位','拾取发光石，为对方补给'][state.level];
    };
  });

  // Rendering never updates collection, timer or battle state.
  return state=>{
    const {level,P1,P2}=state;
    view.dataset.level=level;
    for(const update of cards)update(state);
    const [title,goal]=goals[level];
    shared.replaceChildren(...(state.battlePending?[]:[timer]),element('div','LEVEL  0'+level,'number'),
      element('h3',title),element('p',state.battlePending?'物品已全部放回原位':goal));
    function meter(label,n,total){
      const bar=element('progress','');
      bar.max=total;bar.value=n;bar.setAttribute('aria-label',label);
      shared.append(element('strong',label+'  '+n+' / '+total),bar);
    }
    if(level===1)meter('共同拾取',P1.collected+P2.collected,state.required??6);
    if(level===2){
      if(state.collectionSeconds!=null){
        const t=state.collectionSeconds;
        const elapsed=[Math.floor(t/60),t%60].map(n=>String(n).padStart(2,'0')).join(':');
        shared.append(element('div','✓ 第一关 '+state.required+'/'+state.required+' · '+elapsed,'receipt'));
      }
      shared.append(element('div',state.transfer,'transfer'));
      meter('共同归位',P1.placed+P2.placed,6);
    }
    if(level===3){
      if(state.level2Seconds!=null){
        const elapsed=[Math.floor(state.level2Seconds/60),state.level2Seconds%60]
          .map(n=>String(n).padStart(2,'0')).join(':');
        shared.append(element('div','✓ 第二关 '+(P1.placed+P2.placed)+'/6 · '+elapsed,'receipt'));
      }
      if(state.battlePending){
        meter('共同归位',P1.placed+P2.placed,6);
        shared.append(element('div','归位完成 · 战斗待接入','receipt'));
        return;
      }
      if(Number.isFinite(state.seconds)){
        const seconds=Math.max(0,Math.ceil(state.seconds));
        const clock=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
        shared.append(element('time',clock,'remaining'));
      }
      if(state.retryReason)shared.append(element('div','第 '+state.battleAttempt+' 次 · '+state.retryReason+'后重试','receipt'));
      meter('Boss',state.bossHp,8);
      shared.append(element('div',state.warning,'warning'),element('div','房间整理 '+state.restored+' / '+state.total));
    }
  };
}
