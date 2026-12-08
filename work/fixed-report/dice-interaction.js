const dieInteractions=new Map();
const diceFinePointer=matchMedia('(hover: hover) and (pointer: fine)');
const dieTick=(index,kind,level,face)=>{if(typeof playDieTick==='function')playDieTick(index,kind,level,face);};
function resetDieInteraction(index){dieInteractions.get(index)?.();}
function bindDieInteraction(button,index){
 let pointer=null,dragging=false,suppressPointerClick=false,charge=0,chargeFrame=0,releasedCharge=0;
 const batted={last:null,until:0};
 const style=(key,value)=>button.style.setProperty(key,value);
 // Holding a die still winds up the throw: after a beat it starts to rattle in the hand and sink into the felt,
 // harder the longer it is held, and the release throws it that much harder. A quick tap stays an ordinary throw.
 const CHARGE_DELAY=170,CHARGE_FULL=750;
 const chargeAt=now=>pointer&&!dragging?Math.max(0,Math.min(1,(now-pointer.down-CHARGE_DELAY)/CHARGE_FULL)):0;
 const stopCharge=()=>{if(chargeFrame&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(chargeFrame);chargeFrame=0;charge=0;style('--charge','0');button.removeAttribute('data-charging');};
 const windUp=now=>{
  chargeFrame=0;if(!pointer||dragging)return;
  charge=chargeAt(now);style('--charge',charge.toFixed(3));
  if(charge>0){
   if(!button.dataset.charging)button.dataset.charging='true';
   if(charge>=1&&!pointer.charged){pointer.charged=true;dieTick(index,'charged',1);}
   // The rattle quickens as the hold grows, like a die shaken in a closed hand.
   if(now>=pointer.nextRattle){dieTick(index,'rattle',.35+.65*charge);pointer.nextRattle=now+150-80*charge;}
  }
  if(typeof requestAnimationFrame==='function')chargeFrame=requestAnimationFrame(windUp);
 };
 // While a die is carried the saved pages under it let the pointer through, so the carry is never lost to them.
 const carrying=on=>{const root=document.documentElement;if(!root?.dataset)return;if(on)root.dataset.carrying='true';else delete root.dataset.carrying;};
 const reset=(settle=true)=>{
  // Only a die that was actually picked up has to be put back; a press alone never took hold of it.
  stopCharge();
  const id=pointer?.id,wasHeld=!!pointer,grabbed=!!pointer?.from;pointer=null;dragging=false;carrying(false);
  if(id!==undefined&&button.hasPointerCapture(id))button.releasePointerCapture(id);
  button.removeAttribute('data-pressed');button.removeAttribute('data-dragging');button.removeAttribute('data-hover');
  ['--touch-x','--touch-y','--touch-z'].forEach(key=>style(key,'0deg'));style('--lean-x','0');style('--lean-y','0');
  if(wasHeld&&settle){suppressPointerClick=true;if(grabbed)settleDieGrab(index);}
 };
 dieInteractions.set(index,reset);
 button.addEventListener('pointerenter',event=>{
  if(!diceFinePointer.matches||event.pointerType==='touch')return;
  button.dataset.hover='true';
  // A small anticipatory wobble, as if the die were picked up and weighed. `rotate` composes with the tilt.
  const grip=button.querySelector('.die-grip');
  if(grip?.animate&&!diceMotion.matches&&!dieStates[index].running&&!pointer)grip.animate([{rotate:'0deg'},{rotate:'-4deg',offset:.3},{rotate:'2.5deg',offset:.62},{rotate:'0deg'}],{duration:380,easing:'cubic-bezier(.33,1,.68,1)'});
 });
 button.addEventListener('pointerleave',()=>{if(!pointer)reset();});
 button.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0||pointer)return;
  const now=performance.now();
  // Wake the sound on the press, so its one-time setup is done before the release throws the die.
  if(typeof primeDiceAudio==='function')primeDiceAudio();
  // A press does not take hold of the die: one still in the air keeps moving until the click re-throws it
  // from where it is, or a drag picks it up.
  suppressPointerClick=false;releasedCharge=0;pointer={id:event.pointerId,x:event.clientX,y:event.clientY,from:null,down:now,nextRattle:0,charged:false,samples:[{x:event.clientX,y:event.clientY,t:now}]};
  button.setPointerCapture(event.pointerId);button.dataset.pressed='true';
  // A die still in the air is re-thrown by the click, not wound up.
  if(!dieStates[index].running){dieTick(index,'press');if(typeof requestAnimationFrame==='function')chargeFrame=requestAnimationFrame(windUp);}
 });
 button.addEventListener('pointermove',event=>{
  if(pointer){
   if(event.pointerId!==pointer.id)return;
   const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y,now=performance.now();
   pointer.samples.push({x:event.clientX,y:event.clientY,t:now});
   pointer.samples=pointer.samples.filter(sample=>now-sample.t<=120);
   if(!dragging&&Math.hypot(dx,dy)>7){stopCharge();dragging=true;carrying(true);button.dataset.dragging='true';pointer.from=beginDieGrab(index);pointer.face=dieTopFace(pointer.from.q);dieTick(index,'lift');}
   if(dragging){
    event.preventDefault();const face=moveDieGrab(index,pointer.from,dx,dy);
    // Each new face that comes up clicks into place under the finger.
    if(face!==pointer.face){pointer.face=face;dieTick(index,'face',1,face);}
   }
   return;
  }
  if(!diceFinePointer.matches||event.pointerType==='touch'||diceMotion.matches||dieStates[index].running)return;
  button.dataset.hover='true';
  // Swiped across quickly, the die is batted: it spins a little the way it was hit and wobbles back to rest.
  // A slow hover only leans. `rotate` composes with the lean, so the two never fight.
  {const now=performance.now(),last=batted.last;batted.last={x:event.clientX,t:now};
   const vx=last&&now-last.t>0&&now-last.t<60?(event.clientX-last.x)/(now-last.t):0;
   const grip=button.querySelector('.die-grip');
   if(Math.abs(vx)>1.4&&now>batted.until&&grip?.animate){
    batted.until=now+520;const kick=Math.sign(vx)*Math.min(16,6+Math.abs(vx)*3);
    grip.animate([{rotate:'0deg'},{rotate:kick+'deg',offset:.22},{rotate:(-kick*.45)+'deg',offset:.5},{rotate:(kick*.18)+'deg',offset:.74},{rotate:'0deg'}],{duration:520,easing:'cubic-bezier(.3,.7,.4,1)'});
    dieTick(index,'bat',Math.min(1,Math.abs(vx)/3.2));
   }}
  // Measured around the cube itself, so the lean is strongest right beside it.
  const cube=button.querySelector('.cube')?.getBoundingClientRect?.()||button.getBoundingClientRect(),reach=(cube.width||1)*1.1;
  const clamp=n=>Math.max(-1,Math.min(1,n)),x=clamp((event.clientX-cube.left-cube.width/2)/reach),y=clamp((event.clientY-cube.top-cube.height/2)/reach);
  style('--lean-x',x.toFixed(3));style('--lean-y',y.toFixed(3));
  style('--touch-x',(-y*18).toFixed(2)+'deg');style('--touch-y',(x*24).toFixed(2)+'deg');style('--touch-z',(x*8).toFixed(2)+'deg');
 });
 button.addEventListener('pointerup',event=>{
  if(!pointer||event.pointerId!==pointer.id)return;
  const wasDragging=dragging,now=performance.now(),rect=button.getBoundingClientRect();
  const inside=event.clientX>=rect.left&&event.clientX<=rect.left+rect.width&&event.clientY>=rect.top&&event.clientY<=rect.top+rect.height;
  // Only recent motion counts. Dragging far and holding still chooses a face.
  const recent=pointer.samples.filter(sample=>now-sample.t<=100),first=recent[0];
  const dt=first?Math.max(16,now-first.t):1,vx=first?(event.clientX-first.x)/dt:0,vy=first?(event.clientY-first.y)/dt:0,speed=Math.hypot(vx,vy);
  if(wasDragging)moveDieGrab(index,pointer.from,event.clientX-pointer.x,event.clientY-pointer.y);
  releasedCharge=!wasDragging&&inside?chargeAt(now):0;
  reset(!wasDragging&&!inside);
  if(wasDragging){
   suppressPointerClick=true;
   // Let go of a carried die: a flick throws it with the hand's speed, a still hand drops it with the face
   // it shows on top. Either way it is guided to the page beside it.
   const release={velocity:[vx*1000,vy*1000],guided:true};
   if(speed>.6)roll(index,{direction:Math.sign(vx)||1,strength:Math.min(1,(speed-.6)/1.8),axis:[-vy/speed,0,vx/speed],flick:true,...release});
   else{
    const face=dieTopFace(dieStates[index].pose.q);
    // Let go without turning a new face up, nothing was chosen, so it is still a roll: a click that slipped
    // and a swipe too gentle to be a flick are both thrown at the page, like a click.
    if(typeof dieShowsFace==='function'&&dieShowsFace(index,face))roll(index);
    else if(typeof dropDie==='function')dropDie(index,face,release);
    else{dieTick(index,'set');chooseDieFace(index,face);}
   }
  }else if(!inside)suppressPointerClick=true;
 });
 const cancel=event=>{if(pointer&&event.pointerId===pointer.id){suppressPointerClick=true;reset();}};
 button.addEventListener('pointercancel',cancel);button.addEventListener('lostpointercapture',cancel);
 button.addEventListener('click',event=>{
  if(event.detail&&suppressPointerClick){suppressPointerClick=false;return;}
  const wound=event.detail?releasedCharge:0;releasedCharge=0;reset(false);
  // A wound-up release throws higher, spins more and strikes the page harder; a tap is the ordinary throw.
  if(wound>.05){roll(index,{direction:index?-1:1,strength:Math.min(1,.4+.6*wound),wound});}
  else roll(index);
 });
 button.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&pointer){event.preventDefault();suppressPointerClick=true;reset();return;}
  if(event.key.startsWith('Arrow')){
   event.preventDefault();reset();const from=beginDieGrab(index),size=button.querySelector('.cube').clientWidth||94;
   moveDieGrab(index,from,event.key==='ArrowRight'?size:event.key==='ArrowLeft'?-size:0,event.key==='ArrowDown'?size:event.key==='ArrowUp'?-size:0);
   dieTick(index,'set');chooseDieFace(index,dieTopFace(dieStates[index].pose.q));return;
  }
  if(event.key===' '||event.key==='Enter')button.dataset.pressed='true';
 });
 button.addEventListener('keyup',event=>{if(event.key===' '||event.key==='Enter')button.removeAttribute('data-pressed');});
 button.addEventListener('blur',()=>reset());
 diceMotion.addEventListener('change',()=>reset());diceFinePointer.addEventListener('change',()=>reset());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
}
