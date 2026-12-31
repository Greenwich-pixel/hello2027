const directions=[
  {name:'上',x:0,y:1}, {name:'右',x:-1,y:0},
  {name:'下',x:0,y:-1}, {name:'左',x:1,y:0}
];

export function wallAttack(house,id,turn,target,player){
  const width=house.data.width/2, left=id==='P1'?0:width;
  const right=left+width, bottom=house.data.height;
  const direction=directions[turn%directions.length], aim=target??player;
  const x=direction.x>0?left:direction.x<0?right:aim.x;
  const y=direction.y>0?0:direction.y<0?bottom:aim.y;
  const depth=target?(target.x-x)*direction.x+(target.y-y)*direction.y+1:5;
  return {id,x,y,depth,direction,target,stage:'warning'};
}

export function inStrip(attack,point){
  const {x,y}=attack.direction, dx=point.x-attack.x,dy=point.y-attack.y;
  const depth=dx*x+dy*y;
  return depth>=0&&depth<=attack.depth&&Math.abs(dx*y-dy*x)<=1.5;
}
