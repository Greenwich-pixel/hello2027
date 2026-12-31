import {animateThrow} from './throw.js';
import {ammoLimit} from './ammo.js';
export async function loadReading(){
  const response=await fetch(new URL('./reading.json',import.meta.url),{cache:'no-cache'});
  if(!response.ok)throw new Error('阅读配置加载失败 '+response.status);
  return response.json();
}

const labels={drop:'长按放下',close:'关闭',throw:'投掷',place:'归位',
  read:'阅读',pickup:'拾取',stone:'补给',shoot:'射击'};
const priority={close:0,throw:1,place:2,read:3,pickup:3,stone:3,shoot:4};

function actionFor(t,p,other,level){
  const held=p.carried[0], space=p.carried.length<3;
  if(t.enabled===false)return;
  if(t.kind==='throw')return level>=2&&held?'throw':null;
  if(t.kind==='slot')return level>=2&&held===t.accepts?'place':null;
  if(t.kind==='stone')return level===3&&other.ammo<ammoLimit?'stone':null;
  if(t.reading&&(!t.pickable||!p.readIds.has(t.id)))return 'read';
  if(t.pickable&&space)return 'pickup';
}

// Distance is measured from the foot to the nearest point on the footprint.
export function chooseTarget(state,id,targets,house){
  const p=state[id],other=state[id==='P1'?'P2':'P1'];
  if(p.reading)return {action:'close',target:p.openNote};
  if(p.down||state.bossHp===0||(state.level===3&&state.battlePending&&!state.ammoReady))return null;
  const from=p.position,candidates=[];
  for(const target of targets){
    if((target.x<house.data.width/2)!==(id==='P1'))continue;
    const action=actionFor(target,p,other,state.level);
    if(!action)continue;
    const edge=(k,size)=>target[k]+Math.max(-size/2,Math.min(size/2,from[k]-target[k]));
    const to={x:edge('x',target.w??0),y:edge('y',target.h??0)};
    const distance=Math.hypot(to.x-from.x,to.y-from.y);
    const area=target.kind==='throw';
    const range=area?0:action==='read'?(target.readRange??1.25):(target.range??1);
    if(distance>range+1e-9||!house.clearSight(from,to))continue;
    candidates.push({target,action,distance});
  }
  candidates.sort((a,b)=>priority[a.action]-priority[b.action]||a.distance-b.distance||
    (a.target.id<b.target.id?-1:a.target.id>b.target.id?1:0));
  return candidates[0]??(state.level===3&&!state.battlePending&&p.ammo>0?{action:'shoot'}:null);
}

function makeCard(panel,id){
  const card=document.createElement('div');
  card.className='reading-card';
  card.setAttribute('role','dialog');
  card.hidden=true;
  card.innerHTML='<h3></h3><img alt=""><p></p><strong></strong>';
  card.querySelector('strong').textContent=id==='P1'?'F / 空格　关闭':'鼠标右键　关闭';
  panel.append(card);
  return card;
}

