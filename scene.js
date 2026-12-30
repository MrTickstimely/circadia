/* The particle scene: a body, a 24-hour ring, and everything that moves between them.
   app.js tells it what to show through Scene.show(...) and the values on Scene.state. */
{
const TAU=Math.PI*2, calm=matchMedia('(prefers-reduced-motion:reduce)');
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t, ease=t=>t*t*t*(t*(t*6-15)+10);
const wrap=Model.wrap, diff=Model.diff, angle=h=>(h-12)/24*TAU;      // noon at the top, midnight at the bottom
const OPEN_TIME=3.4;                                                 // seconds from body to clock
const COUNT=innerWidth<760?75000:200000;
const R0=.60;

/* Organs: where they sit in the body, how far their glow reaches, and their colour on the palette loop */
const ORGANS={
  eyes:  {name:'Eyes',  at:[.035,.872,.10],r:.075,hue:.84},
  gut:   {name:'Gut',   at:[0,.24,.06],    r:.15, hue:.00},
  muscle:{name:'Muscle',at:[.13,-.20,.06], r:.19, hue:.66},
  brain: {name:'Brain', at:[0,.935,-.02],  r:.12, hue:.34},
  heart: {name:'Heart', at:[.03,.50,.04],  r:.14, hue:.15},
};
const KEYS=Object.keys(ORGANS), HUB=3;

/* the palette, once for JavaScript and once for the shaders: peach, rose, violet, blue, aqua, champagne */
const PAL=[[1,.64,.48],[.96,.44,.68],[.60,.42,.96],[.34,.56,1],[.40,.86,.92],[.98,.84,.64]];
function film(t){t=(t%1+1)%1*6;const i=Math.floor(t)%6,f=(t%1)**2*(3-2*(t%1)),a=PAL[i],b=PAL[(i+1)%6];return a.map((v,k)=>mix(v,b[k],f))}
const css=(t,a=1)=>{const c=film(t);return`rgba(${c.map(v=>Math.round(v*255)).join()},${a})`};
const vec=c=>`vec3(${c.map(v=>v.toFixed(2)).join()})`;
const FILM=`vec3 film(float t){t=fract(t)*6.;float f=smoothstep(0.,1.,fract(t));
  vec3 a=${vec(PAL[0])},b=${vec(PAL[1])},c=${vec(PAL[2])},d=${vec(PAL[3])},e=${vec(PAL[4])},g=${vec(PAL[5])};
  return t<1.?mix(a,b,f):t<2.?mix(b,c,f):t<3.?mix(c,d,f):t<4.?mix(d,e,f):t<5.?mix(e,g,f):mix(g,a,f);}`;

/* what app.js can change at any time */
const state={
  view:'home', low:4.5, amp:1,         // hour of the temperature low, and how strong the rhythm is
  hour:12,                             // the hour being shown
  sun:null, sleep:null,                // [rise,set] and [bed,wake] arcs on the clock
  organs:null,                         // hours each organ is late or early, in what-if
  target:4.5,                          // where the schedule needs the clock to be, in what-if
  focus:-1, breathe:0, active:null, marks:[], landed:false, onland:null,
};
const outer=h=>R0+.12+.25*state.amp*Model.warmth(h-now.low);

/* ───────── Particles ───────── */
function decode(b64,T){const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new T(u.buffer)}
function particles(n){
  const V=decode(CIRCADIA_BODY.v,Int16Array),I=decode(CIRCADIA_BODY.i,Uint16Array),nt=I.length/3;
  const P=Float32Array.from(V,x=>x/30000),N=new Float32Array(P.length),cum=new Float32Array(nt);let sum=0;
  for(let t=0;t<nt;t++){
    const a=I[t*3]*3,b=I[t*3+1]*3,c=I[t*3+2]*3;
    const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    for(const k of[a,b,c]){N[k]+=nx;N[k+1]+=ny;N[k+2]+=nz}
    sum+=Math.hypot(nx,ny,nz)*(P[a+1]>.68?2.6:1);cum[t]=sum;           // extra detail in the face
  }
  const rnd=Math.random,g=()=>(rnd()+rnd()+rnd()-1.5)/1.5,S=12,D=new Float32Array(n*S);
  for(let i=0;i<n;i++){
    const r=rnd()*sum;let lo=0,hi=nt-1;while(lo<hi){const m=lo+hi>>1;cum[m]<r?lo=m+1:hi=m}
    let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v}const w=1-u-v,a=I[lo*3]*3,b=I[lo*3+1]*3,c=I[lo*3+2]*3,o=i*S;
    for(let k=0;k<3;k++){D[o+k]=P[a+k]*w+P[b+k]*u+P[c+k]*v;D[o+3+k]=N[a+k]*w+N[b+k]*u+N[c+k]*v}
    const L=Math.hypot(D[o+3],D[o+4],D[o+5])||1;D[o+3]/=L;D[o+4]/=L;D[o+5]/=L;
    // a place on the ring, stored as hour + kind so that the shader can reshape the ring live
    let h=rnd()*24,kind,z=g(),q=rnd();
    if(q<.88)kind=Math.floor(rnd()*19)/18;                             // 0..1: one of the contour lines
    else if(q<.93){h=(Math.floor(rnd()*24)+g()*.012+24)%24;kind=-1-rnd()*(Math.round(h)%6===0?.05:.025)}   // below -1: hour ticks
    else kind=2+Math.abs(g())*1.1;                                     // above 2: stray dust
    D[o+6]=h;D[o+7]=kind;D[o+8]=z;D[o+9]=rnd();D[o+10]=rnd();D[o+11]=rnd();
  }
  return D;
}

