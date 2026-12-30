/* The body clock behind Circadia.
   Forger, Jewett & Kronauer (1999), "A simpler model of the human circadian pacemaker":
   light goes in, the timing of the brain's clock comes out. Same equations and constants as the
   open-source Python package "circadian" (Arcascope). All times are clock hours, 0 to 24. */
{
const P={taux:24.2,mu:.23,G:33.75,a0:.05,beta:.0075,p:.5,I0:9500,k:.55}, DLMO=7;
const START=[-.0843259,-1.09607546,.45584306];
const wrap=h=>((h%24)+24)%24;                       // any hour to 0..24
const diff=(a,b)=>{const d=wrap(a-b);return d>12?d-24:d};   // signed hours from b to a
const between=(h,a,b)=>wrap(h-a)<wrap(b-a);

function slope(s,lux){
  const [x,c,n]=s, a=P.a0*Math.pow(lux/P.I0,P.p), B=P.G*(1-n)*a*(1-.4*x)*(1-.4*c);
  return [Math.PI/12*(c+B),
          Math.PI/12*(P.mu*(c-4/3*c**3)-x*((24/(.99669*P.taux))**2+P.k*B)),
          60*(a*(1-n)-P.beta*n)];
}
/* run the model; light(t) gives lux at hour t. Returns the end state, the times of the
   temperature minimum, and x (the temperature rhythm) at every step. */
function run(state,light,days,dt=.1){
  let s=state.slice(), xs=[s[0]], mins=[];
  const add=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], N=Math.round(days*24/dt);
  for(let i=0;i<N;i++){
    const t=i*dt,l0=light(t+1e-6),l1=light(t+dt/2),l2=light(t+dt-1e-6);
    const a=slope(s,l0),b=slope(add(s,a,dt/2),l1),c=slope(add(s,b,dt/2),l1),d=slope(add(s,c,dt),l2);
    s=s.map((v,j)=>v+dt/6*(a[j]+2*b[j]+2*c[j]+d[j]));xs.push(s[0]);
    const k=xs.length-1;
    if(k>1&&xs[k-1]<xs[k-2]&&xs[k-1]<=xs[k]&&xs[k-1]<0){
      const q=(xs[k-2]-xs[k])/(2*(xs[k-2]-2*xs[k-1]+xs[k]));const m=(k-1+q)*dt,p=mins.length-1;if(p<0||m-mins[p]>12)mins.push(m)}   // one low per day
  }
  return {state:s,mins,xs,dt};
}

/* a day of light, in lux: dark while asleep, a spell outdoors after waking, indoor light by day,
   and whatever lamps are on once the sun has set */
const DAY=250, OUT=5000;
function luxAt(h,s){
  h=wrap(h);
  if(between(h,s.bed,s.wake))return 0;
  if(between(h,s.sun.rise,s.sun.set))return wrap(h-s.wake)<s.outdoor/60?OUT:DAY;
  return s.evening;
}

/* body temperature through the day, 0 to 1, by hours since its low. The model sets when the low is;
   the shape is the familiar one: a slow climb to early evening, then a quicker fall. */
const RISE=14.5;
const warmth=h=>{h=wrap(h);const t=h<RISE?h/RISE:1-(h-RISE)/(24-RISE);return .5-.5*Math.cos(Math.PI*t)};

/* where the clock settles on a steady schedule */
function settle(s){
  const r=run(START,t=>luxAt(t,s),50),m=r.mins[r.mins.length-1],low=wrap(m);
  return {state:r.state,low,melatonin:wrap(low-DLMO),peak:wrap(low+RISE),warmth:h=>warmth(h-low)};
}

/* change of plan: from settled schedule A to schedule B(day). dev[d] = hours the brain's clock
   is late (+) or early (-) on day d, against where schedule B needs it. */
function change(A,B,goal,days=14){
  const r=run(A.state,t=>luxAt(t,B(Math.floor(t/24))),days+2),dev=[diff(A.low,goal)];
  let prev=null;
  for(const m of r.mins){dev.push(dev[dev.length-1]+(prev===null?diff(m,A.low):m-prev-24));prev=m}
  while(dev.length<=days)dev.push(dev[dev.length-1]);
  return dev.slice(0,days+1);
}

/* the organs follow the brain, each at its own pace. The order of things is real (tissues re-adjust
   at different speeds, and the gut listens to meals), but these rates are illustrative. */
const PACE={eyes:.85,gut:.42,muscle:.24,heart:.36};
function follow(dev){
  const out={brain:dev};
  for(const k in PACE){let v=dev[0];out[k]=dev.map((c,d)=>{if(d)v+=PACE[k]*((k==='gut'?c*.5:c)-v);return v})}
  return out;
}

/* what one extra hour of bright light does, by the hour you get it: + = clock moves earlier */
function response(s,A){
  const base=run(A.state,t=>luxAt(t,s),4).mins,last=base[base.length-1];
  return Array.from({length:24},(_,h)=>{
    const m=run(A.state,t=>t>=h&&t<h+1?OUT*2:luxAt(t,s),4).mins,q=m[m.length-1];
    return diff(last,q)*60});
}

/* sunrise and sunset in local clock hours (NOAA's short formulas) */
function offset(tz,date=new Date()){
  const f=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'});
  const p=Object.fromEntries(f.formatToParts(date).map(x=>[x.type,+x.value]));
  return Math.round((Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)-date.getTime())/9e5)/4;
}
function sun(city,date=new Date()){
  const doy=(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-Date.UTC(date.getFullYear(),0,0))/864e5;
  const g=2*Math.PI/365*(doy-1),rad=Math.PI/180;
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
  const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const noon=12+offset(city.tz,date)-city.lon/15-eq/60;
  const c=(Math.cos(90.833*rad)-Math.sin(city.lat*rad)*Math.sin(dec))/(Math.cos(city.lat*rad)*Math.cos(dec));
  const half=Math.acos(Math.min(.999,Math.max(-.999,c)))/rad/15;
  return {rise:wrap(noon-half),set:wrap(noon+half),noon:wrap(noon),
    height:h=>Math.sin(city.lat*rad)*Math.sin(dec)+Math.cos(city.lat*rad)*Math.cos(dec)*Math.cos((h-noon)*15*rad)};
}
window.Model={warmth,RISE,wrap,diff,between,run,luxAt,settle,change,follow,response,sun,offset,START};
}
