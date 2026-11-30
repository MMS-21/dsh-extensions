(()=>{
const layer=document.getElementById('voiceLoader'),c=layer.querySelector('canvas'),g=c.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,N=1040, golden=Math.PI*(3-Math.sqrt(5));
const pts=Array.from({length:N},(_,i)=>{const y=1-2*(i+.5)/N,a=i*golden,r=Math.sqrt(1-y*y),b=2*Math.PI*(i+.5)/N;return [r*Math.cos(a),y,r*Math.sin(a),a,b]});
const states={idle:[0,0,.26,1],connecting:[0,0,.78,1.045],processing:[0,1,.9,1.17],waiting:[1,0,.87,1.05],ready:[0,0,.34,1]};
let state='processing',current=states.processing.slice(),hover=0,hoverTarget=0,active=true,raf=0,last=0,time=0,ringTime=0,ringSpeed=1,finishStart=null,finishAt=null,finishResolve=null,finishPromise=null,fadeTimer=null,demoTimer=null,demoGeneration=0;
const ORBIT_MS=1900,FADE_MS=650,DEMO_MS=4500;
function setState(next){if(!states[next])throw Error('Unknown loading state: '+next);state=next;layer.dataset.state=next;layer.setAttribute('aria-label',({idle:'Initializing workspace',connecting:'Connecting',processing:'Processing',waiting:'Waiting for result',ready:'Workspace ready'})[next]);}
function resize(){const d=Math.min(devicePixelRatio||1,2),w=Math.round(c.clientWidth*d),h=Math.round(c.clientHeight*d);if(w!==c.width||h!==c.height){c.width=w;c.height=h;}return d;}
function draw(dt){const d=resize(),w=c.width,h=c.height;if(!w||!h)return;g.clearRect(0,0,w,h);const target=states[state],ease=1-Math.exp(-dt*3.6);for(let j=0;j<4;j++)current[j]+=(target[j]-current[j])*ease;hover+=(hoverTarget-hover)*(1-Math.exp(-dt*6));const [morph,amp,brightness,size]=current, T=time, R=Math.min(w,h)*.345*size,cx=w/2,cy=h/2;const rot=T*.36,ca=Math.cos(rot),sa=Math.sin(rot),tilt=.22*Math.cos(T*.36),ct=Math.cos(tilt),st=Math.sin(tilt);const dots=[];
for(const p of pts){let [x,y,z,a,b]=p;let u=x*ca+z*sa,v=z*ca-x*sa;x=u;z=v;u=y*ct-z*st;z=y*st+z*ct;y=u;
const wave=.12*Math.sin(3*x+4*y+3*z+T*3.3)+.08*Math.cos(4*x-5*y+2*z-T*2.7)+.055*Math.sin(7*z-3*x+T*4.1);const swell=1+amp*wave+.012*Math.sin(T*1.6);x*=swell;y*=swell;z*=swell;
const aa=a+ringTime*.28,bb=b+ringTime*.25,ring=.76+.30*Math.cos(bb);let tx=ring*Math.cos(aa),ty=ring*Math.sin(aa),tz=.30*Math.sin(bb);const tiltRing=.53+.07*Math.sin(T*.6);u=ty*Math.cos(tiltRing)-tz*Math.sin(tiltRing);tz=ty*Math.sin(tiltRing)+tz*Math.cos(tiltRing);ty=u;
x+=(tx-x)*morph;y+=(ty-y)*morph;z+=(tz-z)*morph;
const perspective=1/(1-z*.15),front=Math.max(0,Math.min(1,(z+1.1)/2.2)),flicker=.85+.15*Math.sin(a*2+T*1.6);const alpha=Math.min(.96,(.045+.78*Math.pow(front,1.5))*(brightness+hover*.18)*flicker);dots.push([cx+x*R*perspective,cy+y*R*perspective,z,d*(.56+.62*front)*perspective,alpha]);}
dots.sort((a,b)=>a[2]-b[2]);for(const [x,y,z,r,alpha] of dots){
// Preserve the v4 shape equations and particle lighting.
const u=Math.max(0,Math.min(1,.5+.24*(x-cx)/R+.26*(y-cy)/R));
const stops=[[0,[20,174,218]],[.34,[59,105,241]],[.68,[143,76,229]],[1,[232,74,163]]];
let j=0;while(j<stops.length-2&&u>stops[j+1][0])j++;const f=(u-stops[j][0])/(stops[j+1][0]-stops[j][0]);const [red,green,blue]=stops[j][1].map((v,k)=>Math.round(v+(stops[j+1][1][k]-v)*f));
const glowAlpha=Math.min(.55,alpha*.34), haloAlpha=Math.min(.24,alpha*.16), coreAlpha=Math.min(1,alpha*1.22), sparkleAlpha=Math.min(.95,alpha*.72);
g.fillStyle=`rgba(${red},${green},${blue},${haloAlpha})`;g.beginPath();g.arc(x,y,r*3.2,0,Math.PI*2);g.fill();
g.fillStyle=`rgba(${red},${green},${blue},${glowAlpha})`;g.beginPath();g.arc(x,y,r*2.25,0,Math.PI*2);g.fill();
g.fillStyle=`rgba(${red},${green},${blue},${coreAlpha})`;g.beginPath();g.arc(x,y,r*1.03,0,Math.PI*2);g.fill();
g.fillStyle=`rgba(255,255,255,${sparkleAlpha})`;g.beginPath();g.arc(x,y,Math.max(.7,r*.36),0,Math.PI*2);g.fill();}}
function tick(ms){
 if(!active)return;
 const dt=last?Math.min(.06,(ms-last)/1000):.016;last=ms;
 if(!reduced){time+=dt;const targetSpeed=finishStart!==null?4.5:1;ringSpeed+=(targetSpeed-ringSpeed)*(1-Math.exp(-dt*3.5));ringTime+=dt*ringSpeed;}
 if(reduced){current=states[state].slice();draw(1)}else draw(dt);
 if(finishAt!==null&&ms>=finishAt){finishAt=null;layer.hidden=true;document.documentElement.classList.remove('workspace-loading');fadeTimer=setTimeout(()=>{fadeTimer=null;active=false;cancelAnimationFrame(raf);raf=0;finishStart=null;const resolve=finishResolve;finishResolve=null;finishPromise=null;resolve?.();},reduced?0:FADE_MS);}
 if(active)raf=requestAnimationFrame(tick);
}
function cancelPending(){clearTimeout(demoTimer);demoTimer=null;clearTimeout(fadeTimer);fadeTimer=null;finishAt=null;finishStart=null;const resolve=finishResolve;finishResolve=null;finishPromise=null;resolve?.();}
function show(next='processing'){
 if(!states[next])throw Error('Unknown loading state: '+next);
 demoGeneration++;cancelPending();setState(next);current=states[next].slice();ringSpeed=1;layer.hidden=false;document.documentElement.classList.add('workspace-loading');
 if(!active){active=true;last=0;raf=requestAnimationFrame(tick)}
}
function hide(){demoGeneration++;cancelPending();active=false;cancelAnimationFrame(raf);raf=0;layer.hidden=true;document.documentElement.classList.remove('workspace-loading');}
function finish(){
 if(finishPromise)return finishPromise;
 if(!active||layer.hidden)return Promise.resolve();
 clearTimeout(demoTimer);demoTimer=null;setState('waiting');layer.setAttribute('aria-label','Loading complete, opening workspace');finishStart=performance.now();finishAt=finishStart+(reduced?0:ORBIT_MS);
 finishPromise=new Promise(resolve=>{finishResolve=resolve;});return finishPromise;
}
function demo(repeat=true){
 show('processing');const generation=demoGeneration;
 demoTimer=setTimeout(async()=>{await finish();if(repeat&&generation===demoGeneration)demoTimer=setTimeout(()=>{if(generation===demoGeneration)demo(true)},900);},DEMO_MS);
}
function update(next){if(!active||layer.hidden){show(next);return;}if(finishPromise)return;setState(next);}
c.addEventListener('pointerenter',()=>{hoverTarget=1});c.addEventListener('pointerleave',()=>{hoverTarget=0});
// Standalone preview: tap the orb to trigger the completion animation early.
c.addEventListener('pointerdown',()=>{if(layer.dataset.demo==='true'&&!finishPromise){const generation=demoGeneration;finish().then(()=>{if(generation===demoGeneration)demoTimer=setTimeout(()=>{if(generation===demoGeneration)demo(true)},900);});}});
window.voiceLoader={show,setState:update,hide,finish,demo,getState:()=>state};setState('processing');document.documentElement.classList.add('workspace-loading');raf=requestAnimationFrame(tick);
})();