/* Circadia: the person's hours, the views, and what each one says. */
{
const M=Model,{wrap,diff,between}=M,clock=Chart.clock,S=Scene.state,$=id=>document.getElementById(id),root=document.body;
const calm=matchMedia('(prefers-reduced-motion:reduce)'),people=window.CIRCADIA_PEOPLE;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lasts=h=>{const m=Math.round(Math.abs(h)*12)*5,H=m/60|0,r=m%60;return H?`${H} h${r?` ${r} min`:''}`:`${r} min`};   // to the nearest 5 minutes
const mid=(a,b)=>wrap(a+wrap(b-a)/2),at5=h=>clock(Math.round(h*12)/12);
const LIGHTS=[[10,'Low lamps'],[60,'Normal lamps'],[250,'Bright, or screens']];
const COL={line:'#cdbcff',sun:'#ffd9a0',night:'rgba(150,120,255,.20)',day:'rgba(255,205,150,.16)',rose:'#ff9db8',blue:'#8ea6ff'};

/* ───────── The person ───────── */
const KEY='circadia.v1',zone=Intl.DateTimeFormat().resolvedOptions().timeZone.replace('Calcutta','Kolkata');
const you={bed:23,wake:7,hasFree:false,freeBed:.5,freeWake:9,city:(CITIES.find(c=>c.tz===zone)||CITIES.find(c=>M.offset(c.tz)===-new Date().getTimezoneOffset()/60)||CITIES[0]).name,light:60,watch:null};
try{Object.assign(you,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{}
if(!CITIES.some(c=>c.name===you.city))you.city=CITIES[0].name;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(you))}catch{}};
const cityOf=n=>CITIES.find(c=>c.name===n);
let plan,body,sky,city;
function work(){
  city=cityOf(you.city);sky=M.sun(city);
  plan={bed:you.bed,wake:you.wake,evening:you.light,outdoor:30,sun:{rise:sky.rise,set:sky.set}};
  body=M.settle(plan);body.sleep=wrap(you.wake-you.bed);
}
const nowHour=()=>wrap(new Date().getUTCHours()+new Date().getUTCMinutes()/60+M.offset(city.tz));
let scrub=null;const hour=()=>scrub??nowHour();

/* ───────── What the body is doing, by body time (04:30 = coolest) ───────── */
const LINES=[[3,'Deep sleep is at its heaviest early in the night.'],[6,'Your body is close to its coolest point.'],[9,'Cortisol is high. It helps you wake up.'],[12,'You are getting more alert by the hour.'],
  [15,'Feeling a little sleepy after midday is normal.'],[18,'Strength and reaction time tend to peak around now.'],[21,'Your body is close to its warmest point.'],[24,'Melatonin is rising. Dim the lights.']];
const bodyTime=h=>wrap(h-body.low+4.5),lineFor=h=>LINES.find(l=>bodyTime(h)<l[0])[1];

/* ───────── Views ───────── */
const PAGES=[   // one button per organ, in the order of Scene.KEYS
  {id:'light',label:'Light',h:()=>wrap(you.wake+.5),say:'Morning light sets your brain’s clock for the day.'},
  {id:'meals',label:'Meals',h:()=>wrap(you.wake+Math.min(6,(24-body.sleep)*.38)),say:'Meal times help set the clocks in your gut.'},
  {id:'movement',label:'Movement',h:()=>Math.round(wrap(body.peak-1)*12)/12%24,say:'Strength tends to peak late in the afternoon.'},
  {id:'sleep',label:'Sleep',h:()=>you.bed,say:()=>`Your melatonin starts to rise around ${at5(body.melatonin)}.`},
  {id:'recovery',label:'Recovery',h:()=>mid(you.bed,you.wake),say:'Your heart slows down while you sleep.'}];
const VIEWS=['home','clock','today','what-if','hours',...PAGES.map(p=>p.id)];
$('spots').innerHTML=PAGES.map((p,i)=>`<a href="#${p.id}" style="--d:${i*110}ms"><b>${p.label}</b><span></span></a>`).join('');
const spots=[...$('spots').children];let hot=-1;
spots.forEach((a,i)=>{a.onpointerenter=a.onfocus=()=>{hot=i;S.active=PAGES[i].h();face()};a.onpointerleave=a.onblur=()=>{hot=-1;S.active=null;face()}});
let view='';
const fines=document.querySelectorAll('.fine');fines.forEach(f=>f.textContent='Circadia is a hackathon project. It is not medical advice.');

