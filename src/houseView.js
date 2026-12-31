import { loadLevel1,bindLevel1 } from './level1.js';
import { bindLevel2 } from './level2.js';
import { bindAmmo } from './ammo.js';
import { bindCombat, shotRange } from './combat.js';
import { bindVictory } from './victory.js';
import { paintFestiveRoom,showEnding } from './ending.js';
import { bindResults } from './result.js';
import { createInventory,loadItems } from './items.js';
import { loadReading,bindInteraction } from './interaction.js';
import { bindInput } from './input.js';
import { mountBoards } from './boards.js';
import { loadStory, playDialogue } from './dialogue.js';
import { loadHouse } from './room.js';

// The panorama uses house coordinates throughout. The lower four rows belong to the story UI.
export function paintHouse(canvas, house, players, items = house.data.points.filter(p=>!p.name.endsWith('落点')), camera=null, festive=false) {
  const {data:d}=house, S=d.scale;
  canvas.width=(camera?.width??d.width)*S;
  canvas.height=d.height*S;
  const c=canvas.getContext('2d');
  if(camera) c.translate(-camera.x*S,0);
  const ink='#553d47', wood='#a66146', honey='#e7aa68', paper='#fff1cb', navy='#313255';
  function rect(x,y,w,h,color,r=0) {
    c.fillStyle=color; c.beginPath(); c.roundRect(x,y,w,h,r); c.fill();
  }
  function dot(x,y,r,color) {
    c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
  }
  function line(x,y,u,v,color,width=2) {
    c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.stroke();
  }
  function place(b,draw) {
    c.save(); c.translate(b.x*S,b.y*S);
    draw(); c.restore();
  }
  function glow(x,y,r) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#ffedaf88');g.addColorStop(1,'#ffb56800');
    dot(x,y,r,g);
  }
  function rug(x,y,w,h,base,trim) {
    rect(x,y,w,h,base,9);
    for(const t of [5,9]){
      c.strokeStyle=trim;c.lineWidth=1;c.strokeRect(x+t,y+t,w-2*t,h-2*t);
    }
    for(let i=16;i<w-10;i+=12)for(const j of [y,y+h])line(x+i,j-3,x+i,j+3,trim,3);
  }
  function plant(x,y) {
    dot(x+3,y+5,16,'#46243245');dot(x,y,15,wood);dot(x,y,11,ink);
    for(let i=0;i<7;i++){
      c.save();c.translate(x,y);c.rotate(i*.9);
      c.fillStyle=i%2?'#386760':'#71905c';c.beginPath();c.ellipse(0,9,5,13,0,0,7);c.fill();c.restore();
    }
    dot(x,y,5,'#b2c575');
  }
  for(const room of d.rooms)place(room,()=>{
    const w=room.w*S,h=room.h*S;
    c.translate(-w/2,-h/2);
    const tile=['厨房','浴室'].includes(room.name);
    const colors={厨房:'#e2bc91',浴室:'#9cbfc1',客厅:'#d89b68',卧室:'#ce926b',电脑室:'#b57b61'};
    rect(0,0,w,h,colors[room.name]);
    const step=tile?25:20;
    c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
    for(let y=0;y<h;y+=step){
      rect(0,y,w,1.5,'#6e494529');
      const gap=tile?25:132;
      for(let x=tile?0:-(y/step%3)*44;x<w;x+=gap){
        rect(x,y,1.5,step,'#60404022');
        if(!tile)rect(x+17,y+6,56,1,'#ffe3b429');
      }
    }
    const shade=c.createLinearGradient(0,0,0,36);
    shade.addColorStop(0,'#452b4966');shade.addColorStop(1,'#452b4900');
    rect(0,0,w,36,shade);c.restore();
  });
  rug(89,265,198,230,'#ab594b','#edb681');
  rug(689,23,225,162,'#71785c','#d7cf90');
  rug(971,283,209,90,'#475579','#95a4ad');
  // Shoji lattice, night skyline and moon at the approved living-room window.
  const wy=d.window.top*S, wh=(d.window.bottom-d.window.top)*S;
  rect(0,wy,44,wh,navy);dot(21,wy+25,10,paper);
  for(let i=0;i<4;i++){
    rect(i*10,wy+86-i%3*16,10,74+i%3*16,'#171f42');
    for(let j=0;j<4;j++)rect(i*10+3,wy+92+j*15,4,6,'#ffc488');
  }
  for(let y=wy;y<=wy+wh;y+=40)rect(0,y,48,4,ink);
  rect(42,wy,6,wh,wood);
  for(const [x,y] of [[45,240],[590,518],[943,48],[688,278],[1234,359],[327,45]])plant(x,y);
  for(const [x,y] of [[77,240],[942,51],[1229,280],[493,154]])glow(x,y,108);
  // Paired tatami cushions and low lanterns.
  for(const x of [143,224]){
    rect(x,473,34,32,'#763e42',6);rect(x+2,471,30,30,'#edb55c',6);dot(x+17,486,2,wood);
  }
  for(const [x,y] of [[707,62],[893,62],[68,242]]){
    dot(x,y,15,ink);dot(x,y,12,'#ffce7b');dot(x,y,8,paper);glow(x,y,65);
  }
  for(const wall of house.walls)place(wall,()=>{
    const w=wall.w*S,h=wall.h*S;
    rect(-w/2,-h/2+4,w,h+4,'#42253b55');
    rect(-w/2,-h/2,w,h,ink);
    rect(-w/2+2,-h/2+1,w-4,h-4,'#905743');
  });
  const renderers={
    橱柜(){
      rect(3,3,154,32,'#ffe2ae',3);rect(11,6,57,24,'#91a9ad',5);
      rect(16,9,46,18,'#779599',4);rect(35,3,7,12,paper,2);
      for(const x of [109,137]){dot(x,19,12,navy);dot(x,19,8,'#ac6d58');dot(x,19,6,navy)}
    },
    冰箱(){rect(2,1,76,35,'#e3eee4',5);rect(49,1,2,35,'#9ca8ae');rect(10,31,29,3,ink);rect(60,31,12,3,ink)},
    浴缸(){rect(2,2,116,76,'#fffae4',14);rect(10,10,100,60,'#60a6ba',18);rect(14,15,91,50,'#8dd2d1',14);
      for(const [x,y,r] of [[36,26,6],[51,39,4],[29,42,3],[75,51,6]])dot(x,y,r,'#eaffef');
      rect(4,36,16,8,'#8799a1',3)},
    马桶(){rect(1,1,26,38,'#eff7f4',5);rect(24,2,53,36,'#fffdf2',18);rect(32,8,36,23,'#b6d4d6',12);dot(14,11,4,'#92a5b3')},
    沙发(){rect(1,1,118,76,'#416462',10);for(const x of [14,61])rect(x,14,45,56,'#79a69a',5);
      rect(2,1,116,19,'#5d9086',7);for(const x of [2,105])rect(x,13,13,59,'#9eb99c',5);
      rect(21,24,26,22,'#f2c873',5);rect(75,24,23,22,'#ef9971',4)},
    茶几(){rect(2,2,76,36,honey,6);rect(12,7,56,26,wood,4);dot(30,20,9,'#8dbaad');dot(51,19,6,paper);dot(51,19,4,'#80503f')},
    床(){rect(4,5,152,110,'#ffe4b5',7);for(const x of [12,85])rect(x,10,62,26,'#fff6da',7);
      rect(4,41,152,74,'#587c96',6);rect(4,39,152,17,'#9abdbb',5);
      for(let x=15;x<155;x+=18)line(x,58,x,112,'#799baa',2)},
    衣柜(){for(const x of [3,41]){rect(x,3,36,33,honey,2);rect(x+4,6,28,27,'#b97950');dot(x+18,27,3,ink)}},
    电脑桌(){rect(2,2,156,36,honey,3);rect(40,-9,77,30,navy,4);rect(44,-5,69,21,'#72b3d5',2);
      line(49,2,75,2,paper);line(49,7,64,7,paper);rect(50,24,58,11,ink,2);rect(127,3,22,32,navy,3);dot(138,14,7,'#91d6d9')},
    书架(){for(let i=0;i<10;i++)rect(5+i*7,4,6,31,[navy,'#d98076',paper,'#88b7aa'][i%4],1);rect(0,17,80,4,wood)}
  };
  for(const b of house.furniture)place(b,()=>{
    const w=b.w*S,h=b.h*S;
    c.translate(-w/2,-h/2);
    rect(3,6,w,h,'#48293655',7);rect(0,0,w,h,ink,6);renderers[b.name]();
  });
  if(camera?.level>=2) for(const z of d.zones) {
    place(z,()=>{
      const w=z.w*S,h=z.h*S;
      rect(-w/2,-h/2,w,h,'#884320aa',6);
      c.strokeStyle='#ffe39c';
      c.lineWidth=3;c.setLineDash([8,4]);c.strokeRect(-w/2,-h/2,w,h);
      c.fillStyle=paper;c.textAlign='center';c.font='bold 17px Microsoft YaHei';
      c.fillText('投掷',0,6);
    });
  }
  if(camera?.level===2)for(const slot of d.slots){
    if(items.some(item=>item.status==='PLACED'&&item.slot===slot.name))continue;
    place(slot,()=>{
      c.strokeStyle='#fff1bb';c.lineWidth=2;c.setLineDash([4,3]);
      c.beginPath();c.arc(0,0,15,0,Math.PI*2);c.stroke();
    });
  }
  for(const item of items)place(item,()=>{
    if(item.kind==='stone'){
      const color=item.side==='P1'?'#86dcff':'#ff9fd2';
      glow(0,0,26);
      dot(0,0,9,color);
      dot(-2,-2,3,paper);
      return;
    }
    dot(2,4,13,'#392c4644');
    switch(item.name){
      case '茶几':case '书架':{
        const w=item.w*S,h=item.h*S;
        c.translate(-w/2,-h/2);
        rect(0,0,w,h,ink,6);
        renderers[item.name]();
        break;
      }
      case '书':rect(-11,-13,22,27,navy,3);rect(-7,-10,16,20,'#cf5852');rect(-4,-6,10,4,paper);break;
      case '鼠标':rect(-9,-13,18,26,navy,9);rect(-6,-10,12,20,'#fff3d1',6);rect(-1,-8,2,7,ink);break;
      case '枕头':rect(-17,-11,34,22,ink,5);rect(-15,-9,30,18,paper,5);break;
      case '杯':dot(10,0,6,paper);dot(10,0,3,wood);dot(0,0,11,paper);dot(0,0,8,wood);break;
      case '遥控器':rect(-7,-15,14,30,navy,3);dot(-3,-10,2,'#f17b71');dot(0,0,4,'#99c1ce');break;
      case '浴巾':rect(-14,-10,28,20,'#f9e5c3',4);rect(-8,-10,4,20,'#dc7461');break;
    }
  });
  const attack=camera?.attack;
  if(camera?.level===3&&camera.bossHp>0){
    c.save();
    c.strokeStyle='#a8ff9c';c.lineWidth=2;c.setLineDash([8,6]);
    for(const {position} of players){
      c.beginPath();c.arc(position.x*S,position.y*S,shotRange*S,0,Math.PI*2);c.stroke();
    }
    c.restore();
  }
  if(attack&&attack.id===camera.id){
    const {x,y,depth,direction,stage}=attack;
    const horizontal=direction.x!==0;
    const left=horizontal?Math.min(x,x+direction.x*depth):x-1.5;
    const top=horizontal?y-1.5:Math.min(y,y+direction.y*depth);
    const w=(horizontal?depth:3)*S,h=(horizontal?3:depth)*S;
    rect(left*S,top*S,w,h,stage==='warning'?'#fc58454a':'#ff714176');
    c.save();
    c.strokeStyle='#ffe2a1';
    c.lineWidth=3;c.setLineDash([8,5]);c.strokeRect(left*S,top*S,w,h);
    c.restore();
    const bx=(x+direction.x*.55)*S,by=(y+direction.y*.55)*S;
    dot(bx,by,24,'#341c45');dot(bx,by,18,'#954973');
    dot(bx-6,by-3,3,paper);dot(bx+6,by-3,3,paper);
    if(stage==='warning'){
      c.beginPath();c.arc(bx+2,by+3,8,0,Math.PI);
      c.strokeStyle=paper;c.lineWidth=2;c.stroke();
    }
  }
  for(const shot of camera?.projectiles??[]){
    if(shot.side===camera.id)dot(shot.x*S,shot.y*S,6,'#fff1a6');
  }
  if(festive)paintFestiveRoom(c,d);
  for(const p of players)place(p.position??d.spawns[p.id],()=>{
    const pos=p.position??d.spawns[p.id];
    const dir=pos.facing==='left'?-1:1;
    if(camera){
      const angle=pos.aim?Math.atan2(pos.aim.y,pos.aim.x):dir<0?Math.PI:0;
      c.save();c.rotate(angle);c.fillStyle=paper;c.strokeStyle=ink;c.lineWidth=2;
      c.beginPath();c.moveTo(26,0);c.lineTo(16,-6);c.lineTo(16,6);c.closePath();c.fill();c.stroke();c.restore();
      // Keep the sprite visible when its foot anchor approaches the upper wall.
      const k=Math.min(1,pos.y*S/66);
      c.scale(k,k);
    }
    if(p.seated){
      dot(0,-1,16,'#53344244');
      const lean=p.id==='P1'?3:-3;
      rect(-16,-13,25,12,navy,6);
      rect(-12,-30,26,22,p.coat,8);
      dot(lean,-38,18,p.hair);
      dot(lean-5,-36,13,'#ffddbb');
      dot(lean-13,-38,2,ink);
      dot(lean-5,-38,2,ink);
      rect(-13,-25,27,5,'#ad3e4c',2);
      return;
    }
    dot(0,-4,15,'#53344244');
    for(const x of [-10,2])rect(x,-12,8,12,navy,3);
    rect(-14,-34,28,25,p.coat,8);dot(0,-44,21,p.hair);dot(dir*5,-41,15,'#ffddbb');
    rect(-15,-60,30,11,p.hair,5);dot(dir*12,-42,2,ink);dot(dir*2,-42,2,ink);
    dot(-dir*12,-53,3,'#ffdb78');
    if(camera && pos.y*S<94)c.translate(pos.x-camera.x<camera.width/2?42:-42,48);
    rect(-18,-91,36,21,navy,9);
    c.fillStyle=paper;c.font='bold 13px sans-serif';c.textAlign='center';c.fillText(p.id,0,-76);
  });
}

