import {playDialogue} from './dialogue.js';
import {showWindowFireworks} from './fireworks.js';
import {offerResults} from './result.js';

export function showEnding(boardView,run,house,players,story,paint){
  const view=document.querySelector('#opening');
  const {items,furniture}=run.victory;
  const cast=players.map((player,index)=>({
    ...player,seated:true,position:{x:2.25+index*.95,y:10.5,facing:'left'}
  }));
  const layout={data:house.data,walls:house.walls,furniture};
  boardView.hidden=true;
  view.hidden=false;
  delete view.dataset.window;
  view.dataset.phase='scene-003';
  view.setAttribute('aria-label','出租屋结尾');
  view.querySelector('ul').setAttribute('aria-label','结尾角色');
  paint(view.querySelector('canvas'),layout,cast,items.filter(item=>item.kind!=='furniture'),null,true);
  showWindowFireworks(view,layout.data);
  view.focus();
  playDialogue(view,story,'ending',phase=>{
    run.phase=phase;
    view.dataset.phase=phase;
    view.dataset.window='';
    const box=view.querySelector('footer');
    box.dataset.greeting='';
    box.querySelector('.speaker').textContent='';
    box.querySelector('.speech').textContent=story.ending.greeting;
    offerResults(view,run.result);
    view.dispatchEvent(new CustomEvent('ending-complete',{bubbles:true,detail:{runId:run.runId}}));
  });
}

export function paintFestiveRoom(context,{scale}){
  context.save();
  context.scale(scale,scale);
  // Warm light around the window, a paper garland and two hanging lanterns.
  const glow=context.createRadialGradient(2.75,9.2,.25,2.75,9.2,4.5);
  glow.addColorStop(0,'#ffcc724f');
  glow.addColorStop(1,'#ffcc7200');
  context.fillStyle=glow;
  context.fillRect(0,5,7.25,9);
  context.strokeStyle='#ffe3a7';
  context.lineWidth=.04;
  context.beginPath();
  context.moveTo(1.6,5.45);
  context.quadraticCurveTo(4.4,6.4,7.2,5.45);
  context.stroke();
  for(let i=0;i<8;i++){
    const x=1.85+i*.72, y=5.45+(.45*(1-((x-4.4)/2.8)**2));
    context.fillStyle=i%2?'#f0bf68':'#cf5060';
    context.beginPath();
    context.moveTo(x-.17,y);
    context.lineTo(x+.17,y);
    context.lineTo(x,y+.38);
    context.fill();
  }
  for(const y of [6.65,11.42]){
    context.fillStyle='#ad3e4c';
    context.beginPath();
    context.ellipse(.68,y,.32,.26,0,0,Math.PI*2);
    context.fill();
    context.fillStyle='#ffd681';
    context.fillRect(.48,y-.27,.4,.05);
    context.fillRect(.48,y+.22,.4,.05);
    context.fillRect(.65,y+.27,.06,.18);
  }
  context.restore();
}