function box(){
  const W=innerWidth,H=innerHeight,small=W<=760,pad=clamp(W*.04,20,56),o=S.focus;
  root.style.setProperty('--panel',Math.round(H*.43)+'px');
  if(view==='home'){const intro=document.querySelector('.intro').offsetHeight;
    return small?{x:W/2,y:H*.4,w:W,h:H,by:84+(H-intro-28-108)/2,bs:(H-intro-28-108)/2.04}:{x:W*.62,y:H/2,w:W,h:H,by:H*.68,bs:H*.60}}
  if(view==='clock'){const below=small?$('spots').offsetHeight+88+70:0,top=small?62:0,R=small?Math.min(W*.44,(H-below-top)*.5):Math.min(W*.27,H*.365);
    return{x:W/2,y:small?top+R:H*.505,w:W,h:H,fit:R/Math.min(W,H)}}
  if(small)return{x:W/2,y:60+(H*.43-46)/2,w:W,h:H*.43-46,fit:.49};
  const x0=pad+412+20;return{x:(x0+W)/2,y:H*.53,w:W-x0,h:H-84,fit:.42};
}
function place(){
  const b=box(),i=PAGES.findIndex(p=>p.id===view),x={focus:i};
  if(view==='recovery')x.breathe=1;
  Scene.show(view==='what-if'?'whatif':view,b,x);
  const st=root.style,R=Math.min(b.w,b.h)*(b.fit||.5);st.setProperty('--cx',b.x+'px');st.setProperty('--cy',b.y+'px');st.setProperty('--R',R+'px');
  PAGES.forEach((p,k)=>{const h=p.h(),a=Scene.angle(h),s=Math.sin(a),c=Math.cos(a),r=(.60+.12+.25*body.warmth(h))*R+36;
    spots[k].style.cssText=`--d:${k*110}ms;left:${b.x+s*r}px;top:${b.y-c*r}px;transform:translate(calc(-50% + ${s*50}%),calc(-50% - ${c*50}%))`;spots[k].lastChild.textContent=clock(h)});
  S.spots=PAGES.map(p=>p.h());
  if(view==='what-if')showDay();else{S.low=body.low;S.amp=1;S.sun=[sky.rise,sky.set];S.sleep=[you.bed,you.wake]}
  if(view==='today')marks();
}
function go(){
  const want=location.hash.slice(1),next=VIEWS.includes(want)?want:'home',moved=next!==view;
  if(!moved)return;
  const was=view;view=next;root.dataset.view=view;scrub=null;hot=-1;stop();
  root.classList.toggle('landed',false);S.landed=null;
  document.querySelectorAll('[data-for]').forEach(e=>e.classList.toggle('on',e.dataset.for.split(' ').includes(view)));
  document.querySelectorAll('.top a').forEach(a=>a.getAttribute('href')==='#'+view?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  const sec=document.querySelector(`section[data-for="${view}"]`);if(sec){sec.scrollTop=0;if(was)setTimeout(()=>sec.querySelector('h1,h2')?.focus({preventScroll:true}),60)}
  fill();place();face();
  if(view==='what-if')pick(what.kind);
}
S.onland=l=>root.classList.toggle('landed',l);
function fill(){({today:drawPlan,hours:drawHours,light:drawLight,meals:drawMeals,movement:drawMovement,sleep:drawSleep,recovery:drawRecovery})[view]?.()}
function note(){
  const sm=mid(sky.set,sky.rise),gap=diff(mid(you.bed,you.wake),sm);
  $('note').innerHTML=`<i style="background:${COL.sun}"></i>The sun is up in <span></span><br><i style="background:#a78bff"></i>You are asleep<br><br>`;
  $('note').querySelector('span').textContent=city.name;
  $('note').append(`The middle of your sleep comes ${Math.abs(gap)<.1?'right at':lasts(gap)+(gap>0?' after':' before')} the middle of the night outside. The ring is widest when your body is warmest.`);
}

/* the clock face */
function face(){
  const h=hour(),p=hot>=0?PAGES[hot]:null,t=clock(p?p.h():h),s=p?(typeof p.say==='function'?p.say():p.say):lineFor(h);
  if($('time').textContent!==t)$('time').textContent=t;if($('say').textContent!==s)$('say').textContent=s;
  $('time').setAttribute('aria-valuenow',h.toFixed(2));$('time').setAttribute('aria-valuetext',`${clock(h)}. ${lineFor(h)}`);
  $('tonow').hidden=scrub===null;S.hour=h;
  if(document.activeElement!==$('scrub')||scrub===null)$('scrub').value=Math.round(h*12)*5;
  $('scrubText').textContent=scrub===null?`${clock(h)}, now`:clock(h);
}
const setHour=h=>{scrub=h===null?null:wrap(h);face();if(view==='today'&&h===null)marks()};
$('scrub').oninput=e=>setHour(e.target.value/60);$('scrub').ondblclick=()=>setHour(null);
$('tonow').onclick=()=>setHour(null);
$('time').onkeydown=e=>{const d={ArrowRight:.25,ArrowUp:.25,ArrowLeft:-.25,ArrowDown:-.25,PageUp:1,PageDown:-1}[e.key];if(d){e.preventDefault();e.stopPropagation();setHour(hour()+d)}else if(e.key==='Escape'&&scrub!==null){e.stopPropagation();setHour(null)}};
/* drag the ring to move through the day */
let drag=false;const canvas=$('gl');canvas.style.touchAction='none';
const turns=()=>['clock','today','hours'].includes(view);
canvas.addEventListener('pointerdown',e=>{if(turns()){const h=Scene.hourAt(e.clientX,e.clientY);if(h!==null){drag=true;canvas.setPointerCapture(e.pointerId);setHour(h)}}});
canvas.addEventListener('pointermove',e=>{if(drag){const dx=e.clientX-Scene.now.cx,dy=Scene.now.cy-e.clientY;setHour(Math.atan2(dx,dy)/Math.PI*12+12)}else canvas.style.cursor=turns()&&Scene.hourAt(e.clientX,e.clientY)!==null?'grab':''});
for(const n of['pointerup','pointercancel'])canvas.addEventListener(n,()=>{drag=false});
setInterval(()=>{if(scrub===null)face()},5000);

/* ───────── Today ───────── */
function actions(){
  const w=you.wake,awake=24-body.sleep,after=h=>wrap(h-w),out=[];
  const dawn=between(w,sky.rise,sky.set)?w:sky.rise,first=after(dawn)<3?dawn:w;
  out.push({h:first,t:'Get outside for half an hour',d:'Morning light is the strongest way to keep your clock on time. Cloudy is fine.',hue:.86});
  if(awake>11)out.push({h:you.bed-9,t:'Last coffee',d:'A review of 24 studies puts the cut-off for one cup about 9 hours before bed.',hue:.95});
  const m0=body.peak-3,m1=body.peak+1;if(after(m0)<awake-2)out.push({h:m0,t:`Move, any time until ${at5(m1)}`,d:'Strength tends to peak in these hours.',hue:.66});
  out.push({h:you.bed-3,t:'Finish dinner and dim the lights',d:'Keep lamps low and warm from here. Late meals can push some of your body’s clocks later.',hue:.02});
  const ml=after(body.melatonin);if(ml<awake&&Math.abs(diff(body.melatonin,you.bed-3))>.3)out.push({h:body.melatonin,t:'Melatonin starts to rise',d:'Your brain is getting ready for night. Bright light now would delay it.',hue:.18});
  out.push({h:you.bed,t:'Go to bed',d:`That gives you ${lasts(body.sleep)} before you wake at ${clock(w)}.`,hue:.36});
  return out.map(a=>({...a,h:wrap(Math.round(wrap(a.h)*12)/12),k:0})).map(a=>({...a,k:after(a.h)})).sort((a,b)=>a.k-b.k);
}
let list=[];
function marks(){
  const n=wrap(nowHour()-you.wake),asleep=n>=24-body.sleep,next=asleep?0:list.findIndex(a=>a.k>n);
  S.marks=list.map((a,i)=>({h:a.h,hue:a.hue,on:i===next,past:!asleep&&a.k<=n}));
  [...$('plan').children].forEach((li,i)=>{li.className=i===next?'next':!asleep&&list[i].k<=n?'past':''});
  $('todayLead').textContent=asleep?`It’s your night. Your day starts at ${clock(you.wake)}.`:next<0?'That’s everything for today. Sleep well.':`It’s ${clock(nowHour())}. ${lineFor(nowHour())}`;
}
function drawPlan(){
  list=actions();$('plan').replaceChildren(...list.map(a=>{const li=document.createElement('li'),b=document.createElement('button'),[t,s,d]=['time','b','small'].map(n=>document.createElement(n));
    b.type='button';t.textContent=clock(a.h);s.textContent=a.t;d.textContent=a.d;b.append(t,s,d);b.onclick=()=>setHour(a.h);li.append(b);return li}));marks();
}

/* ───────── What if ───────── */
const what={kind:'late',bed:2,wake:10,light:60,to:null,dev:null,day:0};
const KINDS=[['late','sleep at 2 am'],['bright','use bright screens until bed'],['weekend','sleep late at weekends'],['night','work nights'],['fly','fly somewhere'],['calm','spend mornings outside']];
$('presets').innerHTML=KINDS.map(([k,t])=>`<button type="button" data-k="${k}" aria-pressed="false">${t}</button>`).join('');
$('presets').onclick=e=>{const k=e.target.dataset?.k;if(k)pick(k)};
$('fly').onchange=e=>{what.to=e.target.value;run(true)};
function pick(k){
  what.kind=k;Object.assign(what,{bed:you.bed,wake:you.wake,light:you.light});
  if(k==='late')Object.assign(what,{bed:2,wake:wrap(2+body.sleep)});if(k==='bright')what.light=250;if(k==='night')Object.assign(what,{bed:8.5,wake:16,light:250});if(k==='calm')what.light=10;
  run(true);
}
function run(play){
  const k=what.kind;if(!what.to||what.to===you.city)what.to=you.city==='London'?'New York':'London';
  $('fly').innerHTML=CITIES.filter(c=>c.name!==you.city).map(c=>`<option>${c.name}</option>`).join('');$('fly').value=what.to;
  $('flyRow').hidden=k!=='fly';[...$('presets').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===k));
  let A=body,B={...plan,bed:what.bed,wake:what.wake,evening:what.light};
  if(k==='calm')B.outdoor=90;
  what.zone=0;what.dest=null;
  if(k==='fly'){                                          // arrive on home time, then live on local time
    const c=cityOf(what.to),s=M.sun(c);let d=M.offset(c.tz)-M.offset(city.tz);if(d>12)d-=24;if(d<-12)d+=24;what.zone=d;what.dest=c;
    const sh=h=>wrap(h+d);A=M.settle({...plan,bed:sh(plan.bed),wake:sh(plan.wake),sun:{rise:sh(sky.rise),set:sh(sky.set)}});B={...B,sun:{rise:s.rise,set:s.set}};
  }
  // a new timetable is measured against where it needs the clock; the rest against where the clock is now
  what.adjust=k==='fly'||Math.abs(diff(B.bed,plan.bed))>.6||Math.abs(diff(B.wake,plan.wake))>.6;
  const free={...plan,bed:you.hasFree?you.freeBed:wrap(plan.bed+2.5),wake:you.hasFree?you.freeWake:wrap(plan.wake+2.5)};
  const goal=what.adjust?M.settle(B).low:A.low;
  what.B=B;what.goal=goal;what.dev=M.change(A,k==='weekend'?d=>d%7>4?free:plan:()=>B,goal);what.free=free;what.org=M.follow(what.dev);
  for(const[id,v]of[['wBed',B.bed<17?B.bed+24:B.bed],['wWake',B.wake]])$(id).value=v;$('wBedT').textContent=clock(B.bed);$('wWakeT').textContent=clock(B.wake);
  document.querySelectorAll('[name=wLight]').forEach(r=>r.checked=+r.value===B.evening);$('tune').hidden=k==='weekend';
  what.day=0;showDay();if(play&&!calm.matches)start();else if(play){what.day=2;showDay()}
}
function showDay(){
  if(!what.dev)return;const d=what.day,i=Math.min(13,Math.floor(d)),f=d-i,val=a=>a[i]+(a[i+1]-a[i])*f,day=Math.round(d),v=what.dev[day];
  S.organs=Object.fromEntries(Scene.KEYS.map(k=>[k,val(what.org[k])]));S.target=what.goal;S.low=wrap(what.goal+val(what.dev));
  const wk=what.kind==='weekend'&&day%7>4,B=wk?what.free:what.B;S.sleep=[B.bed,B.wake];S.sun=[B.sun.rise,B.sun.set];
  const done=what.dev.findIndex((x,n)=>what.dev.slice(n).every(y=>Math.abs(y)<1));
  $('dayR').value=day;const names=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  $('dayText').textContent=what.kind==='weekend'?`Week ${Math.floor(day/7)+1}, ${names[day%7]}`:day?`Day ${day}`:what.kind==='fly'?'The day you land':'The first day';
  let s;
  if(what.kind==='fly'&&day===0)s=!what.zone?`${what.dest.name} shares your time zone, so your clock has nothing to catch up on.`:`You land in ${what.dest.name}, ${lasts(what.zone)} ${what.zone<0?'behind':'ahead of'} ${you.city}. Your body is still on ${you.city} time.`;
  else if(what.adjust){
    s=Math.abs(v)<.5?`Your brain’s clock is ${Math.abs(v)<.15?'':'almost '}back in step with your day.`:`Your brain’s clock is running ${lasts(v)} ${v>0?'late':'early'} for this timetable.`;
    if(day<14&&Math.abs(v)>=1)s+=done>0?` The model expects it to settle by about day ${done}.`:' Two weeks isn’t enough for it to settle.';
  }else s=Math.abs(v)<.12?'Your brain’s clock is where it is today.':`Your brain’s clock has moved ${lasts(v)} ${v>0?'later':'earlier'}. ${v>0?'Falling asleep at your usual time gets harder.':'Falling asleep on time gets easier.'}`;
  if($('verdict').textContent!==s)$('verdict').textContent=s;
  const max=Math.max(3,...Object.values(what.org).flat().map(Math.abs));
  if(!$('rows').children.length)$('rows').innerHTML=['brain','eyes','heart','gut','muscle'].map(k=>`<div data-k="${k}"><b style="font-weight:400">${Scene.ORGANS[k].name}</b><i><u style="color:${Scene.css(Scene.ORGANS[k].hue)}"></u></i><span></span></div>`).join('');
  for(const r of $('rows').children){const q=what.org[r.dataset.k][day];r.querySelector('u').style.left=50+q/max*46+'%';r.lastChild.textContent=Math.abs(q)<.12?'in step':`${lasts(q)} ${q>0?'late':'early'}`}
}
let timer=null;
function start(){stop();what.day=0;$('play').textContent='Pause';let last=performance.now()+1100;const tick=t=>{const dt=Math.max(0,t-last)/1000;last=Math.max(last,t);what.day=Math.min(14,what.day+dt*1.15);showDay();if(what.day>=14)stop();else timer=requestAnimationFrame(tick)};timer=requestAnimationFrame(tick)}
function stop(){cancelAnimationFrame(timer);timer=null;$('play').textContent='Play two weeks'}
$('play').onclick=()=>timer?stop():start();
$('dayR').oninput=e=>{stop();what.day=+e.target.value;showDay()};
const tune=()=>{if(what.kind!=='fly'&&what.kind!=='calm')what.kind='own';what.bed=wrap(+$('wBed').value);what.wake=wrap(+$('wWake').value);run(false);what.day=1;showDay()};
$('wBed').oninput=$('wWake').oninput=()=>{stop();tune()};
for(const g of document.querySelectorAll('[data-seg]')){const n=g.dataset.seg;g.innerHTML=LIGHTS.map(([v,t])=>`<label><input type="radio" name="${n}" value="${v}">${t}</label>`).join('');
  g.onchange=e=>{if(n==='light'){you.light=+e.target.value;changed()}else{what.light=+e.target.value;stop();tune()}}}

