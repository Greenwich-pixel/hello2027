// All coordinates are world-space centers. Only solid footprints enter the index.
export async function loadHouse() {
  const response = await fetch(new URL('./house.json', import.meta.url));
  if (!response.ok) throw new Error('地图加载失败 ' + response.status);
  return createHouse(await response.json());
}

const inside = (p,b) => Math.abs(p.x-b.x)*2 <= b.w && Math.abs(p.y-b.y)*2 <= b.h;
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const clamp = t => Math.max(0,Math.min(1,t));

// Sweep a disc against a rectangle: two strips plus four rounded corners.
function hits(a,b,box,r) {
  const x=a.x-box.x, y=a.y-box.y, dx=b.x-a.x, dy=b.y-a.y;
  const w=box.w/2, h=box.h/2;
  if (Math.min(x,x+dx)>w+r || Math.max(x,x+dx)<-w-r ||
      Math.min(y,y+dy)>h+r || Math.max(y,y+dy)<-h-r) return false;
  const len2=dx*dx+dy*dy;
  if (!len2) return Math.max(0,Math.abs(x)-w)**2 + Math.max(0,Math.abs(y)-h)**2 <= r*r;
  function crosses(u,v) {
    // Separating axes: X, Y and the normal to the segment.
    return Math.abs(2*x+dx)<=2*u+Math.abs(dx) &&
      Math.abs(2*y+dy)<=2*v+Math.abs(dy) &&
      Math.abs(x*dy-y*dx)<=u*Math.abs(dy)+v*Math.abs(dx);
  }
  if (crosses(w+r,h) || crosses(w,h+r)) return true;
  for (const cx of [-w,w]) for (const cy of [-h,h]) {
    const t=clamp(((cx-x)*dx+(cy-y)*dy)/len2);
    if ((x+t*dx-cx)**2+(y+t*dy-cy)**2<=r*r) return true;
  }
  return false;
}

export function createHouse(data) {
  const {width,height,wall,step,radius}=data;
  const walls = [[0,0,width,0],[0,height,width,height],[0,0,0,height],
    [width,0,width,height],...data.partitions].map(([x,y,u,v])=>({
      x:(x+u)/2,y:(y+v)/2,w:Math.abs(u-x)||wall,h:Math.abs(v-y)||wall
    }));
  const furniture = new Map(data.furniture.map(b=>[b.name,{...b}]));
  let obstacles, revision=-1;
  const side = p => p.x<width/2 ? 'P1' : 'P2';
  const valid = p => p.x>=0 && p.x<=width && p.y>=0 && p.y<=height;
  function refresh() {
    obstacles=walls.concat([...furniture.values()]);
    revision++;
  }
  refresh();
  function restoreFurniture(snapshot){
    furniture.clear();
    for(const item of snapshot)furniture.set(item.name,{...item});
    refresh();
  }

  function canMove(id,a,b=a,r=radius) {
    return r>=0 && valid(a) && valid(b) && side(a)===id && side(b)===id &&
      !obstacles.some(box=>hits(a,b,box,r));
  }

  // null lifts a movable object; a center places it back. Reject invalid edits atomically.
  function relocate(name,center,feet=[]) {
    const original=data.furniture.find(f=>f.name===name);
    if (!original?.movable) return false;
    if (center===null) {
      if (!furniture.delete(name)) return false;
    } else {
      const next={...original,x:center.x,y:center.y};
      if (!valid(next) || side(next)!==side(original) ||
          obstacles.some(b=>b.name!==name && Math.abs(b.x-next.x)*2<b.w+next.w &&
            Math.abs(b.y-next.y)*2<b.h+next.h) ||
          feet.some(p=>hits(p,p,next,radius))) return false;
      furniture.set(name,next);
    }
    refresh();
    return true;
  }

  // A* with exact endpoint connectors. Recompute on each request against live footprints.
  function path(id,start,goal,r=radius) {
    const clear=(a,b=a)=>canMove(id,a,b,r);
    if (!clear(start)||!clear(goal)) return [];
    if (clear(start,goal)) return [start,goal];
    const open=new Map(), best=new Map();
    function offer(p,parent) {
      const key=p.x+','+p.y;
      const cost=parent ? parent.cost+distance(parent.p,p) : distance(start,p);
      if (best.has(key)&&best.get(key)<=cost) return;
      if (!clear(parent?.p??start,p)) return;
      best.set(key,cost);
      open.set(key,{key,p,parent,cost,score:cost+distance(p,goal)});
    }
    const offsets=[-step,0,step];
    for(const x of offsets) for(const y of offsets)
      offer({x:Math.round(start.x/step)*step+x,y:Math.round(start.y/step)*step+y});
    while(open.size) {
      let node;
      for(const n of open.values()) if (!node||n.score<node.score) node=n;
      open.delete(node.key);
      if (distance(node.p,goal)<=step*1.5 && clear(node.p,goal)) {
        const points=[goal];
        for(let n=node;n;n=n.parent) points.push(n.p);
        points.push(start);
        return points.reverse().filter((p,i,a)=>!i||distance(p,a[i-1])>0);
      }
      for(const dx of offsets) for(const dy of offsets)
        if (dx||dy) offer({x:node.p.x+dx,y:node.p.y+dy},node);
    }
    return [];
  }

  return {data,walls,canMove,path,relocate,restoreFurniture,
    get revision(){return revision;},
    get furniture(){return [...furniture.values()].map(b=>({...b}));},
    clearSight:(from,to)=>!walls.some(w=>hits(from,to,w,0)),
    roomAt:p=>data.rooms.find(b=>inside(p,b))?.name,
    zoneAt:p=>data.zones.find(b=>inside(p,b))?.name
  };
}
