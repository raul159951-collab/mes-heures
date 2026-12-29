import { ANIMATIONS, clamp, smooth, pose, speechMorph } from './animations.js';
export { ANIMATIONS };
const DEFAULT_COLORS={purple:'#9141E2',cyan:'#5082E2',error:'#F43169',success:'#168FE2',eyes:'#FFFFFF'};
const rgb=hex=>{
 if(typeof hex!=='string'||!/^#[0-9a-f]{6}$/i.test(hex))throw new TypeError('Couleur attendue : #RRGGBB');
 return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
};
const aliases={repos:'idle',coucou:'hello',joie:'happy',boude:'sulk',chargement:'loading',intriguee:'curious',reflexion:'thinking',timide:'shy',amoureuse:'love',fatiguee:'sleep',dodo:'sleep',erreur:'error',reussite:'success',impatiente:'impatient',rire:'laugh',ecoute:'listen',apparition:'appear',disparition:'disappear',done:'success',sleeping:'sleep',parler:'speak',conversation:'speak'};
const canonical=s=>{let k=String(s).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');return aliases[k]||k};
const mix=(a,b,t)=>a+(b-a)*t;
const ease=(perFrame,dt)=>1-Math.pow(1-perFrame,dt*60);
export class Liquid {
 constructor(target,options={}){
  const host=typeof target==='string'?document.querySelector(target):target;
  if(!host||typeof host.appendChild!=='function')throw new Error('Liquid : conteneur introuvable.');
  this.options={size:120,transparent:true,background:'#edf1fa',interactive:true,autonomous:true,shadow:true,quality:1,speed:1,colors:{},...options};
  if(!Number.isFinite(this.options.quality)||this.options.quality<.5||this.options.quality>1.5)throw new RangeError('quality : .5 à 1.5');
  this.setSpeed(this.options.speed);
  this.setColors(this.options.colors);
  this.host=host;this.root=document.createElement('div');this.root.className='liquid-mascot';this.root.setAttribute('role','group');this.root.setAttribute('aria-label','Mascotte Liquid');
  this.canvas=document.createElement('canvas');this.canvas.width=640;this.canvas.height=360;this.canvas.tabIndex=this.options.interactive?0:-1;this.canvas.setAttribute('aria-label','Mascotte interactive');this.root.append(this.canvas);this.ctx=this.canvas.getContext('2d');
  this._initSpeech();
  this.off=document.createElement('canvas');this.off.width=Math.round(320*this.options.quality);this.off.height=Math.round(180*this.options.quality);this.g=this.off.getContext('2d');this.im=this.g.createImageData(this.off.width,this.off.height);
  this.mode='idle';this.t=0;this.elapsed=0;this.blend=0;this.balls=null;this.look=[0,0];this.mouse=[160,90];this.hover=false;this.held=false;this.red=0;this.green=0;this.eyeAlpha=1;this.destroyed=false;this.paused=false;this.listeners=[];
  this.setSize(this.options.size);this.setBackground(this.options.transparent?null:this.options.background);
  if(this.options.interactive)this._bind();host.append(this.root);
  this._tick=this._tick.bind(this);this._render(1/60);this._raf=requestAnimationFrame(this._tick);
 }
 _on(el,type,fn){el.addEventListener(type,fn);this.listeners.push([el,type,fn]);}
 _bind(){
  const pointer=e=>{let r=this.canvas.getBoundingClientRect();this.mouse=[(e.clientX-r.left)/r.width*320,(e.clientY-r.top)/r.height*180]};
  this.canvas.style.cursor='grab';
  this._on(this.canvas,'pointermove',e=>{pointer(e);this.hover=true});
  this._on(this.canvas,'pointerleave',()=>{this.hover=false});
  this._on(this.canvas,'pointerdown',e=>{if(e.button!==0||this.held)return;pointer(e);this.down=this.mouse.slice();this.held=true;this.hover=true;this.pointerId=e.pointerId;this.canvas.setPointerCapture?.(e.pointerId);this.canvas.style.cursor='grabbing';if(this.mode==='disappear')this.play('appear');});
  this._on(this.canvas,'pointerup',e=>{if(!this.held||e.pointerId!==this.pointerId)return;pointer(e);this.held=false;this.canvas.style.cursor='grab';this.play(Math.hypot(this.mouse[0]-this.down[0],this.mouse[1]-this.down[1])<5?'hello':'happy')});
  const cancel=()=>{this.held=false;this.hover=false;this.canvas.style.cursor='grab'};
  this._on(this.canvas,'pointercancel',cancel);this._on(this.canvas,'lostpointercapture',cancel);
  this._on(this.canvas,'keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();this.play('hello')}});
 }
 play(name,{autoReturn=true}={}){
  if(this.destroyed)return this;let id=canonical(name);if(!ANIMATIONS.some(a=>a.id===id))throw new RangeError('Animation inconnue : '+name);
  if(id==='speak')return this.speak('Salut ! Je suis Oomi.');
  this.speech.target=0;this.speech.autoCloseMs=null;this._showSpeechActions(false);
  this.mode=id;this.elapsed=0;this.autoReturn=autoReturn;this.root.dispatchEvent(new CustomEvent('liquid:change',{bubbles:true,detail:{animation:id}}));return this;
 }
 /** Show a text bubble below Oomi. It stays open unless autoCloseMs is provided. */
 speak(message,{charsPerSecond=25,autoCloseMs=null,actions=[]}={}){
  if(this.destroyed)return this;
  if(typeof message!=='string'||!message.trim())throw new TypeError('message : texte non vide attendu');
  if(!Number.isFinite(charsPerSecond)||charsPerSecond<0)throw new RangeError('charsPerSecond doit être positif ou nul');
  if(autoCloseMs!==null&&(!Number.isFinite(autoCloseMs)||autoCloseMs<0))throw new RangeError('autoCloseMs doit être positif ou null');
  if(!Array.isArray(actions)||actions.length>4||actions.some(a=>!a||typeof a.id!=='string'||!a.id.trim()||typeof a.label!=='string'||!a.label.trim())||new Set(actions.map(a=>a.id)).size!==actions.length)throw new TypeError('actions : jusqu’à 4 boutons {id,label}, identifiants uniques');
  const units=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(message),s=>s.segment):Array.from(message);
  Object.assign(this.speech,{target:1,units,message,typed:0,shown:-1,charsPerSecond,autoCloseMs,holdMs:0,finished:false,announced:false});
  this._setSpeechActions(actions);
  this.speechSizer.textContent=message;
  this.speechVisible.textContent='';
  this.speechLive.textContent='';
  this.mode='speak';this.elapsed=0;this.autoReturn=false;
  this.root.dispatchEvent(new CustomEvent('liquid:change',{bubbles:true,detail:{animation:'speak'}}));
  return this;
 }
 closeSpeech(){if(this.destroyed)return this;if(this.mode==='speak')return this.play('idle');this.speech.target=0;this._showSpeechActions(false);return this}
 get isSpeaking(){return this.mode==='speak'&&this.speech.target===1}
 get animation(){return this.mode}
 _initSpeech(){
  this.speech={target:0,open:0,units:[],message:'',typed:0,shown:-1,charsPerSecond:25,autoCloseMs:null,holdMs:0,finished:false,announced:false};
  this.speechBubble=document.createElement('div');this.speechBubble.className='liquid-speech-bubble';this.speechBubble.hidden=true;
  this.speechBubble.setAttribute('role','group');this.speechBubble.setAttribute('aria-label','Conversation avec Oomi');
  this.speechContent=document.createElement('div');this.speechContent.className='liquid-speech-content';this.speechContent.setAttribute('aria-hidden','true');
  this.speechSizer=document.createElement('span');this.speechSizer.className='liquid-speech-sizer';
  this.speechVisible=document.createElement('span');this.speechVisible.className='liquid-speech-visible';
  this.speechContent.append(this.speechSizer);this.speechContent.append(this.speechVisible);this.speechBubble.append(this.speechContent);
  this.speechActions=document.createElement('div');this.speechActions.className='liquid-speech-actions';this.speechActions.hidden=true;this.speechBubble.append(this.speechActions);
  this.root.append(this.speechBubble);
  this.speechLive=document.createElement('div');this.speechLive.className='liquid-speech-live';this.speechLive.setAttribute('role','status');this.speechLive.setAttribute('aria-live','polite');this.speechLive.setAttribute('aria-atomic','true');this.root.append(this.speechLive);
 }
 _setSpeechActions(actions){
  // Remove obsolete DOM listeners explicitly (including after repeated messages).
  for(const [el,fn] of this.actionListeners||[]){el.removeEventListener('click',fn);el.remove()}
  this.actionListeners=[];
  this.speechActions.hidden=actions.length===0;
  this.speechActions.style.visibility='hidden';
  for(const a of actions){
   const data={id:a.id,label:a.label};
   const button=document.createElement('button');button.type='button';button.className='liquid-speech-action';button.textContent=data.label;button.disabled=true;
   const fn=()=>{if(!this.isSpeaking||!this.speech.finished)return;this.root.dispatchEvent(new CustomEvent('liquid:action',{bubbles:true,detail:{...data,message:this.speech.message}}))};
   button.addEventListener('click',fn);this.actionListeners.push([button,fn]);this.speechActions.append(button);
  }
 }
 _showSpeechActions(show){
  this.speechActions.style.visibility=show?'visible':'hidden';
  for(const [button] of this.actionListeners||[])button.disabled=!show;
 }
 _advanceSpeech(dt,t){
  const s=this.speech;s.open=clamp(s.open+(s.target?1/1.35:-1/1.05)*dt*this.options.speed);
  if(s.target&&s.open>.89){
   if(!s.announced){s.announced=true;this.speechLive.textContent=s.message}
   s.typed=s.charsPerSecond===0?s.units.length:Math.min(s.units.length,s.typed+dt*this.options.speed*s.charsPerSecond);
   const count=Math.floor(s.typed);
   if(count!==s.shown){s.shown=count;this.speechVisible.textContent=s.units.slice(0,count).join('')}
   if(count>=s.units.length){
    if(!s.finished){s.finished=true;this._showSpeechActions(true);this.root.dispatchEvent(new CustomEvent('liquid:speechend',{bubbles:true,detail:{message:s.message}}))}
    else if(s.autoCloseMs!==null){s.holdMs+=dt*1000;if(s.holdMs>=s.autoCloseMs)this.closeSpeech()}
   }
  }
  return smooth(s.open);
 }
 _positionSpeech(){
  const s=this.speech,form=speechMorph(s.open,this.t).bubble,b=this.speechBubble;
  if(form<=.001){b.hidden=true;this.root.style.paddingBottom='0px';if(!s.target)this.speechLive.textContent='';return}
  b.hidden=false;
  const h=this.canvas.getBoundingClientRect().height||360;
  const bodyY=this.balls[0][1]*2;
  const anchor=(bodyY+78*(this.scales?.[0]?.[1]||1))/360*h;
  const finalY=.57*h;
  const top=mix(anchor,finalY,form),scale=.04+.96*form;
  b.style.top=top+'px';
  b.style.opacity=String(clamp(form*2.5));
  b.style.transform='translateX(-50%) scale('+scale+')';
  this.speechVisible.style.opacity=String(smooth((s.open-.85)/.15));
  // Space for longer messages and narrow layouts, without clipping or shifting horizontally.
  const extent=top+(b.offsetHeight||0)*scale+12*form;
  this.root.style.paddingBottom=Math.max(0,extent-h)+'px';
 }

 setSize(size){
  if(!Number.isFinite(size)||size<=0)throw new RangeError('size doit être positif');
  this.options.size=size;this.root.style.width=size*4+'px';this.root.style.height='auto';return this;
 }
 setColors(colors={}){const next={...DEFAULT_COLORS,...this.options.colors,...colors};const parsed=Object.fromEntries(Object.entries(DEFAULT_COLORS).map(([k])=>[k,rgb(next[k])]));this.palette=parsed;this.options.colors=next;return this}
 setColor(hex){return this.setColors({purple:hex})}
 setBackground(color=null){this.options.transparent=color===null;this.root.style.background=color===null?'transparent':color;return this}
 setSpeed(speed){if(!Number.isFinite(speed)||speed<=0)throw new RangeError('speed doit être positif');this.options.speed=speed;return this}
 followCursor(value=true){this.options.autonomous=!!value;this.follow=!!value;return this}
 pause(){if(!this.destroyed){this.paused=true;cancelAnimationFrame(this._raf);this.last=null}return this}
 resume(){if(!this.destroyed&&this.paused){this.paused=false;this.last=null;this._raf=requestAnimationFrame(this._tick)}return this}
 destroy(){if(this.destroyed)return;this.destroyed=true;cancelAnimationFrame(this._raf);for(const [el,type,fn] of this.listeners)el.removeEventListener(type,fn);this.listeners=[];this._setSpeechActions([]);this.root.remove()}
 _tick(ms){
  if(this.destroyed||this.paused)return;
  let dt=this.last==null?1/60:Math.max(0,Math.min(.08,(ms-this.last)/1000));this.last=ms;this._render(dt);
  if(!this.destroyed&&!this.paused)this._raf=requestAnimationFrame(this._tick);
 }
 _render(dt){
  const {ctx,g,im,off,options}=this;this.t+=dt*options.speed;this.elapsed+=dt*options.speed;let t=this.t,d=this.elapsed;
  let meta=ANIMATIONS.find(a=>a.id===this.mode);if(this.autoReturn&&meta.duration&&d>meta.duration){this.play('idle');d=0}
  this.blend=mix(this.blend,this.mode==='loading'?1:0,ease(.045,dt));let blend=this.blend;
  const speechAmount=this._advanceSpeech(dt,t);
  let p=pose(this.mode,t,d,{held:this.held&&speechAmount<.05,hover:this.hover&&this.follow!==false,mouse:this.mouse,autonomous:options.autonomous},blend);
  const morph=speechMorph(this.speech.open,t,this.speech.target&&!this.speech.finished);
  const targetScales=p.balls.map(()=>[1,1]);
  const morphActive=this.speech.open>0&&(this.mode==='speak'||this.mode==='idle');
  if(morphActive){
   // Compress, stretch, lift, release a bead and settle; close by reversing the same curve.
   const body=p.balls[0],baseX=body[0],baseY=body[1];
   const sx=morph.sx,sy=morph.sy;
   for(let i=0;i<3;i++){
    const b=p.balls[i];b[0]=baseX+(b[0]-baseX)*sx;b[1]=baseY+(b[1]-baseY)*sy+morph.y;
    targetScales[i]=[sx,sy];
   }
   p.balls[0][2]+=morph.talkingPulse;
   p.balls[3]=[baseX,body[1]+morph.beadY,morph.beadRadius];
   targetScales[3]=[morph.beadSX,morph.beadSY];
   p.gy+=5*morph.settled;p.expression=0;
  }
  if(!this.balls)this.balls=p.balls.map(b=>b.slice());
  if(!this.scales)this.scales=targetScales.map(v=>v.slice());
  this.balls.forEach((b,i)=>b.forEach((v,j)=>b[j]=mix(v,p.balls[i][j],ease(morphActive?.32:.085,dt))));
  this.scales.forEach((b,i)=>b.forEach((v,j)=>b[j]=mix(v,targetScales[i][j],ease(.32,dt))));
  if(!morphActive&&this.scales.every(b=>b.every(v=>Math.abs(v-1)<.00001)))this.scales.forEach(b=>{b[0]=1;b[1]=1});
  this.red=mix(this.red,p.rt,ease(.045,dt));this.green=mix(this.green,p.gt,ease(.045,dt));this.eyeAlpha=mix(this.eyeAlpha,p.face,ease(.08,dt));this.look[0]=mix(this.look[0],Math.max(-15,Math.min(15,p.gx)),ease(.09,dt));this.look[1]=mix(this.look[1],Math.max(-10,Math.min(10,p.gy)),ease(.09,dt));
  const red=this.red,green=this.green,balls=this.balls,data=im.data,W=off.width,H=off.height,scX=320/W,scY=180/H, pal=this.palette;
  // Same V9 scalar field, normal estimate and iridescent shading; no WebGL dependency.
  const active=balls.map(([x,y,r],i)=>[x,y,r*r,...this.scales[i]]).filter(b=>b[2]>.0001);
  const pulseFactor=t*4.4, hueTime=t*.8;
  data.fill(0);
  // Conservative bounding rectangle: outside it the field is below the isosurface.
  const margin=Math.sqrt(active.reduce((sum,b)=>sum+b[2]*Math.max(b[3],b[4])**2,0))+2;
  const minX=Math.max(0,Math.floor((Math.min(...active.map(b=>b[0]))-margin)/scX)),maxX=Math.min(W,Math.ceil((Math.max(...active.map(b=>b[0]))+margin)/scX));
  const minY=Math.max(0,Math.floor((Math.min(...active.map(b=>b[1]))-margin)/scY)),maxY=Math.min(H,Math.ceil((Math.max(...active.map(b=>b[1]))+margin)/scY));
  for(let iy=minY;iy<maxY;iy++)for(let ix=minX;ix<maxX;ix++){
   let x=ix*scX,y=iy*scY,f=0,dx=0,dy=0;
   for(const b of active){let u=(x-b[0])/b[3],v=(y-b[1])/b[4],d2=u*u+v*v+1,k=b[2]/d2;f+=k;dx+=k*u/(d2*b[3]);dy+=k*v/(d2*b[4])}
   let alpha=clamp((f-1)*25);if(!alpha)continue;let i=(iy*W+ix)*4;
   let nz=Math.sqrt(Math.max(0,1-1/f)),side=Math.sqrt(Math.max(0,1-nz*nz)),len=Math.hypot(dx,dy)||1,nx=dx/len*side,ny=dy/len*side;
   let diffuse=Math.max(0,-nx*.38-ny*.56+nz*.73),spec=Math.pow(Math.max(0,-nx*.36-ny*.48+nz*.8),48),soft=Math.pow(Math.max(0,-nx*.48-ny*.55+nz*.68),8),fres=Math.pow(1-nz,2.4),h=clamp(.5+nx*.35+ny*.27+Math.sin(hueTime+nz*2)*.12);
   let cyan=Math.pow(.5+.5*Math.cos(pulseFactor-(x-100)/120*5),2)*blend;
   let rr=(mix(pal.purple[0],pal.cyan[0],h)*(1-cyan)*(1-red)+pal.error[0]*red)*(1-green*.7),
   gg=(mix(pal.purple[1],pal.cyan[1],h)+cyan*85)*(1-red)+pal.error[1]*red+green*(pal.success[1]-58),
   bb=(mix(pal.purple[2],pal.cyan[2],h)-cyan*20)*(1-red)+pal.error[2]*red;
   rr+=green*(pal.success[0]-22);bb+=green*(pal.success[2]-226);
   data[i]=rr*(.68+.45*diffuse)+spec*170+soft*44+fres*100;
   data[i+1]=gg*(.68+.45*diffuse)+spec*190+soft*49+fres*120;
   data[i+2]=bb*(.83+.2*diffuse)+spec*70+soft*30+fres*42;data[i+3]=alpha*255;
  }
  g.putImageData(im,0,0);ctx.clearRect(0,0,640,360);
  if(options.shadow){ctx.save();ctx.globalAlpha=.12*(this.mode==='disappear'?1-smooth(d/3):1);ctx.filter='blur(14px)';ctx.fillStyle='#8171c9';ctx.beginPath();ctx.ellipse(320,300,65+blend*35,7,0,Math.PI*2);ctx.fill();ctx.restore()}
  ctx.drawImage(off,0,0,640,360);
  ctx.save();ctx.translate(balls[0][0]*2+this.look[0],balls[0][1]*2+this.look[1]-3);ctx.rotate(p.tilt);ctx.globalAlpha=clamp(this.eyeAlpha);ctx.fillStyle=options.colors.eyes;ctx.strokeStyle=options.colors.eyes;ctx.lineWidth=3.4;ctx.lineCap='round';ctx.shadowColor='#e1c4ff';ctx.shadowBlur=5;
  let blink=1-.94*Math.pow(Math.max(0,Math.cos(t*1.12+Math.sin(t*.41))),120),expression=p.expression;
  for(let baseX of [-13,13]){let x=baseX*this.scales[0][0];ctx.beginPath();if(expression===1||expression===2){ctx.arc(x,0,5.5,expression===2?0:Math.PI,expression===2?Math.PI:2*Math.PI);ctx.stroke()}else if(expression===3){ctx.moveTo(x-4,-1);ctx.lineTo(x+4,-1);ctx.stroke()}else if(expression===5){ctx.moveTo(x-5,x<0?-5:1);ctx.lineTo(x+5,x<0?1:-5);ctx.stroke()}else{ctx.ellipse(x,0,expression===4?5:3.8,(expression===4?9:6.8)*blink*(morphActive?1-.65*morph.anticipation+.22*morph.stretch:1),0,0,Math.PI*2);ctx.fill()}}
  ctx.restore();
  this._positionSpeech();
 }
}