/* ───────── Your hours ───────── */
$('city').innerHTML=CITIES.map(c=>`<option>${c.name}</option>`).join('');
function drawHours(){
  for(const k of['bed','wake','freeBed','freeWake'])if(document.activeElement!==$(k))$(k).value=clock(you[k]);
  $('hasFree').checked=you.hasFree;$('freeRow').hidden=!you.hasFree;$('city').value=you.city;document.querySelectorAll('[name=light]').forEach(r=>r.checked=+r.value===you.light);
  $('forget').hidden=!you.watch;
}
function changed(){save();work();note();drawHours();place();face()}
for(const k of['bed','wake','freeBed','freeWake'])$(k).onchange=e=>{const[h,m]=e.target.value.split(':').map(Number);if(!isFinite(h))return drawHours();
  // if the new time makes an impossible night (under 2 or over 16 hours), move the other end to keep the same length
  const off=k.startsWith('free'),B=off?'freeBed':'bed',K=off?'freeWake':'wake',len=wrap(you[K]-you[B]);you[k]=h+m/60;
  const now=wrap(you[K]-you[B]);if(now<2||now>16){if(k===B)you[K]=wrap(you[B]+len);else you[B]=wrap(you[K]-len)}changed()};
$('hasFree').onchange=e=>{you.hasFree=e.target.checked;changed()};$('city').onchange=e=>{you.city=e.target.value;changed()};
const watchHelp=$('watchText').textContent;
$('file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;e.target.value='';const say=t=>$('watchText').textContent=t;say('Reading your file…');
  try{let shown=0;const r=await Health.read(f,p=>{const q=Math.floor(p*100);if(q>shown){shown=q;say(`Reading your file… ${q}%`)}});
    you.watch={nights:r.nights,hr:r.hr,steps:r.steps};const q=h=>Math.round(h*12)/12%24,main=r.work||r.free;
    if(main){you.bed=q(main.bed);you.wake=q(main.wake)}
    if(r.work&&r.free){you.freeBed=q(r.free.bed);you.freeWake=q(r.free.wake);you.hasFree=Math.abs(diff(mid(r.free.bed,r.free.wake),mid(r.work.bed,r.work.wake)))>.25}
    changed();say(main?`Done. On weekdays you usually sleep from ${clock(you.bed)} to ${clock(you.wake)}. Your clock now uses that.`:'Done. There was no sleep in the last 30 days, so your hours are unchanged. Your heart rate and steps are on the Recovery and Movement pages.');
  }catch(x){say(x.message||'This file could not be read. Choose the export.zip from the Health app.')}
};
$('forget').onclick=()=>{you.watch=null;changed();$('watchText').textContent=watchHelp};

