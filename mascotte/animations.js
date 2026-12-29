/** Les 18 comportements V9. Coordonnées internes : 320 × 180. */
export const ANIMATIONS = Object.freeze([
 ['idle','Repos','Respiration douce et mouvements spontanés.',0],
 ['hello','Coucou','Une petite goutte se détache, salue et revient.',3.7],
 ['happy','Joie','Un bond léger et deux gouttelettes temporaires.',2.6],
 ['sulk','Boude','Elle se contracte et détourne les yeux.',0],
 ['loading','Chargement','Cinq points alignés pulsent successivement.',0],
 ['curious','Intriguée','Elle s’incline et observe attentivement.',0],
 ['thinking','Réflexion','Une goutte se place près de son visage.',0],
 ['surprise','Surprise','Elle s’étire, les yeux grands ouverts.',3],
 ['shy','Timide','Elle se recroqueville et baisse les yeux.',0],
 ['love','Amoureuse','Elle pulse dans des nuances rosées.',0],
 ['sleep','Fatiguée','Elle s’affaisse et ferme les yeux.',0],
 ['error','Erreur','Elle frémit et devient rouge.',0],
 ['success','Réussite','Elle célèbre avec une lumière turquoise.',0],
 ['impatient','Impatiente','Elle se balance et tapote avec une goutte.',0],
 ['laugh','Rire','Elle tremble doucement de rire.',0],
 ['listen','Écoute','Elle reste attentive et regarde vers toi.',0],
 ['appear','Apparition','Des gouttes convergent et reforment son corps.',0],
 ['disappear','Disparition','Elle se sépare et s’évanouit.',0],
 ['speak','Parler','Oomi se contracte, s’étire et ouvre une bulle sous elle.',0]
].map(([id,label,description,duration])=>Object.freeze({id,label,description,duration})));
export const clamp=x=>Math.max(0,Math.min(1,x));
export const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
export function pose(mode,t,d,interaction={},blend=0){
 let cx=160+Math.sin(t*.73)*2,cy=86+Math.sin(t*1.6)*3,r=40+Math.sin(t*2.1)*.7;
 const {held=false,hover=false,mouse=[160,90],autonomous=true}=interaction;
 if(held){cx+=(mouse[0]-cx)*.75;cy+=(mouse[1]-cy)*.75}
 let a=[[cx,cy,r],[cx-14+Math.sin(t*1.1)*3,cy+10,12],[cx+12,cy-8,11],[cx,cy,0],[cx,cy,0],[cx,cy,0]];
 let expression=0,face=1,rt=0,gt=0,gx=hover?(mouse[0]-cx)*.2:autonomous?Math.sin(t*.8)*4:0,gy=hover?(mouse[1]-cy)*.2:autonomous?Math.sin(t*.6)*2:0,tilt=0;
 let pulse=Math.sin(Math.PI*clamp(d/2.5)),e=smooth(d/.7);
 switch(mode){
 case 'hello': {let q=e*(1-smooth((d-2.7)/.8)),w=Math.sin(d*7);a[3]=[cx+q*(54+w*4),cy-q*(32+w*8),8*q];a[0][2]-=q;gx+=q*6;expression=q>.4?1:0;break}
 case 'happy': a[0][1]-=pulse*22;a[3]=[cx-pulse*52,cy-pulse*34,pulse*6];a[4]=[cx+pulse*52,cy-pulse*34,pulse*6];expression=1;break;
 case 'sulk': a[0][2]-=e*3;a[1]=[cx-16,cy+8,15];a[2]=[cx+16,cy+8,15];gx=-11;gy=4;expression=3;rt=.18;break;
 case 'curious': a[0][0]+=e*8;a[1]=[cx-9,cy+15,13];a[2]=[cx+21,cy-19,15];gx=hover?gx:8;tilt=.17;expression=4;break;
 case 'thinking': a[3]=[cx+e*28,cy+e*36,e*7];gx=Math.sin(t*1.4)*7;gy=-5;expression=3;break;
 case 'surprise': {let q=Math.exp(-d*.7)*Math.abs(Math.sin(d*5));a[0][2]+=q*5;a[2]=[cx,cy-20-q*17,15];a[0][1]-=q*15;expression=4;break}
 case 'shy': a[0][2]-=e*5;a[0][1]+=e*8;gx=-7;gy=8;rt=.25;expression=2;break;
 case 'love': {let q=(.5+.5*Math.sin(t*3))*e;a[0][2]+=q*3;a[3]=[cx+e*49,cy-e*(30+Math.sin(t*2)*5),e*5];rt=.45;expression=1;break}
 case 'sleep': a[0]=[cx,cy+e*18,r-e*7];a[1]=[cx-23*e,cy+e*23,12+e*9];a[2]=[cx+23*e,cy+e*23,11+e*9];expression=2;break;
 case 'error': a[0][0]+=Math.sin(d*28)*Math.exp(-d*.7)*4;a[0][2]-=e*3;rt=1;expression=5;break;
 case 'success': a[0][1]-=pulse*24;a[3]=[cx-pulse*53,cy-pulse*34,pulse*6];a[4]=[cx+pulse*53,cy-pulse*34,pulse*6];gt=e*.85;expression=1;break;
 case 'impatient': a[0][0]+=Math.sin(t*3)*6;a[3]=[cx+e*48,cy+e*(19+Math.abs(Math.sin(t*5))*13),e*6];expression=3;break;
 case 'laugh': {let q=Math.sin(t*10);a[0][1]+=q*3;a[0][2]+=q*1.8;expression=1;break}
 case 'listen': a[0][0]+=e*5;a[2]=[cx+20,cy-17,14];gx=hover?gx:7;expression=4;break;
 case 'appear': {let q=1-smooth(d/2.3);a=[[cx,cy,r*(1-q)],[cx-q*75,cy-q*30,12*q],[cx+q*75,cy+q*25,12*q],[cx-q*38,cy+q*50,10*q],[cx+q*40,cy-q*50,10*q],[cx,cy-q*60,8*q]];face=1-q;break}
 case 'disappear': {let q=smooth(d/2.8),z=1-smooth((d-1.6)/1.8);a=[[cx,cy,r*(1-q)],[cx-q*80,cy-q*30,12*z],[cx+q*80,cy+q*25,12*z],[cx-q*40,cy+q*50,10*z],[cx+q*40,cy-q*50,10*z],[cx,cy-q*60,8*z]];face=1-q;break}
 }
 if(blend>.001){
 a=a.map((b,i)=>{let w=Math.pow(.5+.5*Math.cos(t*4.4-i*1.25),2),rr=i===5?0:4+w*11;return [b[0]*(1-blend)+(160+(i-2)*40)*blend,b[1]*(1-blend)+86*blend,b[2]*(1-blend)+rr*blend]});
 face*=Math.pow(1-blend,3);
 }
 return {balls:a,expression,face,rt,gt,gx,gy,tilt};
}

/** Conversation choreography approved in the interactive preview. */
export function speechMorph(phase,t,talking=false){
 const p=clamp(phase), anticipation=Math.sin(Math.PI*clamp(p/.23));
 const stretch=Math.sin(Math.PI*clamp((p-.18)/.42));
 const settled=smooth((p-.52)/.48), lift=smooth((p-.16)/.65);
 // The baseline idle shape remains spherical when p=0.
 const sx=1+.22*anticipation-.26*stretch+.17*settled+.018*Math.sin(t*2.7)*smooth(p/.2);
 const sy=1/sx;
 const extrusion=Math.sin(Math.PI*clamp((p-.28)/.52));
 const detach=smooth((p-.31)/.36);
 return {sx,sy,anticipation,stretch,settled,lift,
  y:-40*lift+7*anticipation-7*stretch,
  beadY:32*sy+detach*27,beadRadius:8*extrusion,
  beadSX:1-.22*stretch,beadSY:1+.32*stretch,
  talkingPulse:talking?Math.sin(t*6)*.8*smooth(p/.2):0,
  bubble:smooth((p-.59)/.41)};
}
