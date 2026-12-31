const interval=1500;
const colors=['#ffc575','#ff9bc4','#9ee4ff','#fff0ab'];
const particles=Array.from({length:24},(_,index)=>{
  const angle=index*2*Math.PI/24;
  const speed=index%2?23:17;
  return {x:Math.cos(angle)*speed,y:Math.sin(angle)*speed};
});

export function showWindowFireworks(view,{width,scale,window:bounds}){
  const canvas=document.createElement('canvas');
  canvas.className='ending-fireworks';
  canvas.setAttribute('aria-hidden','true');
  canvas.width=scale;
  canvas.height=(bounds.bottom-bounds.top)*scale;
  const toWidth=pixels=>pixels/(width*scale)*100+'cqw';
  Object.assign(canvas.style,{
    left:toWidth(bounds.x*scale),top:toWidth(bounds.top*scale),
    width:toWidth(canvas.width),height:toWidth(canvas.height)
  });
  view.querySelector('canvas').after(canvas);
  const c=canvas.getContext('2d');
  const start=performance.now();

  function paint(elapsed){
    const burst=Math.floor(elapsed/interval);
    const age=elapsed%interval/1000;
    c.clearRect(0,0,canvas.width,canvas.height);
    if(age>=1.2)return;
    const x=canvas.width*(burst%2 ? .62 : .46);
    const y=canvas.height*(.26+(burst%3)*.17);
    c.strokeStyle=colors[burst%colors.length];
    c.fillStyle=c.strokeStyle;
    c.globalAlpha=1-age/1.2;
    for(const p of particles){
      const tail=Math.max(0,age-.13);
      const u=x+p.x*age,v=y+p.y*age+9*age**2;
      c.beginPath();
      c.moveTo(x+p.x*tail,y+p.y*tail+9*tail**2);
      c.lineTo(u,v);
      c.stroke();
      c.fillRect(u-.8,v-.8,1.6,1.6);
    }
  }

  function tick(now){
    if(!canvas.isConnected||view.hidden){
      canvas.remove();
      return;
    }
    paint(Math.max(0,now-start)+330);
    requestAnimationFrame(tick);
  }
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)paint(550);
  else requestAnimationFrame(tick);
}