/* ───────── The five pages ───────── */
const part=(v,q)=>document.querySelector(`section[data-for="${v}"] ${q}`),lead=(v,t)=>part(v,'.lead').textContent=t,figs=v=>document.querySelectorAll(`section[data-for="${v}"]>figure`);
const night=()=>({a:you.bed,b:you.wake,color:COL.night,label:'Asleep'}),temp={at:h=>body.warmth(h),color:COL.line};
const MM='https://physionet.org/content/mmash/';
document.querySelectorAll('[data-people]').forEach(l=>{if(people){l.hidden=false;l.innerHTML=`22 people: <a href="${MM}">MMASH</a>, Rossi and colleagues, 2020`.replace('22',people.n)}});

let daylight={};
async function drawLight(){
  lead('light',`Get outside soon after ${at5(between(you.wake,sky.rise,sky.set)?you.wake:Math.abs(diff(sky.rise,you.wake))<3?sky.rise:you.wake)}. Light is the strongest signal your clock gets.`);
  const r=M.response(plan,body),max=Math.max(...r.map(Math.abs)),worst=r.indexOf(Math.min(...r));
  Chart.day(figs('light')[0],{title:'What an hour of bright light does to your clock',about:`Before bed it makes you later, most of all around ${clock(worst)}. Late in your night it makes you earlier. By day it changes little.`,start:12,height:180,min:-max,max,
    ends:['Earlier','Later'],bars:{at:h=>r[Math.floor(h)%24],up:COL.sun,down:COL.blue},spans:[{...night(),label:''}],read:h=>{const v=r[Math.floor(h)%24],a=Math.floor(h);return`An hour of bright light from ${clock(a)} moves your clock about ${Math.round(Math.abs(v))} minutes ${v>=0?'earlier':'later'}.`}});
  const name=city.name,show=(at,src,peak)=>{if(view!=='light'||city.name!==name)return;Chart.day(figs('light')[1],{title:`Daylight in ${name} today`,about:`Sunrise ${clock(sky.rise)}, sunset ${clock(sky.set)}. ${src}`,start:0,height:140,min:0,max:peak,series:[{at,color:COL.sun,area:true}],marks:[{h:you.wake,label:'You wake'}],
    read:h=>{const v=at(h);return`${clock(h)}: ${v<8?'dark':'about '+(Math.round(v*120/1000)*1000||500).toLocaleString('en')+' lux outside'}.`}})};
  const guess=h=>Math.max(0,sky.height(h))**1.15*950;show(guess,'Estimated for a clear sky.',Math.max(300,guess(sky.noon)*1.12));
  try{const k=name+new Date().toDateString();daylight[k]??=fetch(`https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&hourly=shortwave_radiation&forecast_days=1&timezone=${encodeURIComponent(city.tz)}`).then(q=>{if(!q.ok)throw 0;return q.json()}).then(j=>j.hourly.shortwave_radiation);
    const w=await daylight[k];show(h=>{const i=Math.floor(h),f=h-i;return(w[i]??0)*(1-f)+(w[(i+1)%24]??0)*f},'Forecast from Open-Meteo, clouds included.',Math.max(300,Math.max(...w)*1.12))}catch{}
}
function drawMeals(){
  const a=wrap(you.wake+.5),b=wrap(you.bed-3),[f,g]=figs('meals');
  lead('meals',`Try to keep meals between ${clock(a)} and ${clock(b)}, while your body is ready for food.`);
  Chart.day(f,{title:'Your eating window and your night',about:`${lasts(wrap(b-a))} for food, and at least 3 hours clear before bed.`,start:4,height:140,min:-.1,max:1.1,series:[temp],spans:[{a,b,color:COL.day,label:'Eat'},night()],ends:['Body temperature'],
    read:h=>`${clock(h)}: ${between(h,a,b)?'a good time to eat':between(h,you.bed,you.wake)?'you are asleep':'better to leave your gut to rest'}.`});
  if(people)Chart.day(g,{title:`When ${people.n} people ate`,about:'Share who ate during each hour of one recorded day.',start:4,height:120,min:0,max:Math.max(...people.eat)*1.1,bars:{at:h=>people.eat[Math.floor(h)%24],up:COL.sun},read:h=>`${clock(Math.floor(h))}: ${Math.round(people.eat[Math.floor(h)%24]*100)}% of them ate.`});else g.replaceChildren();
}
const both=(mine,key)=>{const s=[];if(mine)s.push({name:'You',at:h=>mine[Math.floor(h)%24],color:COL.line});if(people)s.push({name:`${people.n} people`,at:h=>people[key][Math.floor(h)%24],color:COL.sun,dash:'5 4'});return s};
const range=s=>s.flatMap(q=>Array.from({length:24},(_,h)=>q.at(h))).filter(v=>v!=null);
function drawMovement(){
  const a=wrap(body.peak-3),b=wrap(body.peak+1),[f,g]=figs('movement');
  lead('movement',`Your body should be readiest for hard effort from about ${at5(a)} to ${at5(b)}.`);
  Chart.day(f,{title:'Your body temperature through the day',about:`Warmest around ${at5(body.peak)}, coolest around ${at5(body.low)}.`,start:4,height:150,min:-.1,max:1.1,series:[temp],spans:[{a,b,color:COL.day,label:'Strong',low:true},night()],ends:['Warmest'],
    read:h=>`${clock(h)}: ${between(h,a,b)?'in your strongest hours':between(h,you.bed,you.wake)?'asleep':diff(h,body.peak)<0?'still warming up':'winding down'}.`});
  const s=both(you.watch?.steps,'steps');
  if(s.length)Chart.day(g,{title:'Steps by hour',about:you.watch?.steps?'Your average over the last 30 days of your export.':'Average across one recorded day.',start:4,height:140,min:0,max:Math.max(...range(s))*1.15,series:s,read:h=>clock(Math.floor(h))+': '+s.map(q=>`${q.name} ${Math.round(q.at(h)??0)} steps`).join(', ')+'.'});else g.replaceChildren();
}
function drawSleep(){
  const gap=wrap(you.bed-body.melatonin),f=figs('sleep')[0];
  lead('sleep',`Your melatonin starts to rise around ${at5(body.melatonin)}, ${lasts(gap)} before bed. ${gap<1.5?'Going to bed this early may mean lying awake for a while.':gap>4?'You may feel sleepy well before bedtime.':'That is a good match for your bedtime.'}`);
  Chart.day(f,{title:'Your night',about:`You are coolest around ${at5(body.low)}, about ${lasts(wrap(you.wake-body.low))} before you wake.`,start:15,height:170,min:-.1,max:1.1,series:[temp],spans:[night()],marks:[{h:body.melatonin,label:'Melatonin rises'}],ends:['','Body temperature'],
    read:h=>`${clock(h)}: ${between(h,you.bed,you.wake)?'asleep':between(h,body.melatonin,you.bed)?'melatonin is rising, keep lights low':'awake'}.`});
  const n=$('nights');n.replaceChildren();
  if(you.watch?.nights?.length){const t=document.createElement('p'),b=document.createElement('b');b.textContent='Your recent nights';t.append(b);n.append(t);
    for(const q of you.watch.nights){const r=document.createElement('div'),d=document.createElement('span'),i=document.createElement('i'),u=document.createElement('u'),s=document.createElement('span');
      d.textContent=new Date(q.date+'T00:00Z').toLocaleDateString('en',{day:'numeric',month:'short',timeZone:'UTC'});const x=v=>clamp((v-6)/18*100,0,100);u.style.left=x(q.bed)+'%';u.style.width=x(q.wake)-x(q.bed)+'%';i.append(u);s.textContent=`${clock(q.bed+12)}–${clock(q.wake+12)}`;r.append(d,i,s);n.append(r)}}
  const sj=you.hasFree?diff(mid(you.freeBed,you.freeWake),mid(you.bed,you.wake)):null;
  $('jetlag').textContent=sj===null?'If you sleep at different times on days off, add those in Your hours to see your social jet lag.':Math.abs(sj)<.25?'Your sleep keeps the same time all week, so you have almost no social jet lag.':`On days off, the middle of your sleep moves ${lasts(sj)} ${sj>0?'later':'earlier'}. This is called social jet lag: like crossing time zones every weekend without leaving home.`;
}
function drawRecovery(){
  const s=both(you.watch?.hr,'hr'),f=figs('recovery')[0];
  lead('recovery',`Your heart gets its deepest rest between ${clock(you.bed)} and ${clock(you.wake)}. You can give it a calmer rhythm right now, too.`);
  if(s.length){const v=range(s),lo=Math.min(...v),hi=Math.max(...v);Chart.day(f,{title:'Heart rate by hour',about:you.watch?.hr?'Your average over the last 30 days of your export.':'Average across one recorded day.',start:12,height:160,min:lo-4,max:hi+6,series:s,spans:[night()],ends:[`${Math.round(hi)} bpm`,`${Math.round(lo)} bpm`],
    read:h=>clock(Math.floor(h))+': '+s.filter(q=>q.at(h)!=null).map(q=>`${q.name} ${Math.round(q.at(h))} bpm`).join(', ')+'.'})}
  else{f.replaceChildren();f.className=''}
}
const breatheText=part('recovery','.breathe');let inhale=null;
setInterval(()=>{if(view!=='recovery')return;const b=S.inhale;if(b!==inhale){inhale=b;breatheText.textContent=b?'Breathe in':'Breathe out'}},80);

