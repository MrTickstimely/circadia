/* One small chart: a 24-hour day, with a line, an area or bars, shaded spans and marks. */
{
const NS='http://www.w3.org/2000/svg', wrap=h=>((h%24)+24)%24, clock=h=>{const m=Math.round(wrap(h)*60)%1440;return String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const el=(n,a,p,t)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);if(t!==undefined)e.textContent=t;p&&p.append(e);return e};
/* o: {title,about,start,height,series:[{name,at:h=>v|null,color,area,dash}],bars:{at,up,down},spans:[{a,b,color,label,low}],marks:[{h,label}],min,max,ends:[top,bottom],read:h=>text} */
function day(host,o){
  host.replaceChildren();host.className='chart';
  const cap=document.createElement('figcaption'),b=document.createElement('b'),read=document.createElement('span');b.textContent=o.title;read.textContent=o.about;cap.append(b,read);
  const svg=el('svg',{role:'img','aria-label':o.title+'. '+o.about});host.append(cap);
  if((o.series||[]).length>1){const key=document.createElement('p');key.className='key';for(const s of o.series){const i=document.createElement('i'),t=document.createElement('span');i.style.borderTop=`2px ${s.dash?'dashed':'solid'} ${s.color}`;t.textContent=s.name;key.append(i,t)}host.append(key)}
  host.append(svg);
  const start=o.start??0,H=o.height||150,T=o.marks?.length?34:18,B=22;
  const draw=()=>{
    const W=svg.clientWidth;if(!W)return;svg.replaceChildren();svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.style.height=H+'px';
    const x=h=>wrap(h-start)/24*W,X=u=>u/24*W,y=v=>T+(1-(v-o.min)/(o.max-o.min))*(H-T-B),base=y(Math.max(o.min,Math.min(o.max,0)));
    for(const s of o.spans||[]){const a=wrap(s.a-start),len=wrap(s.b-s.a);
      for(const[p,q]of a+len>24?[[a,24],[0,a+len-24]]:[[a,a+len]])el('rect',{x:X(p),y:T,width:Math.max(0,X(q-p)),height:H-T-B,fill:s.color},svg);
      if(s.label){const wide=a+len>24&&24-a<a+len-24?[0,a+len-24]:[a,Math.min(24,a+len)];el('text',{x:X(wide[0])+7,y:s.low?H-B-9:T+16,class:'in'},svg,s.label)}}
    el('line',{x1:0,x2:W,y1:o.bars?base:H-B,y2:o.bars?base:H-B,class:'axis'},svg);
    for(let i=0;i<=24;i+=6)el('text',{x:Math.min(W,Math.max(0,X(i))),y:H-5,class:'tick','text-anchor':i===0?'start':i===24?'end':'middle'},svg,clock(start+i));
    if(o.ends){el('text',{x:W,y:T-5,class:'tick','text-anchor':'end'},svg,o.ends[0]);if(o.ends[1])el('text',{x:W,y:H-B-5,class:'tick','text-anchor':'end'},svg,o.ends[1])}
    if(o.bars){const w=W/24-2;for(let i=0;i<24;i++){const h=wrap(start+i),v=o.bars.at(h);if(v==null)continue;const p=y(v),up=v>=0;el('rect',{x:X(i)+1,y:up?p:base,width:w,height:Math.max(1,Math.abs(p-base)),rx:Math.min(3,w/2),fill:up?o.bars.up:o.bars.down},svg)}}
    for(const s of o.series||[]){let d='',pen=false;for(let i=0;i<=96;i++){const v=s.at(wrap(start+i/4-(i===96?.001:0)));if(v==null){pen=false;continue}const px=X(i/4),py=y(v);d+=(pen?'L':'M')+px.toFixed(1)+' '+py.toFixed(1);pen=true}
      if(s.area)el('path',{d:d+`L${W} ${H-B}L0 ${H-B}Z`,fill:s.color,opacity:.18},svg);
      el('path',{d,fill:'none',stroke:s.color,'stroke-width':2,'stroke-linejoin':'round','stroke-dasharray':s.dash||'none'},svg);}
    (o.marks||[]).forEach(m=>{const p=x(m.h),r=p>W*.72;el('line',{x1:p,x2:p,y1:T-6,y2:H-B,class:'mark'},svg);el('text',{x:p+(r?-1:1)*2,y:T-12,class:'in','text-anchor':r?'end':'start'},svg,m.label)});
    const hair=el('line',{y1:T,y2:H-B,class:'hair',visibility:'hidden'},svg),hit=el('rect',{x:0,y:0,width:W,height:H,fill:'transparent'},svg);
    if(o.read){hit.onpointermove=e=>{const u=Math.min(23.99,Math.max(0,(e.clientX-svg.getBoundingClientRect().left)/W*24));hair.setAttribute('x1',X(u));hair.setAttribute('x2',X(u));hair.setAttribute('visibility','visible');read.textContent=o.read(wrap(start+u))};
      hit.onpointerleave=()=>{hair.setAttribute('visibility','hidden');read.textContent=o.about}}
  };
  host._ro?.disconnect();host._ro=new ResizeObserver(draw);host._ro.observe(svg);
}
window.Chart={day,clock};
}
