export const speed=4;

export function direction(keys) {
  const on=(a,b)=>Number(keys.has(a)||keys.has(b));
  const x=on('KeyD','ArrowRight')-on('KeyA','ArrowLeft');
  const y=on('KeyS','ArrowDown')-on('KeyW','ArrowUp');
  const length=Math.hypot(x,y)||1;
  return {x:x/length,y:y/length};
}

export function face(p,x,y) {
  const length=Math.hypot(x,y);
  if(!length)return;
  p.aim={x:x/length,y:y/length};
  p.facing=Math.abs(x)>=Math.abs(y)?(x<0?'left':'right'):(y<0?'up':'down');
}

export function moveKeyboard(side,p,keys,dt) {
  const {x,y}=direction(keys);
  if(!x&&!y)return false;
  face(p,x,y);
  const dx=x*dt*speed,dy=y*dt*speed;
  for(const [u,v] of [[dx,dy],[dx,0],[0,dy]]){
    if(!u&&!v)continue;
    const next={x:p.x+u,y:p.y+v};
    if(side.canMove(p,next)){
      Object.assign(p,next);
      break;
    }
  }
  return true;
}

// The combat system supplies a direction away from the attacking wall.
export function pushBack(side,p,dx,dy) {
  const length=Math.hypot(dx,dy);
  if(!length)return;
  for(let i=0;i<32;i++){
    const next={x:p.x+dx/length/32,y:p.y+dy/length/32};
    if(!side.canMove(p,next))break;
    Object.assign(p,next);
  }
}