/* ───────── Shaders ───────── */
const VS=FILM+`
attribute vec3 aBody,aNorm,aRing,aSeed;
uniform float uT,uGather,uMorph,uSplit,uDpr,uFade,uSel,uSelAmt,uSplash,uPush,uScale,uLow,uAmp,uDay,uTone,uDim,uBreath,uYaw,uZoom;
uniform vec2 uRes,uOff,uRot,uCur,uCur2;
uniform vec4 uOrg[5];uniform vec4 uHue[5];
varying vec4 vCol;
vec3 flow(vec3 p){return vec3(sin(p.y*2.7+uT*.31)+sin(p.z*4.1-uT*.23),sin(p.z*3.1+uT*.27)+sin(p.x*3.7+uT*.19),sin(p.x*2.9-uT*.29)+sin(p.y*4.3+uT*.21))*.5;}
float ease(float t){return t*t*t*(t*(t*6.-15.)+10.);}
mat3 turn(vec2 r){float a=cos(r.x),b=sin(r.x),c=cos(r.y),d=sin(r.y);return mat3(a,b*d,-b*c, 0.,c,d, b,-a*d,a*c);}
float warmth(float h){h=mod(h,24.);float t=h<14.5?h/14.5:1.-(h-14.5)/9.5;return .5-.5*cos(3.14159*t);}
void main(){
  float hour=aRing.x,kind=aRing.y,s1=aSeed.x,s2=aSeed.y;
  vec3 ball=normalize(vec3(s1-.5,s2-.5,fract(s1*91.7+s2*37.3)-.5)+.001);
  mat3 R=turn(uRot);
  // the body: breathing, with a glow round each organ
  vec3 body0=aBody+aNorm*uBreath*.014*exp(-pow((aBody.y-.45)/.26,2.));
  vec3 glowC=vec3(0.);float glowA=0.;
  for(int i=0;i<5;i++){vec3 d=aBody-uOrg[i].xyz;float f=exp(-dot(d,d)/(uHue[i].w*uHue[i].w))*uOrg[i].w;glowC+=uHue[i].rgb*f;glowA+=f;}
  float g=ease(clamp(uGather*1.7-s1*.7,0.,1.));
  vec3 body=mix(ball*vec3(1.5,1.3,1.)*(.5+s2)+flow(ball*2.)*.3,body0,g);
  body+=flow(aBody*2.3+s1)*.002+aNorm*(s2*s2*s2*.006);
  // the ring: contour lines whose width follows body temperature
  float k01=clamp(kind,0.,1.),A=(hour-12.)*.261799,rad,z;
  if(kind<-.5){rad=.565+(kind+1.);z=0.;}
  else if(kind>1.5){rad=${R0.toFixed(2)}+kind-2.;z=aRing.z*.7;}
  else{rad=${R0.toFixed(2)}+(.12+.25*uAmp*warmth(hour-uLow))*k01+aRing.z*.0035;z=.16*sin(k01*3.14159)*sin(A*3.+k01*2.+uT*.08)+aRing.z*.006;}
  float dh=abs(hour-uSel);dh=min(dh,24.-dh);
  float sel=uSelAmt*exp(-dh*dh*1.1);
  rad*=1.+sel*.07*s1;
  vec3 ring=vec3(sin(A)*rad,cos(A)*rad,z)+flow(vec3(A,rad,z)*3.+s2)*.004;
  // in what-if, some particles stay as a small body inside the ring
  float stay=step(aSeed.z,.42)*ease(clamp(uSplit*1.6-s2*.6,0.,1.));
  float cy=cos(uYaw),sy=sin(uYaw);mat3 Y=mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy);
  ring=mix(ring,Y*body0*.475,stay);
  // travel: head first, sweeping round
  float wait=.55*(.5-.5*aBody.y)+.45*s1;
  float m=ease(clamp(uMorph*1.75-wait*.75,0.,1.)),air=sin(m*3.14159),fly=max(air,sin(stay*3.14159)*m*.5);
  vec3 p=mix(body,ring,m);
  float sw=air*(1.3+s2*1.5);p.xz=mat2(cos(sw),-sin(sw),sin(sw),cos(sw))*p.xz;
  p+=(flow(p*1.6+ball)*.42+ball*.38)*fly;
  p=R*p;vec3 n=R*mix(aNorm,Y*aNorm,m);
  // the cursor parts the points
  for(int i=0;i<2;i++){vec2 c=i==0?uCur:uCur2;vec2 d=p.xy-c;float f=exp(-dot(d,d)/uPush)*uSplash*(i==0?1.:.7);
    p.xy+=(d/(length(d)+.03))*f*.13*(.3+s1);p.z+=f*(s2-.3)*.4;}
  float k=1./(1.-p.z*.22);
  gl_Position=vec4(uOff+p.xy*uScale*k*2./uRes,0.,1.);
  // the skin: oil-on-glass colours that slide with the angle to the eye
  float rim=pow(1.-abs(n.z),1.7),front=smoothstep(-.12,.2,n.z);
  rim*=1.-.85*exp(-pow(aBody.x/.06,2.)-pow((aBody.y+.03)/.07,2.));     // keep the figure a plain mannequin
  float key=pow(max(dot(n,normalize(vec3(-.55,.65,.55))),0.),2.5);
  vec3 q3=aBody*vec3(5.,3.4,5.);q3+=flow(q3*.55)*1.1;q3+=flow(q3.yzx*.9)*.6;
  float fold=sin(q3.x*1.5+q3.y*1.3+n.x*3.)+.5*sin(q3.y*2.6-q3.z*2.+n.y*3.);
  float crease=smoothstep(-1.,.6,sin(q3.y*2.3-q3.x*1.6+n.y*3.));
  float gloss=pow(.5+.5*sin(q3.x*2.-q3.y*1.7+n.y*5.),5.);
  float th=uT*.018+.30*aBody.y+.45*(1.-abs(n.z))+.17*fold+.18*n.x;
  float bodyness=1.-m*(1.-stay);
  float glow=mix(1.,min(.20+.46*crease+.34*rim+.24*key+.38*gloss,1.12),g);
  glow*=mix(.66,1.08,uDay)*mix(1.,uDim,1.-clamp(glowA,0.,1.));
  vec3 ice=mix(film(th),vec3(1.),clamp(gloss*.28+rim*.12,0.,.4));
  ice=mix(ice,film(uTone+.10*fold),.34);                                // cool by night, warm by day
  ice=mix(ice,glowC/max(glowA,.001),clamp(glowA*.75,0.,.8));
  vec3 skin=ice*mix(glow,1.,max(air,1.-g)*.6)*(1.+glowA*.45);
  vec3 hr=film(.92+(mod(hour-uLow+4.5,24.)-12.)/24.+.05*sin(rad*30.+uT*.3));   // gold at the body's noon, blue at its midnight
  float lit=mix(.5,front*.78,g),far=smoothstep(1.15,.9,rad);
  float ringLit=mix(.35,.75,far)*(.55+.9*s2)*(1.+sel*.9);
  float a=mix(mix(ringLit,.42,air*.7),mix(lit,.42,max(air,1.-g)*.7),bodyness*bodyness);
  float px=mix(1.15,mix(1.7,1.35,m)*uZoom,bodyness)*(.75+.8*s2*s2)*k*uDpr*(1.+sel*.35*m);
  a=min(a*uFade,1.)*min(1.,px*px);px=max(px,1.);
  gl_PointSize=px;vCol=vec4(mix(hr*1.08,skin,bodyness)*a,a);
}`;
const FS=`precision mediump float;varying vec4 vCol;void main(){gl_FragColor=vCol;}`;
const BG=`precision highp float;uniform vec2 uRes,uC;uniform float uT,uDay,uTone;`+FILM+`
void main(){
  vec2 uv=gl_FragCoord.xy/uRes,p=(uv-.5)*vec2(uRes.x/uRes.y,1.)*1.7;
  for(int i=1;i<5;i++){float k=float(i);p+=.5/k*sin(k*1.1*p.yx+uT*.05*vec2(1.,-.8)+k*1.7);}
  float veil=.5+.5*sin(p.x*1.4+p.y*1.1);veil*=veil;
  float thread=pow(.5+.5*sin(p.x*2.2-p.y*1.6),4.);
  float d=length((uv-uC)*vec2(uRes.x/uRes.y,1.));
  float f=p.x*.20+p.y*.15;
  vec3 c=mix(film(f+.12+uT*.008),film(uTone+f*.4),.38)*(.055+.20*veil+.08*thread)*mix(.34,1.,smoothstep(.10,.80,d))*mix(.72,1.08,uDay);
  c+=vec3(.020,.018,.038)+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;
  gl_FragColor=vec4(c,1.);
}`;
const cv=document.getElementById('gl'),gl=cv.getContext('webgl',{alpha:false,antialias:false,powerPreference:'high-performance'});
let U={},B={},pr,bg,ptBuf,bgBuf,count=COUNT,ready=false;
const data=gl&&window.CIRCADIA_BODY?particles(COUNT):null;
function names(p,src){const o={};for(const m of src.matchAll(/uniform \w+ ([^;]+);/g))for(const n of m[1].split(',')){const k=n.replace(/\[.*/,'');o[k]=gl.getUniformLocation(p,k)}return o}
function initGL(){
  if(!data)return;
  const build=(vs,fs,first)=>{const p=gl.createProgram();
    for(const[t,c]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const sh=gl.createShader(t);gl.shaderSource(sh,c);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh)}
    first.forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.linkProgram(p);return p};
  bg=build('attribute vec2 aP;void main(){gl_Position=vec4(aP,0.,1.);}',BG,['aP']);B=names(bg,BG);
  bgBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bgBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  pr=build(VS,FS,['aBody','aNorm','aRing','aSeed']);U=names(pr,VS);
  ptBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ptBuf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);ready=true;
}
initGL();
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false});
cv.addEventListener('webglcontextrestored',initGL);