export async function showOpening(run,looks,portrait) {
  const [house,story,reading,definitions,goals]=await Promise.all([loadHouse(),loadStory(),loadReading(),loadItems(),loadLevel1()]);
  const view=document.querySelector('#opening');
  const players=run.players.map(p=>({...looks.find(l=>l.id===p.role),...p}));
  paintHouse(view.querySelector('canvas'),house,players);
  const seats=players.map(p=>{
    const seat=document.createElement('li');
    seat.dataset.role=p.role;
    seat.dataset.player=p.id;
    seat.dataset.facing=house.data.spawns[p.id].facing;
    seat.setAttribute('aria-label',[p.id,p.device,p.room].join(' · '));
    const svg=portrait(p).querySelector('svg');
    svg.setAttribute('viewBox','0 0 140 176');
    svg.querySelector('circle').remove();
    svg.querySelector('path[stroke="#833f49"]').classList.add('mouth');
    svg.insertAdjacentHTML('afterbegin',`<path fill="${p.coat}" d="M8 176Q9 100 70 100Q131 100 132 176Z"/>`);
    svg.insertAdjacentHTML('beforeend','<path class="brows" display="none" stroke="#412b39" stroke-width="3" d="M47 59l15 5m16 0 15-5"/>');
    seat.append(svg);
    return seat;
  });
  view.querySelector('ul').replaceChildren(...seats);
  run.phase='scene-001';
  view.dataset.phase=run.phase;
  view.dataset.runId=run.runId;
  playDialogue(view,story,'opening',next=>{
    run.phase=next;
    view.dataset.phase=next;
    view.dataset.window='';
    const positions=run.players.map(p=>({
      id:p.id,role:p.role,room:p.room,...house.data.spawns[p.id]
    }));
    run.boards=mountBoards(document.querySelector('#boards'),house,players,positions,paintHouse);
    const boardView=document.querySelector('#boards');
    run.inventory=createInventory(run,house,definitions,reading);
    run.controls=bindInput(boardView,run,house);
    bindResults(boardView,run);
    run.disposeLevel2=bindLevel2(boardView,run,house,goals.targets);
    run.disposeAmmo=bindAmmo(boardView,run,house);
    run.disposeCombat=bindCombat(boardView,run,house);
    run.disposeInteraction=bindInteraction(boardView,run,house,reading);
    run.disposeLevel1=bindLevel1(boardView,run,goals);
    run.disposeVictory=bindVictory(boardView,run,house,()=>showEnding(boardView,run,house,players,story,paintHouse));
    view.hidden=true;
    view.dispatchEvent(new CustomEvent('dialogue-end',{
      bubbles:true,detail:{runId:run.runId,phase:next,positions}
    }));
  });
  view.hidden=false;
  view.focus();
}
