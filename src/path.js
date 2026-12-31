import { speed,face } from './player.js';

export function plan(side,p,target,revision) {
  const route=side.path(p,target).slice(1);
  if(!route.length)face(p,target.x-p.x,target.y-p.y);
  return {target,route,revision,invalid:!route.length};
}

export function follow(side,p,path,dt,revision) {
  if(path.invalid)return path;
  if(path.revision!==revision)path=plan(side,p,path.target,revision);
  if(path.invalid)return path;
  let budget=speed*dt;
  while(budget>0 && path.route.length){
    const goal=path.route[0],x=goal.x-p.x,y=goal.y-p.y;
    const distance=Math.hypot(x,y);
    if(!distance){path.route.shift();continue;}
    const step=Math.min(budget,distance);
    const next=step===distance?goal:{x:p.x+x*step/distance,y:p.y+y*step/distance};
    if(!side.canMove(p,next))return plan(side,p,path.target,revision);
    face(p,x,y);
    p.x=next.x;p.y=next.y;
    budget-=step;
    if(step===distance)path.route.shift();
  }
  return path.route.length?path:null;
}

export function drawPath(side,p,path) {
  const c=side.canvas.getContext('2d'),scale=side.canvas.width/side.width;
  c.save();
  c.setTransform(scale,0,0,scale,-side.x*scale,0);
  c.lineWidth=.07;
  c.strokeStyle=path.invalid?'#ff283d':'#fff7bb';
  if(!path.invalid){
    c.beginPath();c.moveTo(p.x,p.y);
    let remaining=3,from=p;
    for(const point of path.route){
      const dx=point.x-from.x,dy=point.y-from.y,d=Math.hypot(dx,dy);
      const t=Math.min(1,remaining/(d||1));
      c.lineTo(from.x+dx*t,from.y+dy*t);
      remaining-=d;
      if(remaining<=0)break;
      from=point;
    }
    c.setLineDash([.15,.12]);c.stroke();c.setLineDash([]);
  }
  const {x,y}=path.target;
  c.beginPath();c.arc(x,y,.34,0,Math.PI*2);c.stroke();
  if(path.invalid){
    c.beginPath();c.moveTo(x-.2,y-.2);c.lineTo(x+.2,y+.2);
    c.moveTo(x-.2,y+.2);c.lineTo(x+.2,y-.2);c.stroke();
  }
  c.restore();
}