/* ───────── Where things sit, for each view ───────── */
const wire=document.getElementById('wire'),cx=wire.getContext('2d');
let W=1,H=1,dpr=1,small=false,stage={};
const goal={}, now={low:4.5,amp:1};
let first=true;
/* stage: {x,y} centre and {w,h} size of the free space beside or above the text, from app.js */
function show(view,box,extra={}){
  stage=box;state.view=view;Object.assign(state,{focus:-1,breathe:0,organs:null,active:null,marks:[]},extra);
  const min=Math.min(box.w,box.h);
  if(view==='home')Object.assign(goal,{morph:0,split:0,bx:box.x,by:box.by,bs:box.bs});
  else if(state.focus>=0){
    const o=ORGANS[KEYS[state.focus]].at,z={eyes:1.5,brain:1.35,heart:1.12,gut:1.08,muscle:.98}[KEYS[state.focus]]*Math.min(box.h*(small?1.5:1),box.w*1.7);
    Object.assign(goal,{morph:0,split:0,bs:z,bx:box.x-o[0]*z*.8,by:box.y+o[1]*z});
  }
  if(view!=='home'&&state.focus<0)Object.assign(goal,{morph:1,split:view==='whatif'?1:0,cx:box.x,cy:box.y,cs:min*(view==='whatif'?.40:box.fit||.5)});
  for(const k of['bx','by','bs','cx','cy','cs'])if(goal[k]===undefined)goal[k]={bx:box.x,by:box.y,bs:min*.5,cx:box.x,cy:box.y,cs:min*.5}[k];
  if(first){Object.assign(now,goal,{morph:goal.morph});first=false;t0=last=performance.now();requestAnimationFrame(frame)}
}
function resize(){
  W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);small=W<=760;
  for(const c of[cv,wire]){c.width=W*dpr;c.height=H*dpr}
  if(gl)gl.viewport(0,0,cv.width,cv.height);
}
resize();

