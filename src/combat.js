import {wallAttack,inStrip} from './boss.js';
import {animateThrow} from './throw.js';

const sides=['P1','P2'];
const facing={up:{x:0,y:-1},right:{x:1,y:0},down:{x:0,y:1},left:{x:-1,y:0}};
export const shotRange=8;
const aimLimit=Math.cos(100*Math.PI/180);

export function shotAim(position,direction,attack,side){
  if(!attack||attack.id!==side)return {direction,target:null};
  const x=attack.x-position.x,y=attack.y-position.y;
  const distance=Math.hypot(x,y);
  if(distance>shotRange+1e-9)return {direction,target:null};
  if(distance===0)return {direction,target:attack};
  const aim={x:x/distance,y:y/distance};
  if(aim.x*direction.x+aim.y*direction.y<aimLimit-1e-9)return {direction,target:null};
  return {direction:aim,target:attack};
}

export function bindCombat(view,run,house){
  const {state,render}=run.boards;
  const {records}=run.inventory;
  let frame, last, deadline, turn=0, entry;
  const ready={P1:0,P2:0}, guard={P1:0,P2:0};
  const active=()=>run.phase==='scene-002'&&state.level===3&&state.bossHp>0;

  function refreshFurniture(){
    const furniture=[...records.values()].filter(item=>item.kind==='furniture');
    state.restored=furniture.filter(item=>item.status==='PLACED'&&
      item.x===item.initial.x&&item.y===item.initial.y).length;
    state.total=furniture.length;
    state.targets=state.targets.filter(target=>target.kind!=='slot');
    for(const item of furniture){
      if(item.status==='PLACED')continue;
      state.targets.push({...item.initial,id:item.slot,kind:'slot',accepts:item.name,range:1.65});
    }
  }

  function enter({detail}){
    if(detail.runId!==run.runId||detail.level!==2||!state.battlePending)return;
    run.inventory.registerFurniture();
    entry={
      items:[...records].map(([id,item])=>[id,structuredClone(item)]),
      furniture:house.furniture,
      feet:sides.map(id=>structuredClone(state[id].position))
    };
    state.battlePending=false;
    state.battleAttempt=1;
    start(performance.now());
    frame=requestAnimationFrame(tick);
  }

  function start(now){
    state.bossHp=8;
    state.projectiles=[];
    state.attack=null;
    state.seconds=150;
    state.combatEndsAt=now+150000;
    turn=0;
    for(const id of sides){
      Object.assign(state[id],{hp:3,down:0,ammo:0});
      ready[id]=guard[id]=0;
    }
    refreshFurniture();
    deadline=now;
    last=now;
  }

  function retry(now,reason){
    run.controls.reset();
    house.restoreFurniture(entry.furniture);
    run.inventory.restore(entry.items);
    sides.forEach((id,i)=>{state[id].position=structuredClone(entry.feet[i]);});
    state.battleAttempt++;
    state.retryReason=reason;
    start(now);
    view.dispatchEvent(new CustomEvent('combat-retry',{bubbles:true,
      detail:{runId:run.runId,attempt:state.battleAttempt,reason}}));
    render();
  }

  function act({detail:a}){
    if(!active()||a.runId!==run.runId||!sides.includes(a.id))return;
    if(a.action==='place'){refreshFurniture();render();return;}
    const p=state[a.id], now=performance.now();
    if(a.action!=='shoot'||a.revision!==house.revision||p.down||p.reading||!p.ammo||now<ready[a.id])return;
    let direction=p.position.aim??facing[p.position.facing]??facing.right;
    const boss=state.attack;
    if(boss?.id===a.id){
      const dx=boss.x-p.position.x,dy=boss.y-p.position.y;
      const distance=Math.hypot(dx,dy);
      // The full 0–180° angle includes targets behind the player.
      if(distance>0&&distance<=shotRange)direction={x:dx/distance,y:dy/distance};
    }
    ready[a.id]=now+500;
    p.ammo--;
    const aim=shotAim(p.position,direction,state.attack,a.id);
    state.projectiles.push({...p.position,side:a.id,...aim,remaining:shotRange,updated:now});
    render();
  }

  function moveShots(now){
    const before=state.projectiles.length;
    state.projectiles=state.projectiles.filter(shot=>{
      const {side}=shot, width=house.data.width/2;
      if(shot.target&&shot.target===state.attack){
        const x=shot.target.x-shot.x,y=shot.target.y-shot.y;
        const length=Math.hypot(x,y);
        if(length)shot.direction={x:x/length,y:y/length};
      }else shot.target=null;
      const {direction}=shot;
      const left=side==='P1'?0:width, right=left+width;
      const edgeX=direction.x>0?(right-shot.x)/direction.x:direction.x<0?(left-shot.x)/direction.x:Infinity;
      const edgeY=direction.y>0?(house.data.height-shot.y)/direction.y:direction.y<0?-shot.y/direction.y:Infinity;
      const distance=Math.min(shot.remaining,edgeX,edgeY,Math.max(0,now-shot.updated)*.014);
      const attack=state.attack;
      if(attack?.id===side&&state.bossHp>0){
        const dx=attack.x-shot.x, dy=attack.y-shot.y;
        const t=Math.max(0,Math.min(distance,dx*direction.x+dy*direction.y));
        if(Math.hypot(dx-t*direction.x,dy-t*direction.y)<=1.15){
          state.bossHp--;
          view.dispatchEvent(new CustomEvent('boss-hit',{detail:{
            runId:run.runId,by:side,attempt:state.battleAttempt
          }}));
          return false;
        }
      }
      shot.x+=direction.x*distance;shot.y+=direction.y*distance;
      shot.remaining-=distance;shot.updated=now;
      return distance<edgeX&&distance<edgeY&&shot.remaining>1e-9;
    });
    return before>0;
  }

  function advance(now){
    const attack=state.attack;
    if(!attack){
      const id=sides[turn%2];
      const target=[...records.values()].find(item=>item.kind==='furniture'&&item.side===id&&item.status==='PLACED');
      state.attack=wallAttack(house,id,Math.floor(turn/2),target,state[id].position);
      state.warning=id+' '+state.attack.direction.name+'墙 · Boss 坏笑 · 现在可射击';
      deadline=now+3000;
    }else if(attack.stage==='warning'){
      const player=state[attack.id];
      if(!player.down&&now>=guard[attack.id]&&inStrip(attack,player.position)){
        player.hp--;
        guard[attack.id]=now+1200;
        run.controls.knockback(attack.id,attack.direction.x,attack.direction.y);
        if(player.hp===0)player.down=12;
      }
      attack.stage='pull';
      state.warning=attack.id+' '+attack.direction.name+'墙 · 吸取中 · 可射击';
      deadline=now+600;
    }else if(attack.stage==='pull'){
      attack.stage='toss';
      if(run.inventory.eject(attack.target,attack)){
        refreshFurniture();
        animateThrow(view,run,attack.target.id);
      }
      state.warning=attack.id+' · 抛出中 · 可射击';
      deadline=now+550;
    }else{
      state.attack=null;
      state.warning='Boss 已隐去 · 等待下一次出现';
      turn++;
      deadline=now+7000;
    }
  }

  function tick(now){
    if(!active())return;
    let changed=moveShots(now);
    const seconds=Math.max(0,Math.ceil((state.combatEndsAt-now)/1000));
    if(state.bossHp===0){
      state.seconds=seconds;
      state.attack=null;
      state.projectiles=[];
      state.warning='Boss 已击败';
      run.controls.reset();
      run.disposeAmmo?.();
      state.targets=state.targets.filter(target=>target.kind!=='stone');
      render();
      view.dispatchEvent(new CustomEvent('boss-defeated',{bubbles:true,
        detail:{runId:run.runId,attempt:state.battleAttempt}}));
      return;
    }
    const bothWereDown=sides.every(id=>state[id].down);
    for(const id of sides){
      const p=state[id];
      if(!p.down)continue;
      p.down=Math.max(0,p.down-(now-last)/1000);
      if(!p.down){
        Object.assign(p.position,house.data.spawns[id]);
        p.hp=2;
        guard[id]=now+2000;
      }
      changed=true;
    }
    if(now>=deadline){advance(now);changed=true;}
    const bothDown=bothWereDown||sides.every(id=>state[id].down);
    if(bothDown||seconds===0){
      retry(now,bothDown?'双人倒地':'时间耗尽');
      frame=requestAnimationFrame(tick);
      return;
    }
    if(state.seconds!==seconds){state.seconds=seconds;changed=true;}
    last=now;
    if(changed)render();
    frame=requestAnimationFrame(tick);
  }

  view.addEventListener('level-complete',enter);
  view.addEventListener('target-action',act);
  return ()=>{
    cancelAnimationFrame(frame);
    view.removeEventListener('level-complete',enter);
    view.removeEventListener('target-action',act);
  };
}
