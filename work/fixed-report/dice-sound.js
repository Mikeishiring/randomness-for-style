// Synthesised, so nothing loads and no two throws sound alike. Each die matches its own material:
// the ink die is dense matte resin-ebony with a crisp block clack, the vermilion die a warmer
// lacquered hardwood. Every contact follows the simulated 3D bounce — corner snap vs flat face slap,
// felt coaster vs bare desk, aerial drop vs ground settle, and live stereo position across the table.
let diceAudioContext=null,diceNoise=null,diceSoundEnabled=true;
const diceVoices=[new Set(),new Set(),new Set()],diceSoundVersions=[0,0,0],diceBuzzTimers=[new Set(),new Set(),new Set()];
const DIE_MATERIALS=[
 {click:2850,lowBody:640,body:1260,bodyQ:3.8,ring:1420,ringWave:'triangle',thump:124,air:1650},
 {click:2420,lowBody:490,body:890,bodyQ:3.6,ring:1020,ringWave:'sine',thump:104,air:1380}
];
// Subtle natural pitch steps across the six faces when turning a die in the hand.
const FACE_PITCH=[.95,.99,1.03,1.07,1.11,1.16];
try{diceSoundEnabled=localStorage.getItem('design-dice-sound')!=='off';}catch{/* File storage can be unavailable. */}
function updateSoundButton(){const button=document.querySelector('#sound-toggle');button.textContent=diceSoundEnabled?'Sound on':'Sound off';button.setAttribute('aria-pressed',String(diceSoundEnabled));}
// Opening the audio device takes Chrome over a tenth of a second. It is opened while the page is idle, ahead of
// the first press, so that press is not held up; it stays suspended and silent until a visitor acts.
function warmDiceAudio(){
 if(!diceSoundEnabled||diceAudioContext)return;
 try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;diceAudioContext=new Audio();diceRoomInput(diceAudioContext);}catch{}
}
function initDiceSound(){
 const button=document.querySelector('#sound-toggle');updateSoundButton();
 if(typeof requestIdleCallback==='function')requestIdleCallback(warmDiceAudio,{timeout:4000});
 if(!(window.AudioContext||window.webkitAudioContext)){button.disabled=true;button.textContent='Sound unavailable';button.setAttribute('aria-pressed','false');return;}
 button.addEventListener('click',()=>{diceSoundEnabled=!diceSoundEnabled;updateSoundButton();try{localStorage.setItem('design-dice-sound',diceSoundEnabled?'on':'off');}catch{}
  if(diceSoundEnabled)primeDiceAudio();else [0,1,2].forEach(cancelDieSound);
 });
}
async function primeDiceAudio(){
 if(!diceSoundEnabled)return null;
 try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return null;if(!diceAudioContext){diceAudioContext=new Audio();diceRoomInput(diceAudioContext);}if(diceAudioContext.state==='suspended')await diceAudioContext.resume();return diceAudioContext.state==='running'?diceAudioContext:null;}catch{return null;}
}
// Channel 0 and 1 are the dice; channel 2 is the page.
function cancelDieSound(index){
 diceSoundVersions[index]++;
 for(const voice of diceVoices[index]){for(const source of voice.sources){try{source.stop();}catch{}}voice.nodes.forEach(node=>node.disconnect());}
 diceVoices[index].clear();
 diceBuzzTimers[index].forEach(timer=>clearTimeout(timer));diceBuzzTimers[index].clear();
}
const soundBetween=(min,max)=>min+(max-min)*Math.random();
function diceNoiseBuffer(context){
 if(!diceNoise){diceNoise=context.createBuffer(1,Math.ceil(context.sampleRate*.6),context.sampleRate);const samples=diceNoise.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;}
 return diceNoise;
}
// Every voice meets in one calm output bus with gentle headroom so hits stay relaxed and tactile, never harsh.
let diceMaster=null;
function diceOutput(context){
 if(diceMaster?.context===context)return diceMaster.input;
 const gain=context.createGain(),limiter=context.createDynamicsCompressor();
 gain.gain.value=.78;
 limiter.threshold.value=-8;limiter.knee.value=12;limiter.ratio.value=4;limiter.attack.value=.003;limiter.release.value=.06;
 gain.connect(limiter);limiter.connect(context.destination);
 diceMaster={context,input:gain};return gain;
}
// A warm, close tabletop room: subtle early desk reflections and damped highs so bounces stay natural and calm.
let diceRoom=null;
function diceRoomInput(context){
 if(diceRoom?.context===context)return diceRoom.input;
 const convolver=context.createConvolver(),wet=context.createGain(),length=Math.ceil(context.sampleRate*.18),impulse=context.createBuffer(2,length,context.sampleRate);
 for(let channel=0;channel<2;channel++){
  const samples=impulse.getChannelData(channel),early=Math.floor(context.sampleRate*(channel?.0065:.0045));
  let lp=0;
  for(let i=0;i<length;i++){
   const raw=Math.random()*2-1;lp=lp*.78+raw*.22;
   const env=(1-i/length)**3.6,tap=Math.abs(i-early)<5?.22*(1-Math.abs(i-early)/5):0;
   samples[i]=(lp+tap)*env;
  }
 }
 convolver.buffer=impulse;wet.gain.value=.09;convolver.connect(wet);wet.connect(diceOutput(context));
 diceRoom={context,input:convolver};return convolver;
}
// One voice: a set of sources into a shared panner, released together.
function diceVoice(context,index,pan){
 const panner=context.createStereoPanner(),voice={sources:[],nodes:[panner],out:panner,end:0};
 panner.pan.value=Math.max(-1,Math.min(1,pan));panner.connect(diceOutput(context));panner.connect(diceRoomInput(context));
 diceVoices[index].add(voice);return voice;
}
function finishVoice(voice,index){
 const last=voice.sources.at(-1);if(!last)return;
 last.onended=()=>{diceVoices[index].delete(voice);voice.nodes.forEach(node=>node.disconnect());};
}
// Filtered noise impulses: corner snaps, resonant woody/resin block bodies, desk knocks and paper.
function noiseBurst(context,voice,time,{type,frequency,q=1,peak,decay,rate=1,offset=0,attack=.0006}){
 const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
 source.buffer=diceNoiseBuffer(context);source.playbackRate.value=rate;
 filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;
 gain.gain.setValueAtTime(.0001,time);gain.gain.linearRampToValueAtTime(peak,time+attack);gain.gain.exponentialRampToValueAtTime(.0001,time+attack+decay);
 source.connect(filter);filter.connect(gain);gain.connect(voice.out);
 voice.sources.push(source);voice.nodes.push(source,filter,gain);
 source.start(time,offset);source.stop(time+attack+decay+.012);
 return gain;
}
// A short damped resonance with a clean attack so there are no digital pops.
function toneBurst(context,voice,time,{wave='sine',from,to=from,peak,decay,attack=.0015}){
 const tone=context.createOscillator(),gain=context.createGain();
 tone.type=wave;tone.frequency.setValueAtTime(from,time);
 if(to!==from)tone.frequency.exponentialRampToValueAtTime(to,time+attack+decay);
 gain.gain.setValueAtTime(.0001,time);gain.gain.linearRampToValueAtTime(peak,time+attack);gain.gain.exponentialRampToValueAtTime(.0001,time+attack+decay);
 tone.connect(gain);gain.connect(voice.out);
 voice.sources.push(tone);voice.nodes.push(tone,gain);
 tone.start(time);tone.stop(time+attack+decay+.015);
}
// Immediate launch feedback at t=0: a brief felt-lift and nimble fingertip release scaled to throw strength/charge.
function diceLaunch(context,index,time,strength,character,wound=0,drop=false,pan=null){
 const material=DIE_MATERIALS[index],voice=diceVoice(context,index,pan??character.pan);
 const scale=(drop?.42:1)*Math.min(1.25,strength),dur=.044+.034*scale+.028*wound;
 noiseBurst(context,voice,time,{type:'lowpass',frequency:740+360*wound,q:.7,peak:(.048+.036*wound)*scale,decay:.015,rate:soundBetween(.92,1.1),offset:Math.random()*.4,attack:.0012});
 const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
 source.buffer=diceNoiseBuffer(context);filter.type='bandpass';filter.Q.value=1.0;
 filter.frequency.setValueAtTime(material.air*.65,time);filter.frequency.exponentialRampToValueAtTime(material.air*(1.05+.22*wound),time+dur);
 gain.gain.setValueAtTime(.0001,time);gain.gain.linearRampToValueAtTime((.022+.024*wound)*scale,time+dur*.28);gain.gain.exponentialRampToValueAtTime(.0001,time+dur);
 source.connect(filter);filter.connect(gain);gain.connect(voice.out);
 voice.sources.push(source);voice.nodes.push(source,filter,gain);
 source.start(time,Math.random()*.35);source.stop(time+dur+.012);
 finishVoice(voice,index);
}
// One die landing: physically modelled from its orientation (sharp corner snap vs flat face slap),
// drop height (aerial bounce vs ground roll-over settle), and surface (felt coaster vs bare hard desk).
function diceImpact(context,index,time,strength,character,first=false,bounce=0,surface=null){
 const material=DIE_MATERIALS[index],tone=character.tone;
 const flat=surface?.flat??(bounce>=2?.85:bounce===1?.55:.35);
 const air=surface?.air??(first?.85:Math.max(.1,.52-bounce*.16));
 const onTray=surface?.onTray??true,pan=surface?.pan??character.pan;
 const voice=diceVoice(context,index,pan),tight=1+Math.min(3,bounce)*.018;
 // Corner contact transient: crisp without biting, brighter on sharp corners and bare desk, warmer when flat on felt.
 const clickFreq=material.click*character.bright*(1.12-.22*flat)*(onTray?.92:1.12);
 const clickPeak=(.24+.09*(1-flat))*(onTray?.86:1.12)*strength;
 noiseBurst(context,voice,time,{type:'highpass',frequency:clickFreq,q:.85,peak:clickPeak,decay:.0055+.0045*(1-flat*.35),rate:soundBetween(.94,1.08),offset:Math.random()*.4,attack:.00075});
 // Solid matte resin / hardwood cube body resonance (filtered noise impulse so it sounds wooden, never beepy).
 const bodyFreq=material.body*tone*tight*(1.04-.07*flat);
 noiseBurst(context,voice,time,{type:'bandpass',frequency:bodyFreq,q:material.bodyQ*(onTray?.95:1.08),peak:(.35+.12*flat)*(onTray?.95:1.08)*strength,decay:(.017+.01*flat)*(onTray?1.08:.86),rate:soundBetween(.92,1.08),offset:Math.random()*.4,attack:.0007});
 // Warm lower cube-and-coaster resonance: blooms on flat face slaps and felt landings, lighter on sharp corner ticks.
 noiseBurst(context,voice,time,{type:'bandpass',frequency:material.lowBody*tone*(1.04-.08*flat),q:2.5,peak:(.14+.2*flat+.1*air)*(onTray?1.1:.8)*strength,decay:.022+.014*flat,rate:soundBetween(.94,1.06),offset:Math.random()*.4,attack:.0008});
 // Quiet, tightly damped rigid-body edge mode: adds solid block density without sounding synthetic.
 toneBurst(context,voice,time,{wave:material.ringWave,from:material.ring*tone*tight*soundBetween(.99,1.015)*1.006,to:material.ring*tone*tight*.99,peak:(.036+.018*(1-flat))*(onTray?.85:1.12)*strength,decay:.011+.004*(1-flat),attack:.0007});
 // Grounded desk/coaster thump on the first landing, shaped by flat face contact and felt cushion.
 if(first)toneBurst(context,voice,time,{from:material.thump*tone,to:material.thump*.56,peak:.15*(.72+.28*flat)*(onTray?1.06:.78)*strength,decay:.044,attack:.0014});
 finishVoice(voice,index);
 return voice;
}
// The die striking the paper report's edge: that die's own corner tap paired with a dry cardstock/board thock.
function diceKnock(context,index,time,strength,pan=null){
 const material=DIE_MATERIALS[index],voice=diceVoice(context,index,pan??(index?.18:-.18));
 noiseBurst(context,voice,time,{type:'highpass',frequency:4700,q:.8,peak:.14*strength,decay:.008,offset:Math.random()*.4,attack:.0007});
 noiseBurst(context,voice,time,{type:'bandpass',frequency:material.body*.94,q:3.1,peak:.26*strength,decay:.021,rate:soundBetween(.94,1.06),offset:Math.random()*.4,attack:.0007});
 noiseBurst(context,voice,time,{type:'bandpass',frequency:soundBetween(440,540),q:1.5,peak:.22*strength,decay:.03,offset:Math.random()*.4,attack:.0008});
 toneBurst(context,voice,time,{from:soundBetween(204,220),to:128,peak:.11*strength,decay:.034,attack:.0014});
 toneBurst(context,voice,time,{wave:material.ringWave,from:material.ring*1.04,to:material.ring*.98,peak:.034*strength,decay:.012,attack:.0007});
 finishVoice(voice,index);
}
// A flicked die ricocheting off the outer edge of the table: dry woody frame clack panned to that wall.
function diceWallBounce(context,index,time,strength,pan){
 const material=DIE_MATERIALS[index],voice=diceVoice(context,index,pan),s=.4+.6*Math.max(0,Math.min(1,strength));
 noiseBurst(context,voice,time,{type:'highpass',frequency:4650,q:.85,peak:.13*s,decay:.007,offset:Math.random()*.4,attack:.0007});
 noiseBurst(context,voice,time,{type:'bandpass',frequency:material.body*1.04,q:3.4,peak:.22*s,decay:.018,offset:Math.random()*.4,attack:.0007});
 noiseBurst(context,voice,time,{type:'bandpass',frequency:material.lowBody*.95,q:2.2,peak:.16*s,decay:.024,offset:Math.random()*.4,attack:.0008});
 finishVoice(voice,index);
}
function diceBuzz(index,delay,pattern){
 if(typeof navigator==='undefined'||typeof navigator.vibrate!=='function')return;
 const timer=setTimeout(()=>{diceBuzzTimers[index].delete(timer);if(diceSoundEnabled&&!document.hidden){try{navigator.vibrate(pattern);}catch{}}},Math.max(0,delay));
 diceBuzzTimers[index].add(timer);
}
// Schedules a whole throw locked to the visual animation: instant launch, page-edge knock, viewport wall
// ricochets, every physical landing shaped by its exact 3D pose and surface, and the fetch back home.
function playDiceClatter(index,plan,startedAt,details=null){
 const version=diceSoundVersions[index],wound=Math.max(0,Math.min(1,details?.wound||0));
 // Each throw has its own subtle acoustic grain: harder or wound-up throws are crisper, no two identical.
 const strength=.84+.26*Math.max(0,Math.min(1,(plan.turns-1)/2))+.16*wound;
 const character={tone:soundBetween(.94,1.06),bright:soundBetween(.9,1.14),pan:details?.homePan??(index?1:-1)*soundBetween(.24,.4)};
 const strikeMs=details?.strikeMs!=null?details.strikeMs:plan.knock!=null?plan.knock*plan.duration:null;
 const elapsedAt=()=>(performance.now()-startedAt)/1000;
 plan.contacts.forEach((contact,n)=>diceBuzz(index,contact*plan.duration-(performance.now()-startedAt),Math.max(2,Math.round(12*(plan.levels?.[n]??.6**n)))));
 if(strikeMs!=null)diceBuzz(index,strikeMs-(performance.now()-startedAt),Math.round(16+8*Math.min(1.2,strength)));
 primeDiceAudio().then(context=>{
  if(!context||!diceSoundEnabled||document.hidden||diceSoundVersions[index]!==version)return;
  const immediateElapsed=elapsedAt();
  if(immediateElapsed<.08)diceLaunch(context,index,context.currentTime,strength,character,wound,!!details?.drop,details?.launchPan??character.pan);
  const schedule=(clockElapsed)=>{
   if(!diceSoundEnabled||document.hidden||diceSoundVersions[index]!==version)return;
   const latency=Math.min(.025,context.baseLatency||0),at=ms=>{const delay=ms/1000-clockElapsed;return delay<0?null:context.currentTime+Math.max(0,delay-latency);};
   const isPhysics=plan.kind==='physics';
   plan.contacts.forEach((contact,n)=>{
    const ms=contact*plan.duration,when=at(ms);if(when===null)return;
    const meta=details?.contacts?.[n]||null;
    const raw=plan.levels?.[n]??.58**n;
    // Preserve natural bounce dynamics: big aerial drops punch, small ground tip-overs settle delicately.
    const airScale=meta?(.62+.38*Math.sqrt(meta.air)):1;
    const level=Math.pow(Math.max(.03,Math.min(1,raw)),.62)*airScale*strength;
    diceImpact(context,index,when,level,character,n===0,n,meta);
    const nextMs=plan.contacts[n+1]!=null?plan.contacts[n+1]*plan.duration:Infinity;
    if(isPhysics){
     // A sharp corner impact tips onto its adjacent edge 14–22 ms later (below the physics coalesce window).
     if(meta&&meta.flat<.45&&level>.34&&nextMs-ms>48&&Math.random()<.62){
      diceImpact(context,index,when+soundBetween(.014,.022),level*.26,character,false,n+1,{...meta,flat:Math.min(1,meta.flat+.42),air:0});
     }
    }else{
     // Scripted fallback arcs carry three hops without settle micro-rocks: add tight corner settles between hops.
     if(n<2&&nextMs-ms>36&&Math.random()<.75)diceImpact(context,index,when+soundBetween(.015,.026),level*.36,character,false,n+1,meta?{...meta,flat:Math.min(1,meta.flat+.35),air:0}:null);
     if(n<2&&nextMs-ms>64&&Math.random()<.35)diceImpact(context,index,when+soundBetween(.036,.054),level*.22,character,false,n+2,meta?{...meta,flat:.92,air:0}:null);
    }
   });
   if(strikeMs!=null){const when=at(strikeMs);if(when!==null)diceKnock(context,index,when,strength,details?.strikePan??null);}
   if(details?.walls?.length)details.walls.forEach(hit=>{const when=at(hit.ms);if(when!==null)diceWallBounce(context,index,when,hit.strength,hit.pan);});
   // A die thrown clear of its tray is fetched home by a pointer: soft pickup where it rested, felt set-down at home.
   if(details?.hand){
    const grabAt=at(details.hand.grab),dropAt=at(details.hand.drop);
    if(grabAt!==null){const v=diceVoice(context,index,details.restPan??character.pan);noiseBurst(context,v,grabAt,{type:'bandpass',frequency:680,q:1.2,peak:.06,decay:.016,offset:Math.random()*.4});finishVoice(v,index);}
    if(dropAt!==null)diceImpact(context,index,dropAt,.44,{tone:.98,bright:.88,pan:character.pan},false,2,{flat:.95,air:.18,onTray:true,pan:details.homePan??character.pan});
   }
  };
  // Lock scheduled impacts to the WAAPI animation's real start frame when available so sound and pixels never drift.
  if(details?.clock?.ready){
   Promise.resolve(details.clock.ready).catch(()=>{}).then(()=>{
    const animTime=Number(details.clock.currentTime);
    schedule(Number.isFinite(animTime)?animTime/1000:elapsedAt());
   });
  }else schedule(immediateElapsed);
 }).catch(()=>{/* Audio failure must not interrupt a throw. */});
}
// Second die gliding onto its felt coaster: quiet glide, warm hardwood touchdown, and tiny cushion settle.
function playDieArrive(index,delayMs=0){
 const version=diceSoundVersions[index],pan=(index?1:-1)*.42;
 diceBuzz(index,delayMs,7);
 primeDiceAudio().then(context=>{
  if(!context||!diceSoundEnabled||document.hidden||diceSoundVersions[index]!==version)return;
  const touch=context.currentTime+Math.max(0,delayMs)/1000,material=DIE_MATERIALS[index];
  if(delayMs>=160){
   const glide=diceVoice(context,index,pan*1.4),start=touch-.16,dur=.15;
   glide.out.pan.setValueAtTime(Math.max(-1,Math.min(1,pan*1.45)),start);glide.out.pan.linearRampToValueAtTime(pan,touch);
   const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
   source.buffer=diceNoiseBuffer(context);filter.type='bandpass';filter.Q.value=1.1;
   filter.frequency.setValueAtTime(material.air*.55,start);filter.frequency.exponentialRampToValueAtTime(material.air*.9,touch);
   gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(.018,start+dur*.45);gain.gain.exponentialRampToValueAtTime(.0001,touch);
   source.connect(filter);filter.connect(gain);gain.connect(glide.out);
   glide.sources.push(source);glide.nodes.push(source,filter,gain);source.start(start,Math.random()*.3);source.stop(touch+.01);
   finishVoice(glide,index);
  }
  diceImpact(context,index,touch,.54,{tone:.97,bright:.88,pan},true,1,{flat:.88,air:.42,onTray:true,pan});
  diceImpact(context,index,touch+.145,.17,{tone:.96,bright:.84,pan},false,2,{flat:.98,air:.06,onTray:true,pan});
 }).catch(()=>{});
}
// Direct tactile micro-sounds matched to each die's material: press, lift, hover bat, wind-up chatter, full-charge knock, face click, slider detent, and set-down.
function playDieTick(index,kind='face',level=1,face=null){
 const version=diceSoundVersions[index];
 if(kind!=='lift'&&kind!=='press')diceBuzz(index,0,kind==='set'?10:kind==='charged'?[6,26,10]:kind==='rattle'?Math.round(2+3*level):kind==='bat'?4:kind==='detent'?Math.round(4+4*level):5);
 primeDiceAudio().then(context=>{
  if(!context||!diceSoundEnabled||document.hidden||diceSoundVersions[index]!==version)return;
  const material=DIE_MATERIALS[index],time=context.currentTime,pan=(index?1:-1)*.38;
  if(kind==='set')diceImpact(context,index,time,.74,{tone:1,bright:.94,pan},true,1,{flat:.92,air:.35,onTray:true,pan});
  // Soft felt cushion press as the die sinks 2 px into its coaster.
  else if(kind==='press'){
   const voice=diceVoice(context,index,pan);
   noiseBurst(context,voice,time,{type:'bandpass',frequency:380,q:1.2,peak:.055,decay:.018,offset:Math.random()*.4});
   toneBurst(context,voice,time,{from:116,to:82,peak:.028,decay:.022,attack:.002});
   finishVoice(voice,index);
  }
  // Wound-up die shaking against felt & fingertips: crisp woody/resin chatter tightening with charge.
  else if(kind==='rattle'){
   const voice=diceVoice(context,index,pan),tension=.9+.28*level,gap=.026-.009*Math.min(1,level);
   noiseBurst(context,voice,time,{type:'bandpass',frequency:material.body*tension*soundBetween(.96,1.08),q:3.2,peak:.13*level,decay:.012,rate:soundBetween(.94,1.1),offset:Math.random()*.4,attack:.0006});
   noiseBurst(context,voice,time+gap,{type:'highpass',frequency:material.click*soundBetween(.88,1.02),q:.85,peak:.055*level,decay:.0055,offset:Math.random()*.4,attack:.0006});
   noiseBurst(context,voice,time+gap,{type:'bandpass',frequency:material.lowBody*tension,q:2.2,peak:.065*level,decay:.014,offset:Math.random()*.4,attack:.0007});
   finishVoice(voice,index);
  }
  // Full wind-up reached: tight double wood-block knock in that die's own material.
  else if(kind==='charged'){
   const voice=diceVoice(context,index,pan);
   [0,.028].forEach((offset,n)=>{
    const lift=n?1.14:1;
    noiseBurst(context,voice,time+offset,{type:'highpass',frequency:material.click*lift,q:.85,peak:.08,decay:.006,offset:Math.random()*.4,attack:.0006});
    noiseBurst(context,voice,time+offset,{type:'bandpass',frequency:material.body*lift,q:3.6,peak:.16,decay:.015,offset:Math.random()*.4,attack:.0006});
    toneBurst(context,voice,time+offset,{wave:material.ringWave,from:material.ring*lift,peak:.024,decay:.016,attack:.0007});
   });
   finishVoice(voice,index);
  }
  // Quick hover swipe batting a resting die: crisp light fingertip flick plus soft wobble settle onto felt.
  else if(kind==='bat'){
   const voice=diceVoice(context,index,pan),s=.45+.55*Math.max(0,Math.min(1,level));
   noiseBurst(context,voice,time,{type:'highpass',frequency:material.click*1.04,q:.85,peak:.09*s,decay:.006,offset:Math.random()*.4,attack:.0006});
   noiseBurst(context,voice,time+.002,{type:'bandpass',frequency:material.body*1.06,q:3.2,peak:.13*s,decay:.018,offset:Math.random()*.4,attack:.0006});
   noiseBurst(context,voice,time+.135,{type:'bandpass',frequency:material.lowBody*.95,q:2.0,peak:.045*s,decay:.018,offset:Math.random()*.4,attack:.0008});
   finishVoice(voice,index);
  }
  // Precision mechanical notch for the Before/After divider crossing midpoint or reaching an edge.
  else if(kind==='detent'){
   const voice=diceVoice(context,index,0),edge=level>=1;
   noiseBurst(context,voice,time,{type:'bandpass',frequency:edge?1200:1950,q:2.4,peak:edge?.11:.075,decay:edge?.018:.011,offset:Math.random()*.4});
   toneBurst(context,voice,time,{wave:'sine',from:edge?520:840,to:edge?440:790,peak:edge?.03:.018,decay:edge?.024:.014,attack:.001});
   finishVoice(voice,index);
  }
  // Lifting a resting die cleanly off its felt coaster.
  else if(kind==='lift'){
   const voice=diceVoice(context,index,pan);
   noiseBurst(context,voice,time,{type:'bandpass',frequency:620,q:1.1,peak:.045,decay:.018,offset:Math.random()*.4});
   noiseBurst(context,voice,time+.002,{type:'highpass',frequency:material.click*1.06,q:.85,peak:.055,decay:.0065,offset:Math.random()*.4,attack:.0006});
   finishVoice(voice,index);
  }
  // Turning a held die face by face: crisp solid-cube detent click in that die's own material.
  else{
   const voice=diceVoice(context,index,pan),step=Number.isInteger(face)?FACE_PITCH[((face%6)+6)%6]:soundBetween(.98,1.03);
   noiseBurst(context,voice,time,{type:'highpass',frequency:material.click*1.08,q:.85,peak:.11,decay:.0055,offset:Math.random()*.4,attack:.0006});
   noiseBurst(context,voice,time,{type:'bandpass',frequency:material.body*step,q:3.8,peak:.14,decay:.014,offset:Math.random()*.4,attack:.0006});
   toneBurst(context,voice,time,{wave:material.ringWave,from:material.ring*step,to:material.ring*step*.99,peak:.018,decay:.012,attack:.0006});
   finishVoice(voice,index);
  }
 }).catch(()=>{});
}
// The page change after a strike: a crisp vellum sheet sweep blooming out of the die's knock across the desk.
function playReportSwish(origin,duration){
 const version=diceSoundVersions[2];
 primeDiceAudio().then(context=>{
  if(!context||!diceSoundEnabled||document.hidden||diceSoundVersions[2]!==version)return;
  const length=Math.min(.48,duration/1000*.68),time=context.currentTime,from=origin==='left'?-.52:origin==='right'?.52:0;
  const voice=diceVoice(context,2,from);
  voice.out.pan.setValueAtTime(from,time);voice.out.pan.linearRampToValueAtTime(-from,time+length);
  [[540,2150,.9,.072],[1850,4100,1.15,.02]].forEach(([f0,f1,q,peak],n)=>{
   const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
   source.buffer=diceNoiseBuffer(context);filter.type='bandpass';filter.Q.value=q;
   filter.frequency.setValueAtTime(f0,time);filter.frequency.exponentialRampToValueAtTime(f1,time+length);
   gain.gain.setValueAtTime(.0001,time);gain.gain.linearRampToValueAtTime(peak,time+length*(n?.18:.22));gain.gain.exponentialRampToValueAtTime(.0001,time+length);
   source.connect(filter);filter.connect(gain);gain.connect(voice.out);
   voice.sources.push(source);voice.nodes.push(source,filter,gain);
   source.start(time,n*.2);source.stop(time+length+.012);
  });
  finishVoice(voice,2);
 }).catch(()=>{});
}
// The first roll of a visit: a soft paper confetti pop with a quiet rosewood-marimba bloom tucked cleanly behind the die's landings.
function playCelebration(index){
 const version=diceSoundVersions[index];
 diceBuzz(index,0,[8,40,8,40,14]);
 primeDiceAudio().then(context=>{
  if(!context||!diceSoundEnabled||document.hidden||diceSoundVersions[index]!==version)return;
  const voice=diceVoice(context,index,(index?1:-1)*.28),time=context.currentTime,lift=soundBetween(.99,1.015);
  noiseBurst(context,voice,time,{type:'lowpass',frequency:1450,q:.7,peak:.08,decay:.038,offset:Math.random()*.4});
  [1046.5,1174.7,1318.5,1568].forEach((note,n)=>{
   const at=time+.085+n*.058;
   toneBurst(context,voice,at,{wave:'sine',from:note*.5*lift,peak:.032,decay:.2,attack:.0035});
   toneBurst(context,voice,at,{wave:'sine',from:note*lift,peak:.035-n*.003,decay:.24,attack:.0035});
   toneBurst(context,voice,at,{wave:'triangle',from:note*2*lift,peak:.006,decay:.1,attack:.003});
  });
  finishVoice(voice,index);
 }).catch(()=>{});
}
// Subtle rosewood-marimba chime when completing a full row or column on the discovery map.
function playPairChime(kind='new',delayMs=0){
 const version=diceSoundVersions[2];
 primeDiceAudio().then(context=>{
  if(!context||!diceSoundEnabled||document.hidden||diceSoundVersions[2]!==version)return;
  const voice=diceVoice(context,2,0),start=context.currentTime+Math.max(0,delayMs)/1000,lift=soundBetween(.99,1.015);
  const notes=kind==='row'?[523.25,659.25,783.99]:[523.25,783.99];
  const step=kind==='row'?.078:.064,vol=kind==='row'?.04:.024;
  notes.forEach((note,n)=>{
   const at=start+n*step;
   toneBurst(context,voice,at,{wave:'sine',from:note*lift,peak:vol,decay:.2,attack:.004});
   toneBurst(context,voice,at,{wave:'triangle',from:note*2*lift,peak:vol*.18,decay:.09,attack:.003});
  });
  finishVoice(voice,2);
 }).catch(()=>{});
}
// A refinement prints over the page from the top: a soft roller pass and a light press.
function playRefineStamp(){
 const version=diceSoundVersions[2];
 diceBuzz(2,0,9);
 primeDiceAudio().then(context=>{
  if(!context||!diceSoundEnabled||document.hidden||diceSoundVersions[2]!==version)return;
  const voice=diceVoice(context,2,0),time=context.currentTime,source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),length=.26;
  source.buffer=diceNoiseBuffer(context);filter.type='bandpass';filter.Q.value=.85;
  filter.frequency.setValueAtTime(1750,time);filter.frequency.exponentialRampToValueAtTime(580,time+length);
  gain.gain.setValueAtTime(.0001,time);gain.gain.linearRampToValueAtTime(.064,time+.028);gain.gain.exponentialRampToValueAtTime(.0001,time+length);
  source.connect(filter);filter.connect(gain);gain.connect(voice.out);
  voice.sources.push(source);voice.nodes.push(source,filter,gain);source.start(time);source.stop(time+length+.012);
  toneBurst(context,voice,time+.012,{from:122,to:68,peak:.14,decay:.085,attack:.0025});
  finishVoice(voice,2);
 }).catch(()=>{});
}