export function bindInteraction(view,run,house,config){
  const {state,sides}=run.boards;
  const zones=house.data.zones.map(z=>({...z,id:z.name,kind:'throw'}));
  const panels={};
  for(const side of sides){
    const id=side.id,p=state[id],panel=side.canvas.parentElement;
    p.readIds=new Set();
    const card=makeCard(panel,id);
    const hint=document.createElement('div');
    hint.className='action-hint';
    hint.hidden=true;
    panel.append(hint);
    function choose(){
      const objects=state.items.filter(item=>item.status!=='PLACED')
        .map(item=>({pickable:true,...config.items[item.name],...item}));
      const notes=state.level===1?config.notes:[];

      return chooseTarget(state,id,[...objects,...notes,...zones,...(state.targets??[])],house);
    }
    function refresh(){
      let choice=choose();
      p.canDrop=!state.battlePending&&state.bossHp!==0&&!p.reading&&!p.down&&p.heldIds.length>0&&(!choice||choice.action==='shoot');
      if(!choice&&p.canDrop)choice={action:'drop'};
      const ctx=side.canvas.getContext('2d'),S=house.data.scale;
      ctx.save();
      ctx.setTransform(1,0,0,1,-side.x*S,0);
      if(state.level===1)for(const n of config.notes){
        if(n.x<side.x||n.x>=side.x+side.width)continue;
        const x=n.x*S,y=n.y*S;
        ctx.fillStyle='#552e43';ctx.fillRect(x-16,y-12,32,25);
        ctx.fillStyle='#fff1bb';ctx.fillRect(x-14,y-10,28,21);
        ctx.strokeStyle='#a06442';ctx.lineWidth=2;ctx.beginPath();
        ctx.moveTo(x-14,y-9);ctx.lineTo(x,y+2);ctx.lineTo(x+14,y-9);ctx.stroke();
      }
      hint.hidden=!choice||p.reading===true;
      const receiver=id==='P1'?state.P2:state.P1;
      const fullStone=state.level===3&&receiver.ammo>=ammoLimit&&
        (state.targets??[]).some(target=>target.kind==='stone'&&target.side===id&&
          Math.hypot(target.x-p.position.x,target.y-p.position.y)<=target.range&&
          house.clearSight(p.position,target));
      if(hint.hidden&&fullStone&&!p.reading&&!p.down){
        hint.hidden=false;
        hint.dataset.action='';
        hint.dataset.target='';
        hint.textContent='队友弹药已满';
      }
      if(choice&&!hint.hidden){
        const {target,action}=choice;
        hint.dataset.target=target?.id??'';
        hint.dataset.action=action;
        const itemName=action==='drop'||action==='throw'?p.carried[0]:target?.name;
        hint.textContent=(id==='P1'?'F / 空格':'右键')+'　'+labels[action]+' '+(itemName??'');
        if(action==='throw'&&p.dropError)hint.textContent='对面没有空位，已保留物品';
        if(action==='drop'&&p.dropError)hint.textContent='附近没有空位，已保留物品';
        if(target){
          const w=(target.w??.5)*S+12,h=(target.h??.5)*S+12;
          ctx.strokeStyle='#fff591';ctx.lineWidth=4;ctx.shadowBlur=7;ctx.shadowColor='#61340c';
          ctx.beginPath();ctx.roundRect(target.x*S-w/2,target.y*S-h/2,w,h,7);ctx.stroke();
        }
      }
      ctx.restore();
    }
    side.refreshInteraction=refresh;
    panels[id]={card,choose,hint,side};
    side.draw(state);
  }

  let last=0;
  function consume({detail:a}){
    if(a.runId!==run.runId||a.sequence<=last||run.phase!=='scene-002')return;
    last=a.sequence;
    const {card,choose,hint,side}=panels[a.id],p=state[a.id];
    if(a.type==='close'){
      card.hidden=true;
      p.openNote=null;
      side.draw(state);
      return;
    }
    let choice=choose();
    if(a.type==='drop'){
      if(!p.canDrop||(choice&&choice.action!=='shoot'))return;
      choice={action:'drop'};
    }
    if(a.revision!==house.revision||!choice||hint.hidden||
        (choice.action!=='drop'&&choice.action!==hint.dataset.action)||(choice.target?.id??'')!==hint.dataset.target){
      side.draw(state);
      return;
    }
    const {target,action}=choice;
    const detail={...a,action,targetId:target?.id??null};
    if(['pickup','throw','drop','place'].includes(action)){
      detail.itemId=action==='pickup'?target.id:p.heldIds[0];
      detail.version=run.inventory.records.get(detail.itemId)?.version;
      if(!run.inventory.commit(detail)){
        if(action==='drop'||action==='throw'){
          p.dropError=true;
          side.draw(state);
          setTimeout(()=>{p.dropError=false;if(run.phase==='scene-002')side.draw(state);},1100);
        }
        return;
      }
      if(action==='throw')animateThrow(view,run,detail.itemId);
      p.dropError=false;
      run.boards.render(state,a.id);
    }
    if(action==='read'){
      p.readIds.add(target.id);
      p.openNote=target;
      card.setAttribute('aria-label',target.name);
      card.querySelector('h3').textContent=target.name;
      const image=card.querySelector('img');
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(target.reading.image);
      image.alt=target.name;
      card.querySelector('p').textContent=target.reading.text;
      card.hidden=false;
      run.controls.setReading(a.id,true);
      side.draw(state);
    }
    view.dispatchEvent(new CustomEvent('target-action',{bubbles:true,
      detail}));
  }
  function closeNotes(){
    for(const [id,{card}] of Object.entries(panels)){
      if(!state[id].reading)continue;
      state[id].openNote=null;
      card.hidden=true;
      run.controls.setReading(id,false);
    }
  }
  view.addEventListener('level-complete',closeNotes);
  view.addEventListener('combat-retry',closeNotes);
  view.addEventListener('player-action',consume);
  return ()=>{
    view.removeEventListener('level-complete',closeNotes);
    view.removeEventListener('combat-retry',closeNotes);
    view.removeEventListener('player-action',consume);
    for(const {side,card,hint} of Object.values(panels)){
      delete side.refreshInteraction;
      card.remove();hint.remove();
    }
  };
}
