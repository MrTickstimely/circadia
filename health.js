/* Reads an Apple Health export (export.zip or export.xml) inside the browser. Nothing is uploaded.
   Keeps only averages from the last 30 days: usual sleep times, heart rate and steps by hour. */
{
async function stream(file){
  if(!/\.zip$/i.test(file.name))return{size:file.size,body:file.stream()};
  // find export.xml in the zip's directory, then unpack just that entry
  const tail=new DataView(await file.slice(Math.max(0,file.size-66000)).arrayBuffer());let e=tail.byteLength-22;
  while(e>=0&&tail.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw Error('This zip could not be read. Unzip it and choose export.xml instead.');
  const size=tail.getUint32(e+12,true),at=tail.getUint32(e+16,true),dir=new DataView(await file.slice(at,at+size).arrayBuffer()),txt=new TextDecoder();
  for(let i=0;i+46<=dir.byteLength&&dir.getUint32(i,true)===0x02014b50;){
    const method=dir.getUint16(i+10,true),packed=dir.getUint32(i+20,true),nl=dir.getUint16(i+28,true),xl=dir.getUint16(i+30,true),cl=dir.getUint16(i+32,true),pos=dir.getUint32(i+42,true);
    const name=txt.decode(new Uint8Array(dir.buffer,i+46,nl));
    if(/(^|\/)export\.xml$/i.test(name)){
      if(packed===0xffffffff||pos===0xffffffff)throw Error('This export is very large. Unzip it and choose export.xml instead.');
      const h=new DataView(await file.slice(pos,pos+30).arrayBuffer()),s=pos+30+h.getUint16(26,true)+h.getUint16(28,true),part=file.slice(s,s+packed);
      return{size:packed,body:part.stream(),unpack:method===8};
    }
    i+=46+nl+xl+cl;
  }
  throw Error('No export.xml inside this zip. In the Health app, use your profile picture, then Export All Health Data.');
}
const attr=(l,n)=>{const i=l.indexOf(' '+n+'="');if(i<0)return'';const s=i+n.length+3;return l.slice(s,l.indexOf('"',s))};
/* "2026-12-20 23:41:00 +0530" -> wall-clock milliseconds, so hours stay the hours the person lived */
const wall=s=>Date.UTC(+s.slice(0,4),s.slice(5,7)-1,+s.slice(8,10),+s.slice(11,13),+s.slice(14,16),+s.slice(17,19));
const H=36e5,D=24*H,median=a=>{a=a.slice().sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2};

async function read(file,progress=()=>{}){
  const src=await stream(file);let seen=0;
  let body=src.body.pipeThrough(new TransformStream({transform(c,k){seen+=c.length;progress(Math.min(1,seen/src.size));k.enqueue(c)}}));
  if(src.unpack)body=body.pipeThrough(new DecompressionStream('deflate-raw'));
  const reader=body.pipeThrough(new TextDecoderStream()).getReader();
  let rest='',end=null,sleep=[],bed=[],hr=[],steps=[];
  const line=l=>{
    if(end===null&&l.includes('<ExportDate')){end=wall(attr(l,'value'));return}
    const kind=l.includes('"HKCategoryTypeIdentifierSleepAnalysis"')?0:l.includes('"HKQuantityTypeIdentifierHeartRate"')?1:l.includes('"HKQuantityTypeIdentifierStepCount"')?2:-1;
    if(kind<0)return;
    const a=wall(attr(l,'startDate')),b=wall(attr(l,'endDate'));if(!(b>=a)||(end&&a<end-30*D))return;
    if(kind===0){const v=attr(l,'value');if(v.includes('Asleep'))sleep.push([a,b]);else if(v.includes('InBed'))bed.push([a,b])}
    else{const v=parseFloat(attr(l,'value'));if(isFinite(v))(kind===1?hr:steps).push([a,v,attr(l,'sourceName')])}
  };
  for(;;){const{done,value}=await reader.read();if(done)break;rest+=value;const p=rest.split('\n');rest=p.pop();for(const l of p)line(l)}
  line(rest);
  // nights: join pieces of sleep less than two hours apart, keep the longest stretch in each noon-to-noon day
  let parts=(sleep.length?sleep:bed).sort((x,y)=>x[0]-y[0]),runs=[];
  for(const[a,b]of parts){const l=runs[runs.length-1];if(l&&a-l[1]<2*H)l[1]=Math.max(l[1],b);else runs.push([a,b])}
  const nights={};for(const r of runs){if(r[1]-r[0]<2.5*H)continue;const k=Math.floor(((r[0]+r[1])/2-12*H)/D);if(!nights[k]||r[1]-r[0]>nights[k][1]-nights[k][0])nights[k]=r}
  const list=Object.entries(nights).map(([k,[a,b]])=>{const noon=k*D+12*H;return{day:new Date(b).getUTCDay(),date:new Date(b).toISOString().slice(0,10),bed:(a-noon)/H,wake:(b-noon)/H}});   // hours since noon
  const sum=f=>{const q=list.filter(f);return q.length>1?{bed:(median(q.map(n=>n.bed))+12)%24,wake:(median(q.map(n=>n.wake))+12)%24,n:q.length}:null};
  const hours=(rows,perDay)=>{if(!rows.length)return null;const t=Array(24).fill(0),c=Array(24).fill(0),days=new Set;for(const[a,v]of rows){const h=new Date(a).getUTCHours();t[h]+=v;c[h]++;days.add(Math.floor(a/D))}return t.map((v,h)=>perDay?Math.round(v/days.size):c[h]?Math.round(v/c[h]*10)/10:null)};
  // the phone and the watch both count steps: use whichever recorded more, so they are not added together
  const by={};for(const r of steps)(by[r[2]]??=[]).push(r);const best=Object.values(by).sort((x,y)=>y.reduce((s,r)=>s+r[1],0)-x.reduce((s,r)=>s+r[1],0))[0]||[];
  if(!list.length&&!hr.length&&!steps.length)throw Error('No sleep, heart rate or steps from the last 30 days were found in this file.');
  return{work:sum(n=>n.day>0&&n.day<6),free:sum(n=>n.day===0||n.day===6),nights:list.slice(-14),hr:hours(hr),steps:hours(best,true)};
}
window.Health={read};
}
