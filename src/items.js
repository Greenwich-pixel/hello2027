import {landing} from './throw.js';
export async function loadItems(){
  const response=await fetch(new URL('./items.json',import.meta.url));
  if(!response.ok)throw new Error('物品配置加载失败 '+response.status);
  return response.json();
}

export function dropSpot(house,id,from,item,occupied){
  const step=house.data.step,room=house.roomAt(from);
  const radius=Math.max(.35,item.w/2,item.h/2);
  const candidates=[];
  for(let y=1;y>=-1;y-=step)for(let x=-1;x<=1;x+=step){
    const distance=Math.hypot(x,y);
    if(distance>1||distance<.35+radius)continue;
    candidates.push({x:from.x+x,y:from.y+y,distance});
  }
  for(const point of candidates.sort((a,b)=>a.distance-b.distance)){
    if(house.roomAt(point)!==room||!house.canMove(id,from,point)||
       !house.canMove(id,point,point,radius))continue;
    if(occupied.some(b=>Math.abs(point.x-b.x)*2<item.w+b.w &&
                        Math.abs(point.y-b.y)*2<item.h+b.h))continue;
    return {x:point.x,y:point.y};
  }
  return null;
}

// One record per ID. Floor and carried lists are projections of these records.
export function createInventory(run,house,definitions,reading){
  const {state}=run.boards;
  const records=new Map();
  const last={P1:0,P2:0};
  let order=0;
  for(const def of definitions){
    const start=state.items.find(p=>p.name===def.name);
    const shape=reading.items[def.name];
    if(!start||shape?.id!==def.id||records.has(def.id))throw new Error('物品定义冲突 '+def.id);
    records.set(def.id,{...shape,...def,...start,initial:{x:start.x,y:start.y},
      type:'ordinary',icon:def.name,status:'GROUND',version:0,holder:null,
      side:start.x<house.data.width/2?'P1':'P2'});
  }
  function registerFurniture(){
    for(const b of house.furniture.filter(item=>item.movable)){
      const side=b.x<house.data.width/2?'P1':'P2';
      const id='furniture-'+b.name;
      const {x,y}=house.data.furniture.find(item=>item.name===b.name);
      records.set(id,{...b,id,slot:b.name,initial:{x,y},kind:'furniture',
        status:'PLACED',holder:null,side,version:0,range:1.25,pickable:true,throwable:true});
    }
  }
  function sync(){
    const all=[...records.values()];
    state.items=all.filter(i=>['GROUND','RECEIVED'].includes(i.status)||
      (i.status==='PLACED'&&i.kind!=='furniture'));
    for(const id of ['P1','P2']){
      const p=state[id];
      const queue=status=>all.filter(i=>i.side===id&&i.status===status).sort((a,b)=>a.order-b.order);
      const held=queue('HELD');
      p.heldIds=held.map(i=>i.id);
      p.carried=held.map(i=>i.name);
    }
  }
  sync();

  function occupied(except){
    const reserved=[...records.values()].filter(i=>i.flight&&i!==except).map(i=>({...i,...i.flight.end}));
    return [...state.items,...reserved];
  }
  function commit(a){
    const {id,action,itemId,version}=a;
    if(!Object.hasOwn(last,id)||a.runId!==run.runId||run.phase!=='scene-002'||
       !Number.isSafeInteger(a.sequence)||a.sequence<=last[id]||a.revision!==house.revision||
       (state.level===3&&state.bossHp===0))return false;
    last[id]=a.sequence;
    const item=records.get(itemId),p=state[id];
    if(!item||item.version!==version||item.side!==id||p.reading||p.down)return false;
    let status,point;
    if(action==='pickup'){
      if(a.targetId!==item.id||!['GROUND','RECEIVED'].includes(item.status)||!item.pickable||
         item.kind==='stone'||p.heldIds.length>=3)return false;
      const foot=p.position;
      const edge=(k,size)=>item[k]+Math.max(-size/2,Math.min(size/2,foot[k]-item[k]));
      const nearest={x:edge('x',item.w),y:edge('y',item.h)};
      if(Math.hypot(foot.x-nearest.x,foot.y-nearest.y)>item.range+1e-9||
         !house.clearSight(foot,nearest)||(item.reading&&!p.readIds?.has(item.id)))return false;
      status='HELD';
    }else if(action==='throw'){
      const area=house.zoneAt(p.position);
      if(![2,3].includes(state.level)||state.battlePending||!area?.endsWith('投掷')||a.targetId!==area||
         !item.throwable||p.heldIds[0]!==itemId||item.holder!==id)return false;
      const to=id==='P1'?'P2':'P1';
      const end=landing(house,to,item,[...occupied(),...house.data.zones]);
      if(!end)return false;
      item.flight={start:{...p.position},end,to,by:id};
      status='FLYING';
    }else if(action==='place'){
      if(![2,3].includes(state.level)||p.heldIds[0]!==itemId||item.holder!==id||item.slot!==a.targetId)return false;
      point=item.kind==='furniture'&&state.level===3?{...item.initial,range:1.65}:
        house.data.slots.find(slot=>slot.name===a.targetId);
      if(!point||(point.x<house.data.width/2)!==(id==='P1')||
         Math.hypot(p.position.x-point.x,p.position.y-point.y)>point.range+1e-9||
         !house.clearSight(p.position,point))return false;
      if(item.kind==='furniture'&&!house.relocate(item.name,point,[state.P1.position,state.P2.position]))return false;
      status='PLACED';
    }else if(action==='drop'){
      if(state.level===3&&state.battlePending)return false;
      if(p.heldIds[0]!==itemId||item.holder!==id||!(a.duration>=450))return false;
      point=dropSpot(house,id,p.position,item,[
        ...occupied(),...(state.level===1?reading.notes:[]),...house.data.zones
      ]);
      if(!point)return false;
      status='GROUND';
    }else return false;
    Object.assign(item,{status,holder:status==='HELD'?id:null,order:++order,
      version:version+1,x:point?.x??null,y:point?.y??null});
    sync();
    return true;
  }
  function hit(id,version){
    const item=records.get(id);
    if(item?.status!=='FLYING'||item.version!==version||state.level!==2)return null;
    const {to}=item.flight;
    const foot={...state[to].position};
    const end=dropSpot(house,to,foot,item,occupied(item));
    // Keep the reserved ordinary landing if the receiver has no safe floor nearby.
    if(end)item.flight.end=end;
    return {foot,end:item.flight.end};
  }
  function land(id,version){
    const item=records.get(id);
    if(item?.status!=='FLYING'||item.version!==version||![2,3].includes(state.level))return false;
    Object.assign(item,{...item.flight.end,side:item.flight.to,status:'RECEIVED',version:version+1});
    delete item.flight;
    sync();
    return true;
  }
  function eject(item,start){
    if(state.level!==3||item?.kind!=='furniture'||item.status!=='PLACED')return false;
    const to=item.side==='P1'?'P2':'P1';
    const end=landing(house,to,item,[...occupied(),...house.data.zones]);
    if(!end||!house.relocate(item.name,null))return false;
    Object.assign(item,{status:'FLYING',flight:{start:{x:start.x,y:start.y},end,to},
      x:null,y:null,version:item.version+1});
    sync();
    return true;
  }
  function restoreItem(id){
    const item=records.get(id);
    const point=item.kind==='furniture'?item.initial:house.data.slots.find(slot=>slot.name===item.slot);
    if(item.kind==='furniture'&&!house.relocate(item.name,point))return false;
    Object.assign(item,{x:point.x,y:point.y,side:point.x<house.data.width/2?'P1':'P2',
      status:'PLACED',holder:null,version:item.version+1});
    delete item.flight;
    sync();
    return true;
  }
  function restore(snapshot){
    for(const [id,saved] of snapshot){
      const item=records.get(id), version=item.version+1;
      Object.assign(item,structuredClone(saved),{version});
      delete item.flight;
    }
    sync();
  }
  return {records,commit,hit,land,eject,registerFurniture,restoreItem,restore};
}