/* ───────── The pointer parts the particles ───────── */
const cur={x:0,y:0,on:0,a:[9,9],b:[9,9],s:0};
addEventListener('pointermove',e=>{cur.x=e.clientX;cur.y=e.clientY;cur.on=e.pointerType==='mouse'||e.buttons?1:0});
document.addEventListener('pointerleave',()=>cur.on=0);addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')cur.on=0});

/* ───────── Every frame ───────── */
let t0=performance.now(),last=t0,slow=0,frames=0,gather=0,selH=12,selA=0,yaw=.5,pitch=0,yawB=.4,day=.7,tone=.92,dim=1,breath=0,zoom=1,hand=null;
const amp=KEYS.map(()=>0),shown=KEYS.map(()=>0);let shownA=0;
function spin(p,y,x){const a=Math.cos(y),b=Math.sin(y),c=Math.cos(x),d=Math.sin(x),X=a*p[0]+b*p[2],Z=-b*p[0]+a*p[2];return[X,c*p[1]-d*Z,d*p[1]+c*Z]}
const labels=KEYS.map(k=>{const e=document.createElement('div');e.className='organ';e.textContent=ORGANS[k].name;e.setAttribute('aria-hidden','true');document.body.append(e);return e});

function frame(time){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(time-last)/1000),raw=time-last;last=time;
  const t=(time-t0)/1000,still=calm.matches,to=(v,g,r)=>still?g:v+(g-v)*(1-Math.exp(-dt*r));
  gather=still?1:clamp(gather+dt/2.8);
  now.morph=still?goal.morph:clamp(now.morph+Math.sign(goal.morph-now.morph)*dt/OPEN_TIME,0,1);if(Math.abs(goal.morph-now.morph)<dt/OPEN_TIME)now.morph=goal.morph;
  for(const k of['bx','by','bs','cx','cy','cs'])now[k]=to(now[k],goal[k],1.9);
  now.split=still?goal.split:clamp((now.split||0)+Math.sign(goal.split-(now.split||0))*dt/2.4,0,1);if(Math.abs(goal.split-now.split)<dt/2.4)now.split=goal.split;
  now.low=wrap(now.low+diff(state.low,now.low)*(still?1:1-Math.exp(-dt*3.2)));now.amp=to(now.amp,state.amp,3);
  const morph=now.morph,e=ease(clamp(morph*1.15-.05)),landed=Math.abs(goal.morph-morph)<(goal.morph?.1:.12);
  if(landed!==state.landed){state.landed=landed;state.onland&&state.onland(landed)}

  const S=mix(now.bs,now.cs,e),ox=mix(now.bx,now.cx,e),oy=mix(now.by,now.cy,e);
  const mx=cur.on?(cur.x/W-.5):0,my=cur.on?(cur.y/H-.5):0,foc=state.focus>=0;
  yaw=to(yaw,mix(.42+(still?0:(foc?.22:.38)*Math.sin(t*.28))+mx*.5,mx*.24,e),3);pitch=to(pitch,mix(my*.12,my*.2,e),3);yawB=.35+(still?0:.55*Math.sin(t*.24));
  const c=[(cur.x-ox)/S,(oy-cur.y)/S];if(cur.s<.02&&cur.on){cur.a=[...c];cur.b=[...c]}
  for(let i=0;i<2;i++){cur.a[i]=to(cur.a[i],c[i],14);cur.b[i]=to(cur.b[i],c[i],3)}
  cur.s=to(cur.s,cur.on&&!still?mix(foc?.35:1,.35,e):0,4);
  if(state.active!==null)selH=state.active;selA=to(selA,state.active!==null?1:0,6);
  hand=hand===null?state.hour:wrap(hand+diff(state.hour,hand)*(still?1:1-Math.exp(-dt*9)));
  const tb=wrap(hand-now.low+4.5);day=to(day,Model.warmth(hand-now.low),3);
  const tg=.92+(tb-12)/24;tone+=diff(tg*24,tone*24)/24*(still?1:1-Math.exp(-dt*3));
  dim=to(dim,foc?.54:state.organs?.85:1,2.5);zoom=to(zoom,foc?clamp((now.bs/(H*.6))**.75,1,2.1):1,3);
  const breathCycle=t*TAU/(state.breathe?10:6.5);breath=to(breath,still?0:Math.sin(breathCycle)*(state.breathe?1:.32),6);state.inhale=Math.cos(breathCycle)>0;
  // organ pulses: in what-if one 24-hour day passes every 5 seconds, so clocks that disagree beat apart
  KEYS.forEach((k,i)=>{
    if(state.organs){shown[i]=state.organs[k];const ph=still?0:diff((t%5)/5*24,12+shown[i]);amp[i]=Math.exp(-ph*ph/9)*1.15+.06}
    else amp[i]=to(amp[i],foc&&i===state.focus?.82+.18*(still?0:Math.sin(t*1.25)):0,2.2)});
  shownA=to(shownA,state.organs?1:0,2.5);

  if(ready){
    gl.disable(gl.BLEND);gl.useProgram(bg);gl.bindBuffer(gl.ARRAY_BUFFER,bgBuf);
    for(let i=1;i<4;i++)gl.disableVertexAttribArray(i);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.uniform2f(B.uRes,cv.width,cv.height);gl.uniform2f(B.uC,ox/W,1-mix(foc?stage.y:H*.45,oy,e)/H);
    gl.uniform1f(B.uT,still?0:t);gl.uniform1f(B.uDay,day);gl.uniform1f(B.uTone,tone);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.BLEND);gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,ptBuf);
    for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,i*12)}
    const f={uT:still?0:t,uGather:gather,uMorph:morph,uSplit:now.split,uDpr:dpr*Math.min(1.5,Math.sqrt(COUNT/count)),uFade:clamp(t/.8)*(small?mix(1,.8,e):1),
      uSel:selH,uSelAmt:selA,uSplash:cur.s,uPush:mix(.012,.016,e)/(foc?3:1),uScale:S,uLow:now.low,uAmp:now.amp,uDay:day,uTone:tone,uDim:dim,uBreath:breath,uYaw:yawB,uZoom:zoom};
    for(const k in f)gl.uniform1f(U[k],f[k]);
    gl.uniform2f(U.uRes,W,H);gl.uniform2f(U.uOff,ox/W*2-1,1-oy/H*2);gl.uniform2f(U.uRot,yaw,pitch);gl.uniform2f(U.uCur,...cur.a);gl.uniform2f(U.uCur2,...cur.b);
    gl.uniform4fv(U.uOrg,KEYS.flatMap((k,i)=>[...ORGANS[k].at,amp[i]]));gl.uniform4fv(U.uHue,KEYS.flatMap(k=>[...film(ORGANS[k].hue),ORGANS[k].r]));
    gl.drawArrays(gl.POINTS,0,count);
    if(t>1&&raw<200&&!Scene.full){frames++;slow+=raw;if(frames===50){if(slow/50>30&&count>30000)count=Math.floor(count*.65);frames=slow=0}}   // ease off on slow machines
  }
  overlay(t,e,morph,S,ox,oy,still);
}

