import { moveKeyboard,pushBack } from './player.js';
import { plan,follow } from './path.js';

const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight']);
const actions=new Set(['KeyF','Space']);

export function bindInput(view,run,house){
  const {sides,state}=run.boards;
  const [left,right]=sides;
  const keys=new Set(),pending=[];
  const controller=new AbortController();
  const options={signal:controller.signal};
  let last=performance.now(),frame,sequence=0;
  const locked=id=>state[id].reading||state[id].down;
  const active=()=>!view.hidden&&run.phase==='scene-002';
  function stop(id){
    if(id==='P1')keys.clear();
    else {
      state.P2.path=null;
      right.draw(state);
    }
  }
  const presses=new Map();
  function cancelPress(id){
    clearTimeout(presses.get(id)?.timer);
    presses.delete(id);
  }
  function begin(id,key){
    if(!active()||state[id].down||presses.has(id))return;
    const press={key,start:performance.now(),reading:!!state[id].reading};
    presses.set(id,press);
    if(!press.reading&&state[id].carried?.length){
      press.timer=setTimeout(()=>{
        if(presses.get(id)!==press||locked(id))return;
        if(state[id].canDrop){
          press.consumed=true;
          interact(id,Math.max(450,performance.now()-press.start));
        }
      },450);
    }
  }
  function release(id,key){
    const press=presses.get(id);
    if(!press||press.key!==key)return;
    cancelPress(id);
    if(!press.consumed&&press.reading===!!state[id].reading)
      interact(id,performance.now()-press.start);
  }
  function reset(){
    cancelPress('P1');cancelPress('P2');
    stop('P1');stop('P2');
    pending.length=0;
    last=performance.now();
  }
  function setReading(id,open){
    state[id].reading=open;
    stop(id);
  }
  function interact(id,duration){
    if(!active()||state[id].down)return;
    const close=!!state[id].reading;
    if(pending.some(a=>a.id===id&&a.type==='close'))return;
    const drop=!close&&duration>=450&&state[id].canDrop;
    pending.push({id,level:state.level,duration,type:close?'close':drop?'drop':'interact',runId:run.runId,
      sequence:++sequence,revision:house.revision});
  }

  window.addEventListener('keydown',e=>{
    if(!active()||e.altKey||e.metaKey||e.ctrlKey||(!movement.has(e.code)&&!actions.has(e.code)))return;
    e.preventDefault();
    if(e.repeat)return;
    if(actions.has(e.code))begin('P1',e.code);
    else if(!locked('P1'))keys.add(e.code);
  },options);
  window.addEventListener('keyup',e=>{keys.delete(e.code);release('P1',e.code);},options);
  window.addEventListener('blur',reset,options);
  document.addEventListener('visibilitychange',reset,options);
  view.addEventListener('contextmenu',e=>e.preventDefault(),options);
  view.addEventListener('wheel',e=>e.preventDefault(),{...options,passive:false});
  view.addEventListener('mousedown',e=>{
    if(!active())return;
    e.preventDefault();
    if(e.button===2)begin('P2','right');
    else if(e.button===0&&e.target===right.canvas&&!locked('P2')){
      const target=right.toWorld(e.clientX,e.clientY);
      state.P2.path=plan(right,state.P2.position,target,house.revision);
      right.draw(state);
    }
  },options);

  window.addEventListener('mouseup',e=>{
    if(e.button===2)release('P2','right');
  },options);

  function tick(now){
    if(!active()){dispose();return;}
    const dt=Math.max(0,Math.min(.1,(now-last)/1000));
    last=now;
    for(const action of pending.splice(0)){
      if(action.level!==state.level||state[action.id].down)continue;
      if(action.type==='close')setReading(action.id,false);
      else if(locked(action.id))continue;
      view.dispatchEvent(new CustomEvent('player-action',{detail:action,bubbles:true}));
    }
    if(!locked('P1')&&moveKeyboard(left,state.P1.position,keys,dt))left.draw(state);
    if(!locked('P2')&&state.P2.path&&!state.P2.path.invalid){
      state.P2.path=follow(right,state.P2.position,state.P2.path,dt,house.revision);
      right.draw(state);
    }
    frame=requestAnimationFrame(tick);
  }
  function dispose(){
    cancelPress('P1');cancelPress('P2');
    controller.abort();cancelAnimationFrame(frame);
    keys.clear();pending.length=0;state.P2.path=null;
  }
  frame=requestAnimationFrame(tick);
  return {setReading,reset,dispose,knockback(id,dx,dy){
    stop(id);
    const side=sides.find(s=>s.id===id);
    pushBack(side,state[id].position,dx,dy);
    side.draw(state);
  }};
}