/* ───────── Sound: a slow chord and soft noise, made in the browser ───────── */
let audio=null;
$('sound').onclick=()=>{
  const on=$('sound').getAttribute('aria-pressed')!=='true';$('sound').setAttribute('aria-pressed',on);
  try{
    if(!audio){const A=new AudioContext(),out=A.createGain(),low=A.createBiquadFilter();out.gain.value=0;low.type='lowpass';low.frequency.value=620;low.connect(out);out.connect(A.destination);
      [110,164.81,220,277.18,329.63].forEach((f,i)=>{for(const d of[-3,3]){const o=A.createOscillator(),g=A.createGain(),l=A.createOscillator(),m=A.createGain();o.type=i?'sine':'triangle';o.frequency.value=f;o.detune.value=d;g.gain.value=.05;l.frequency.value=.03+i*.013;m.gain.value=.035;l.connect(m);m.connect(g.gain);o.connect(g);g.connect(low);o.start();l.start()}});
      const n=A.createBuffer(1,A.sampleRate*6,A.sampleRate),c=n.getChannelData(0);let b=0;for(let i=0;i<c.length;i++){b=(b+.02*(Math.random()*2-1))/1.02;c[i]=b*3*Math.min(1,i/8e3,(c.length-i)/8e3)}
      const s=A.createBufferSource(),g=A.createGain(),l=A.createOscillator(),m=A.createGain();s.buffer=n;s.loop=true;g.gain.value=.10;l.frequency.value=.1;m.gain.value=.05;l.connect(m);m.connect(g.gain);s.connect(g);g.connect(low);s.start();l.start();audio={A,out}}
    audio.A.resume();const g=audio.out.gain,t=audio.A.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(on?.5:0,t,on?1.6:.5);
  }catch{$('sound').setAttribute('aria-pressed',false)}
};

