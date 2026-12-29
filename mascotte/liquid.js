import { ANIMATIONS, clamp, smooth, pose } from './animations.js';
export { ANIMATIONS };
const DEFAULT_COLORS={purple:'#9141E2',cyan:'#5082E2',error:'#F43169',success:'#168FE2',eyes:'#FFFFFF'};
const rgb=hex=>{
 if(typeof hex!=='string'||!/^#[0-9a-f]{6}$/i.test(hex))throw new TypeError('Couleur attendue : #RRGGBB');
 return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
};
const aliases={repos:'idle',coucou:'hello',joie:'happy',boude:'sulk',chargement:'loading',intriguee:'curious',reflexion:'thinking',timide:'shy',amoureuse:'love',fatiguee:'sleep',dodo:'sleep',erreur:'error',reussite:'success',impatiente:'impatient',rire:'laugh',ecoute:'listen',apparition:'appear',disparition:'disappear',done:'success',sleeping:'sleep'};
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
  this.mode=id;this.elapsed=0;this.autoReturn=autoReturn;this.root.dispatchEvent(new CustomEvent('liquid:change',{bubbles:true,detail:{animation:id}}));return this;
 }
 get animation(){return this.mode}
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
 destroy(){if(this.destroyed)return;this.destroyed=true;cancelAnimationFrame(this._raf);for(const [el,type,fn] of this.listeners)el.removeEventListener(type,fn);this.listeners=[];this.root.remove()}
 _tick(ms){
  if(this.destroyed||this.paused)return;
  let dt=this.last==null?1/60:Math.max(0,Math.min(.08,(ms-this.last)/1000));this.last=ms;this._render(dt);
  if(!this.destroyed&&!this.paused)this._raf=requestAnimationFrame(this._tick);
 }
 _render(dt){
  const {ctx,g,im,off,options}=this;this.t+=dt*options.speed;this.elapsed+=dt*options.speed;let t=this.t,d=this.elapsed;
  let meta=ANIMATIONS.find(a=>a.id===this.mode);if(this.autoReturn&&meta.duration&&d>meta.duration){this.play('idle');d=0}
  this.blend=mix(this.blend,this.mode==='loading'?1:0,ease(.045,dt));let blend=this.blend;
  let p=pose(this.mode,t,d,{held:this.held,hover:this.hover&&this.follow!==false,mouse:this.mouse,autonomous:options.autonomous},blend);
  if(!this.balls)this.balls=p.balls.map(b=>b.slice());
  this.balls.forEach((b,i)=>b.forEach((v,j)=>b[j]=mix(v,p.balls[i][j],ease(.085,dt))));
  this.red=mix(this.red,p.rt,ease(.045,dt));this.green=mix(this.green,p.gt,ease(.045,dt));this.eyeAlpha=mix(this.eyeAlpha,p.face,ease(.08,dt));this.look[0]=mix(this.look[0],Math.max(-15,Math.min(15,p.gx)),ease(.09,dt));this.look[1]=mix(this.look[1],Math.max(-10,Math.min(10,p.gy)),ease(.09,dt));
  const red=this.red,green=this.green,balls=this.balls,data=im.data,W=off.width,H=off.height,scX=320/W,scY=180/H, pal=this.palette;
  // Same V9 scalar field, normal estimate and iridescent shading; no WebGL dependency.
  const active=balls.filter(b=>b[2]>.01).map(([x,y,r])=>[x,y,r*r]);
  const pulseFactor=t*4.4, hueTime=t*.8;
  data.fill(0);
  // Conservative bounding rectangle: outside it the field is below the isosurface.
  const margin=Math.sqrt(active.reduce((sum,b)=>sum+b[2],0))+2;
  const minX=Math.max(0,Math.floor((Math.min(...active.map(b=>b[0]))-margin)/scX)),maxX=Math.min(W,Math.ceil((Math.max(...active.map(b=>b[0]))+margin)/scX));
  const minY=Math.max(0,Math.floor((Math.min(...active.map(b=>b[1]))-margin)/scY)),maxY=Math.min(H,Math.ceil((Math.max(...active.map(b=>b[1]))+margin)/scY));
  for(let iy=minY;iy<maxY;iy++)for(let ix=minX;ix<maxX;ix++){
   let x=ix*scX,y=iy*scY,f=0,dx=0,dy=0;
   for(const b of active){let u=x-b[0],v=y-b[1],d2=u*u+v*v+1,k=b[2]/d2;f+=k;dx+=k*u/d2;dy+=k*v/d2}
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
  for(let x of [-13,13]){ctx.beginPath();if(expression===1||expression===2){ctx.arc(x,0,5.5,expression===2?0:Math.PI,expression===2?Math.PI:2*Math.PI);ctx.stroke()}else if(expression===3){ctx.moveTo(x-4,-1);ctx.lineTo(x+4,-1);ctx.stroke()}else if(expression===5){ctx.moveTo(x-5,x<0?-5:1);ctx.lineTo(x+5,x<0?1:-5);ctx.stroke()}else{ctx.ellipse(x,0,expression===4?5:3.8,(expression===4?9:6.8)*blink,0,0,Math.PI*2);ctx.fill()}}
  ctx.restore();
 }
}