/* thin lines on top: trackers, sun and sleep arcs, the hand, organ tracks */
function overlay(t,e,morph,S,ox,oy,still){
  cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,W,H);cx.lineWidth=1;cx.lineCap='butt';
  const put=p=>{const q=spin(p,yaw,pitch),k=1/(1-q[2]*.22);return[ox+q[0]*S*k,oy-q[1]*S*k]};
  const on=(h,r)=>{const a=angle(h);return put([Math.sin(a)*r,Math.cos(a)*r,0])};
  const arc=(a,b,r,col,w)=>{const len=wrap(b-a),n=Math.max(2,Math.ceil(len*5));cx.strokeStyle=col;cx.lineWidth=w;cx.beginPath();for(let i=0;i<=n;i++)cx.lineTo(...on(a+len*i/n,r));cx.stroke()};
  const halo=(p,r,hue,a)=>{const g=cx.createRadialGradient(p[0],p[1],0,p[0],p[1],r);g.addColorStop(0,css(hue,.75*a));g.addColorStop(.35,css(hue,.26*a));g.addColorStop(1,css(hue,0));cx.fillStyle=g;cx.fillRect(p[0]-r,p[1]-r,r*2,r*2)};
  const inn=clamp(gather*4-3),land=clamp((morph-.86)/.14),foc=state.focus;

  // organ halos, on the zoomed body and on the small body inside the ring
  cx.globalCompositeOperation='lighter';
  KEYS.forEach((k,i)=>{if(amp[i]<.02)return;const o=ORGANS[k];
    if(state.organs||shownA>.02){const q=spin(o.at,yawB,0).map(v=>v*.475);halo(put(q),S*.10*(.6+amp[i]*.6),o.hue,amp[i]*shownA*now.split*land*.9)}
    if(foc>=0&&i===foc)halo(put(o.at),S*o.r*1.25,o.hue,amp[i]*(1-e)*.55)});
  cx.globalCompositeOperation='source-over';

  // trackers on the body, which ride out to the ring
  const home=inn*(1-clamp(morph*8))*(state.view==='home'?1:0);home_a+=(home-home_a)*(still?1:.12);
  const pts=KEYS.map((k,i)=>{const o=ORGANS[k].at,h=state.spots?state.spots[i]:12,a=angle(h),r=outer(h)+.012,air=Math.sin(e*Math.PI);
    return put([mix(o[0],Math.sin(a)*r,e)+air*.35*Math.sin(i*2.4+1),mix(o[1],Math.cos(a)*r,e)+air*.2*Math.cos(i*2.4),mix(o[2],0,e)])});
  const track=state.view==='clock'?inn*clamp(e*3):state.view==='home'?inn:0;track_a+=(track-track_a)*(still?1:.1);
  if(home_a>.01){cx.strokeStyle=`rgba(206,198,226,${.55*home_a})`;cx.beginPath();pts.forEach((p,i)=>{if(i!==HUB){cx.moveTo(...pts[HUB]);cx.lineTo(...p)}});cx.stroke()}
  pts.forEach((p,i)=>{
    if(track_a>.01){const g=7,k=4;cx.strokeStyle=`rgba(243,238,255,${.95*track_a})`;cx.beginPath();
      for(const[x,y]of[[-1,-1],[1,-1],[1,1],[-1,1]]){cx.moveTo(p[0]+x*(g-k),p[1]+y*g);cx.lineTo(p[0]+x*g,p[1]+y*g);cx.lineTo(p[0]+x*g,p[1]+y*(g-k))}cx.stroke();
      cx.fillStyle=css(ORGANS[KEYS[i]].hue,track_a);cx.fillRect(p[0]-1.5,p[1]-1.5,3,3)}
    const L=labels[i];L.style.opacity=home_a;L.style.visibility=home_a>.02?'visible':'hidden';
    if(home_a>.02){const lx=now.bx+now.bs*.40,ly=p[1]+(i===HUB?-1:i===0?1:0)*(small?6:3);cx.strokeStyle=`rgba(206,198,226,${.7*home_a})`;cx.beginPath();cx.moveTo(p[0]+10,p[1]);cx.lineTo(lx-12,p[1]);cx.lineTo(lx,ly);cx.stroke();
      L.style.transform=`translate(${lx+8}px,${ly}px) translate(0,-50%)`}
  });

  if(land<=0)return;
  // the sun's ring and yours
  const a=land*(state.view==='whatif'?.8:1);
  if(state.sun)arc(state.sun[0],state.sun[1],.525,css(.88,.95*a),3);
  if(state.sun)arc(state.sun[1],state.sun[0],.525,css(.88,.16*a),1);
  if(state.sleep){arc(state.sleep[0],state.sleep[1],.503,css(.36,a),3);
    if(state.view!=='whatif'&&state.sun){const mid=wrap(state.sleep[0]+wrap(state.sleep[1]-state.sleep[0])/2),sm=wrap(state.sun[1]+wrap(state.sun[0]-state.sun[1])/2),d=diff(mid,sm);
      const breathe=still?.8:.65+.35*Math.sin(t*.9);if(Math.abs(d)>.2)arc(d>0?sm:mid,d>0?mid:sm,.514,css(.15,.42*breathe*a),12)}}
  cx.lineWidth=1;cx.fillStyle=`rgba(206,198,226,${a})`;cx.font=`400 ${small?13:14}px "Host Grotesk",system-ui,sans-serif`;cx.textAlign='center';cx.textBaseline='middle';
  for(const n of state.view==='whatif'?[6,18]:[0,6,12,18])cx.fillText(n,...on(n,.452));
  // the hand
  if(state.view!=='whatif'){const o=outer(hand)+.03;cx.strokeStyle=`rgba(255,255,255,${.95*land})`;cx.lineWidth=2;cx.beginPath();cx.moveTo(...on(hand,.54));cx.lineTo(...on(hand,mix(.54,o,ease(land))));cx.stroke();
    const g=on(hand,o);cx.fillStyle='#fff';cx.beginPath();cx.arc(g[0],g[1],small?5:5.5,0,TAU);cx.globalAlpha=land;cx.fill();cx.globalAlpha=1}
  // today: a dot for each thing to do
  for(const m of state.marks){const p=on(m.h,outer(m.h)+.045);cx.fillStyle=m.on?'#fff':css(m.hue,land);cx.globalAlpha=land*(m.past?.35:1);cx.beginPath();cx.arc(p[0],p[1],m.on?7:5,0,TAU);cx.fill();
    if(m.on){cx.strokeStyle=css(m.hue,.9);cx.lineWidth=2;cx.beginPath();cx.arc(p[0],p[1],12+(still?0:Math.sin(t*1.6)*1.5),0,TAU);cx.stroke()}cx.globalAlpha=1}
  // what-if: five tracks outside the ring, one dot per organ. Together = in step.
  if(shownA>.02){cx.lineCap='round';const al=land*shownA*now.split;
    const p1=on(state.target,.985),p2=on(state.target,1.235);cx.strokeStyle=`rgba(243,238,255,${.55*al})`;cx.lineWidth=1.5;cx.setLineDash([3,4]);cx.beginPath();cx.moveTo(...p1);cx.lineTo(...p2);cx.stroke();cx.setLineDash([]);
    KEYS.forEach((k,i)=>{const r=1.01+i*.05,d=clamp(shown[i],-12,12),h=wrap(state.target+d),hue=ORGANS[k].hue;
      if(Math.abs(d)>.05)arc(d>0?state.target:h,d>0?h:state.target,r,css(hue,.5*al),2.5);
      const p=on(h,r);cx.fillStyle=css(hue,al);cx.beginPath();cx.arc(p[0],p[1],small?4.5:6,0,TAU);cx.fill()});cx.lineCap='butt'}
}
let home_a=0,track_a=0;
/* the hour under a point on the screen, or null when the point is away from the ring */
function hourAt(x,y){const dx=(x-now.cx)/now.cs,dy=(now.cy-y)/now.cs,r=Math.hypot(dx,dy);return now.morph>.9&&r>.42&&r<1.12?wrap(Math.atan2(dx,dy)/TAU*24+12):null}

window.Scene={state,show,resize,hourAt,outer,angle,css,ORGANS,KEYS,get now(){return now},get small(){return small},full:false};
}