/* ───────── Getting around ───────── */
const to=v=>{location.hash=v==='home'?'':v};
let pull=0;addEventListener('wheel',e=>{if(!['home','clock'].includes(view))return;pull+=e.deltaY;if(Math.abs(pull)>60){if(pull>0&&view==='home')to('clock');if(pull<0&&view==='clock')to('home');pull=0}},{passive:true});
let ty=null;addEventListener('touchstart',e=>{ty=e.target.closest('input,button,a')||view==='clock'&&Scene.hourAt(e.touches[0].clientX,e.touches[0].clientY)!==null?null:e.touches[0].clientY},{passive:true});
addEventListener('touchend',e=>{if(ty===null)return;const d=ty-e.changedTouches[0].clientY;if(d>50&&view==='home')to('clock');if(d<-50&&view==='clock')to('home')},{passive:true});
addEventListener('keydown',e=>{
  if(e.target.closest('input,select,summary,.panel,[role=slider]')&&e.key!=='Escape')return;
  if(e.key==='Escape')to(view==='clock'||view==='home'?'home':'clock');
  if(e.key==='ArrowDown'&&view==='home'){e.preventDefault();to('clock')}
  if(e.key==='ArrowUp'&&view==='clock'){e.preventDefault();to('home')}
  if(e.key===' '&&!e.target.closest('a,button')&&(view==='home'||view==='clock')){e.preventDefault();to(view==='home'?'clock':'home')}
});
addEventListener('hashchange',go);
let sized=0;const fit=()=>{Scene.resize();place()};new ResizeObserver(()=>{if(sized++)fit()}).observe(document.documentElement);

work();note();go();document.fonts?.ready.then(fit);
}
