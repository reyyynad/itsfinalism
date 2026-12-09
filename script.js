// itsfinalism: the whole game (page logic, characters, saving)
{
const API='/api/group';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const parse=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
let TODAY=ymd(new Date());
const shiftDay=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return ymd(d)};
const nice=(s,o={weekday:'short',day:'numeric',month:'short'})=>parse(s).toLocaleDateString(undefined,o);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

const SKIN=['#f8dcc0','#eebd93','#d39a6a','#a8704a','#7c4c2c','#5a3620'];
const HAIRC=['#2a1d17','#5a3a22','#a0662e','#e2b765','#c2452d','#8c8f99','#2f4fa8','#e79ac0','#f4f1e8','#2e9e6a'];
const SHIRT=['#e0392d','#2f5fd0','#2e9e6a','#f2b632','#8a5cd6','#ef7fb0','#22262e','#f4f1e8','#29a3b8','#ff8a3d'];
const HAIRS=[['short','Short'],['long','Long'],['bun','Bun'],['curly','Curly'],['hijab','Hijab'],['none','None']];
const FACES=[['smile','Smile'],['grin','Grin'],['focused','Focused'],['wow','Wow']];
const ACCS=[['glasses','Glasses'],['headphones','Headphones'],['cap','Cap']];
// Older characters saved one 'extra' or a 'cap' hairstyle; turn them into the new on/off accessories.
function norm(a){a={...(a||{})};if(a.hair==='cap'){a.hair='short';a.cap=true}if(a.extra==='glasses')a.glasses=true;if(a.extra==='headphones')a.headphones=true;delete a.extra;if(a.hair==='hijab')a.cap=false;return a}
const NOTE=['#fff3a8','#ffd6e0','#cfe8ff','#d6f5c9','#ffe0b8','#e6dcff'];

/* ---------- character drawing ---------- */
function avatar(a,crown){
  a=norm(a);const sk=SKIN[a.skin|0]||SKIN[0],hc=HAIRC[a.hc|0]||HAIRC[0],sh=SHIRT[a.shirt|0]||SHIRT[0],h=a.hair||'short';
  const L='stroke="#22262e" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';
  const top=`<path d="M28 40Q28 18 50 18Q72 18 72 40Q65 28 50 29Q35 28 28 40Z" fill="${hc}" ${L}/>`;
  let under='',back='',front='';
  if(h==='short')front=top;
  if(h==='long'){
    under=`<path d="M27 42Q23 14 50 14Q77 14 73 42L78 74Q71 81 62 77L38 77Q29 81 22 74Z" fill="${hc}" ${L}/>`;
    front=`<path d="M27.5 44Q26 17 50 17Q74 17 72.5 44Q68 31 58 27Q50 35 39 31Q31 34 27.5 44Z" fill="${hc}" ${L}/>`
      +`<path d="M28.5 40Q23 60 30 80Q36 80 37.5 74Q32 58 33.5 47Z" fill="${hc}" ${L}/>`
      +`<path d="M71.5 40Q77 60 70 80Q64 80 62.5 74Q68 58 66.5 47Z" fill="${hc}" ${L}/>`;
  }
  if(h==='bun')front=`<circle cx="50" cy="14" r="8" fill="${hc}" ${L}/>`+top;
  if(h==='curly'){
    back=[[27,49],[24,37],[29,25],[38,17],[50,13],[62,17],[71,25],[76,37],[73,49]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="9.5" fill="${hc}" ${L}/>`).join('');
    front=`<path d="M29 37Q28 18 50 17Q72 18 71 37Q68 31 64 34Q61 27 56 31Q52 25 47 30Q42 26 39 32Q34 29 29 37Z" fill="${hc}" ${L}/>`;
  }
  if(h==='hijab'){
    back=`<path d="M26 44Q25 14 50 14Q75 14 74 44L74 62Q81 74 72 85Q50 93 28 85Q19 74 26 62Z" fill="${hc}" ${L}/><path d="M37 81Q50 87 63 81" fill="none" ${L}/>`;
    front=`<path fill-rule="evenodd" d="M27.5 42a22.5 22.5 0 1 0 45 0a22.5 22.5 0 1 0 -45 0ZM33 45a17 19 0 1 0 34 0a17 19 0 1 0 -34 0Z" fill="${hc}" ${L}/>`;
  }
  if(a.cap)front+=`<path d="M27 37Q27 15 50 15Q73 15 73 37Z" fill="${sh}" ${L}/><path d="M50 22v-7" fill="none" ${L}/><path d="M62 35Q80 32 88 38Q76 42 62 39Z" fill="${sh}" ${L}/>`;
  const mouth={smile:`<path d="M43 52Q50 58 57 52" fill="none" ${L}/>`,grin:`<path d="M42 51Q50 62 58 51Z" fill="#fff" ${L}/>`,focused:`<path d="M45 54L55 54" ${L}/>`,wow:`<ellipse cx="50" cy="54" rx="3" ry="3.8" fill="#22262e"/>`}[a.face||'smile']||'';
  let extra='';
  if(a.glasses)extra+=`<g fill="rgba(255,255,255,.25)" ${L}><circle cx="41" cy="44" r="6.5"/><circle cx="59" cy="44" r="6.5"/><path d="M47.5 44h5"/></g>`;
  if(a.headphones)extra+=`<path d="M24 44Q24 8 50 8Q76 8 76 44" fill="none" stroke="#22262e" stroke-width="4.5" stroke-linecap="round"/><rect x="18" y="37" width="10" height="16" rx="4" fill="${sh}" ${L}/><rect x="72" y="37" width="10" height="16" rx="4" fill="${sh}" ${L}/>`;
  const cr=crown?`<path class="crown" d="M34 14L37 0L44 8L50 -3L56 8L63 0L66 14Z" fill="#f2b632" ${L}/>`:'';
  return `<svg class="av" viewBox="0 -5 100 105" aria-hidden="true">${under}
<path d="M16 102Q18 70 50 67Q82 70 84 102Z" fill="${sh}" ${L}/>${back}
${h==='hijab'?'':`<path d="M44 62v8h12v-8" fill="${sk}" ${L}/>`}
<circle cx="50" cy="42" r="22" fill="${sk}" ${L}/>${front}
<circle cx="38" cy="51" r="3.5" fill="#ef8a8a" opacity=".45"/><circle cx="62" cy="51" r="3.5" fill="#ef8a8a" opacity=".45"/>
<circle cx="42" cy="44" r="2.6" fill="#22262e"/><circle cx="58" cy="44" r="2.6" fill="#22262e"/>${mouth}${extra}${cr}</svg>`;
}
const head=(a,crown)=>`<div class="h">${avatar(a,crown)}</div>`;

/* ---------- which page? ---------- */
const m=location.pathname.match(/^\/g\/([a-z0-9]{6,12})\/?$/i);
const CODE=(m?m[1]:new URLSearchParams(location.search).get('g')||'').toLowerCase();
const codeOk=/^[a-z0-9]{6,12}$/.test(CODE);
const groupUrl=c=>location.origin+'/g/'+c;

/* ---------- landing ---------- */
function showLanding(msg){
  $('#landing').hidden=false;$('#app').hidden=true;
  $('#crowd').innerHTML=[{skin:2,hair:'curly',hc:0,shirt:1,face:'grin'},{skin:0,hair:'long',hc:0,shirt:3,face:'smile',extra:'glasses'},{skin:3,hair:'long',hc:1,shirt:2,face:'focused',extra:'headphones'}].map((a,i)=>head(a,i===1)).join('');
  const rec=ls.get('fs-groups',[]);
  $('#recentWrap').hidden=!rec.length;
  $('#recent').innerHTML=rec.map(g=>`<li><a class="btn" href="/g/${esc(g.code)}">${esc(g.name)}</a></li>`).join('');
  $('#lstatus').textContent=msg||'';
}
function remember(code,name){const r=ls.get('fs-groups',[]).filter(g=>g.code!==code);r.unshift({code,name});ls.set('fs-groups',r.slice(0,8))}
$('#fCreate').addEventListener('submit',async e=>{
  e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;btn.textContent='Creating…';
  try{
    const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'create',name:e.target.n.value})});
    const j=await r.json();if(!r.ok)throw new Error(j.error||'Could not create the group');
    remember(j.code,j.name);location.href='/g/'+j.code;
  }catch(err){$('#lstatus').textContent=err.message||'Could not create the group. Try again.';btn.disabled=false;btn.textContent='Create group link'}
});
$('#fJoin').addEventListener('submit',e=>{
  e.preventDefault();const v=e.target.c.value.trim();const mm=v.match(/([a-z0-9]{6,12})\/?$/i);
  if(mm)location.href='/g/'+mm[1].toLowerCase();else $('#lstatus').textContent='That doesn’t look like a group link or code.';
});

/* ---------- group data ---------- */
const S={students:[],todos:[],crowns:[]};let meta=null,me=null,pending=0,lastJson='';
const status=$('#status');
const byId=id=>S.students.find(s=>s.id===id);
const setMe=id=>{me=id;ls.set('fs-me-'+CODE,id)};

let ver='';
async function load(){
  if(pending)return;
  try{
    const r=await fetch(API+'?code='+encodeURIComponent(CODE)+'&v='+encodeURIComponent(ver),{cache:'no-store'});
    if(r.status===404){showLanding('That group link doesn’t exist. Check the link, or start a new group.');stopPoll();return}
    const j=await r.json();if(!r.ok)throw new Error(j.error);
    if(pending)return;
    status.textContent='';
    if(j.same)return;
    ver=j.v||'';delete j.v;
    const s=JSON.stringify(j);
    status.textContent='';
    if(s===lastJson)return;lastJson=s;
    meta=j.meta;S.students=j.students||[];S.todos=j.todos||[];S.crowns=j.crowns||[];
    $('#gname').textContent=meta.name;document.title=meta.name+' · itsfinalism';remember(CODE,meta.name);
    if(me&&!byId(me))me=null;
    render();
  }catch(err){status.textContent=(err&&err.message)||'Can’t reach the server right now — retrying…'}
}
let pollT=null;
function startPoll(){stopPoll();pollT=setInterval(()=>{if(!document.hidden)tickDay(),load()},15000)}
function stopPoll(){clearInterval(pollT)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&codeOk){tickDay();load()}});
function tickDay(){const t=ymd(new Date());if(t!==TODAY){if(bd===TODAY)bd=t;TODAY=t;render()}}

async function send(body){
  pending++;
  try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:CODE,...body})});
    if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error(j.error||'')}
  }catch(err){status.textContent='Didn’t save'+(err.message?': '+err.message:'')+'. Check your connection and try again.';lastJson='';ver=''}
  finally{pending--;if(!pending)setTimeout(load,300)}
}
function save(col,obj){const i=S[col].findIndex(x=>x.id===obj.id);i<0?S[col].push(obj):S[col][i]=obj;render();return send({col,op:'set',item:obj})}
function del(col,id){S[col]=S[col].filter(x=>x.id!==id);render();return send({col,op:'del',id})}

/* ---------- scoring ---------- */
function standings(d){
  return S.students.map(s=>{const t=S.todos.filter(x=>x.sid===s.id&&x.date===d&&!x.movedTo),dn=t.filter(x=>x.done);
    return{s,t,total:t.length,done:dn.length,last:dn.length?Math.max(...dn.map(x=>x.doneAt||0)):Infinity}})
  .sort((a,b)=>b.done-a.done||(b.total?b.done/b.total:0)-(a.total?a.done/a.total:0)||a.last-b.last||String(a.s.name).localeCompare(b.s.name));
}
function winnerOf(d){
  const c=S.crowns.find(c=>c.date===d);
  if(c&&byId(c.sid))return{sid:c.sid,done:c.done,total:c.total,crowned:true};
  const st=standings(d);if(!st.length||!st[0].done)return null;
  return{sid:st[0].s.id,done:st[0].done,total:st[0].total,crowned:false};
}
function wins(){
  const dates=[...new Set([...S.todos.map(t=>t.date),...S.crowns.map(c=>c.date)])].sort().reverse();
  const tally={},list=[];
  dates.forEach(d=>{const w=winnerOf(d);if(w&&(w.crowned||d<TODAY)&&byId(w.sid)){tally[w.sid]=(tally[w.sid]||0)+1;list.push({d,s:byId(w.sid),n:w.done})}});
  return{tally,list};
}

/* ---------- render ---------- */
let calM=new Date();calM.setDate(1);
let bd=TODAY;
function render(){if(!meta)return;renderMe();renderToday();renderCal();renderNext();renderBoard();renderFame();if($('#dDay').open&&!$('#day').contains(document.activeElement))drawDay()}
function renderToday(){
  const el=$('#todayBan');if(!S.students.length){el.innerHTML='';return}
  const t=examsAll().filter(e=>e.d===TODAY);
  if(!t.length){el.innerHTML=`<div class="ban sk"><div class="txt"><h3>No one has a final today</h3><p>A free day: get ahead on your list and go for the crown.</p></div></div>`;return}
  const ppl=[...new Map(t.map(e=>[e.s.id,e.s])).values()],nm=ppl.map(s=>esc(s.name));
  const join=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
  const title=ppl.length===1?`${nm[0]} has a final today!`:`${join(nm)} have finals today!`;
  const det=ppl.map(s=>`<b>${esc(s.name)}</b>: ${join(t.filter(e=>e.s.id===s.id).map(e=>esc(e.c)+(e.t?' at '+esc(e.t):'')))}`).join(' · ');
  el.innerHTML=`<div class="ban luck sk"><div class="heads">${ppl.map(s=>head(s.av)).join('')}</div><div class="txt"><h3>${title}</h3><p>${det}</p><div class="gl">Good luck, ${join(nm)}!</div></div></div>`;
}
let dayK=null,backToDay=null,moveId=null;
function openMove(t){
  moveId=t.id;const base=t.date>TODAY?t.date:TODAY;
  const q=[[shiftDay(t.date,1),'Next day'],[shiftDay(t.date,2),'In 2 days'],[shiftDay(t.date,7),'Next week']].filter(([d])=>d>=TODAY);
  $('#mvText').textContent=t.text;$('#mvFrom').textContent=nice(t.date);
  $('#mvQuick').innerHTML=q.map(([d,l])=>`<button type="button" class="opt" data-act="mvquick" data-d="${d}">${l} <small>· ${esc(nice(d,{weekday:'short',day:'numeric'}))}</small></button>`).join('');
  $('#mvD').value=shiftDay(base,1);$('#mvD').min=TODAY;$('#mvErr').textContent='';$('#dMove').showModal();
}
function doMove(id,d){
  const t=S.todos.find(x=>x.id===id);if(!t||!d)return;
  if(d===t.date){$('#mvErr').textContent='That’s the same day — pick another one.';return}
  const nid=uid();
  save('todos',{id:nid,sid:t.sid,date:d,text:t.text,done:false,doneAt:0,at:Date.now(),movedFrom:t.date});
  save('todos',{...t,movedTo:d,movedId:nid});
  $('#dMove').close();toast('Moved to '+nice(d)+'. It stays on '+nice(t.date)+' as delayed.');
}
let toastT=null;function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,3200)}
function openDay(k){dayK=k;drawDay();$('#dDay').showModal();const i=$('#day input[name=c]');if(i)i.focus();else{const b=$('#day [data-act=newfromday]');b&&b.focus()}}
function drawDay(){
  const k=dayK,list=examsAll().filter(e=>e.d===k),mine=byId(me);
  $('#day').innerHTML=`<h2>${esc(nice(k,{weekday:'long',day:'numeric',month:'long'}))}</h2>
${list.length?`<div class="dayppl">${list.map(e=>`<div class="dp sk">${head(e.s.av)}<b>${esc(e.s.name)}</b><span>${esc(e.c)}${e.t?' · '+esc(e.t):''}</span>${e.s.id===me?`<button type="button" class="linkish" data-act="daydel" data-id="${esc(e.id)}">Remove</button>`:''}</div>`).join('')}</div>`:'<p class="empty">No one has a final on this day yet.</p>'}
${mine?`<form class="dayform" data-form="dayex"><h3>${list.some(e=>e.s.id===me)?'Add another final':'I have a final this day'}</h3><div class="exadd"><label><span>Final name</span><input name="c" placeholder="e.g. ICS 474" maxlength="40" required autocomplete="off"></label><label><span>Time (optional)</span><input name="t" type="time"></label><button class="btn hot">Add</button></div></form>`
:`<p>Make your character first, then tap a day to add your finals.</p><button type="button" class="btn hot" data-act="newfromday">Make your character</button>`}
<div class="foot"><span></span><button type="button" class="btn" data-act="close">Close</button></div>`;
}

function renderMe(){
  const s=byId(me);
  $('#me').innerHTML=s
    ?`<div class="me sk"><div class="head">${avatar(s.av)}</div><div><b>${esc(s.name)}</b><button class="linkish" data-act="edit">Edit me</button><button class="linkish" data-act="who">Switch</button></div></div>`
    :`<div style="display:flex;gap:10px;flex-wrap:wrap">${S.students.length?'<button class="btn" data-act="who">I’m already in</button>':''}<button class="btn hot" data-act="new">Make your character</button></div>`;
}
function examsAll(){
  const out=[];S.students.forEach(s=>(s.exams||[]).forEach(e=>{if(e&&e.d)out.push({s,id:e.id,c:e.c||'Exam',d:e.d,t:e.t||''})}));
  return out.sort((a,b)=>(a.d+a.t).localeCompare(b.d+b.t));
}
function renderCal(){
  $('#mname').textContent=calM.toLocaleDateString(undefined,{month:'long',year:'numeric'});
  const ex=examsAll(),start=new Date(calM);start.setDate(1-calM.getDay());
  let h=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>`<div class="dow">${d}</div>`).join('');
  for(let i=0;i<42;i++){
    const d=new Date(start);d.setDate(start.getDate()+i);const k=ymd(d);
    if(i===35&&d.getMonth()!==calM.getMonth())break;
    const list=ex.filter(e=>e.d===k);
    h+=`<button type="button" class="cell${d.getMonth()!==calM.getMonth()?' out':''}${k===TODAY?' today':''}" data-act="day" data-d="${k}" aria-label="${esc(nice(k))}${list.length?', '+list.length+' final'+(list.length>1?'s':''):''}"><span class="dn">${d.getDate()}</span>${list.map(e=>`<span class="chip" title="${esc(e.s.name)}: ${esc(e.c)}${e.t?' · '+esc(e.t):''}">${head(e.s.av)}<b>${esc(e.c)}</b></span>`).join('')}</button>`;
  }
  $('#cal').innerHTML=h;
}
function renderNext(){
  const up=examsAll().filter(e=>e.d>=TODAY).slice(0,8);
  $('#next').innerHTML=up.length?up.map(e=>{
    const n=Math.round((parse(e.d)-parse(TODAY))/864e5),w=n===0?'today':n===1?'tomorrow':`in ${n} days`;
    return `<div class="ex">${head(e.s.av)}<div><b>${esc(e.c)}</b><small>${esc(e.s.name)} · ${esc(nice(e.d))}${e.t?' · '+esc(e.t):''}</small></div><span class="when">${w}</span></div>`;
  }).join(''):`<p class="empty">${S.students.length?'No upcoming finals yet. Tap a day on the calendar to add yours.':'Make your character, then add your exam days — they show up on the calendar with your face.'}</p>`;
}
const tick=on=>'<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M7 9Q20 6 33 8Q35 20 32 33Q19 35 8 32Q5 20 7 9Z"/>'+(on?'<path d="M11 21L18 28L36 4" stroke="#e0392d" stroke-width="4"/>':'')+'</svg>';
const rot=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))|0;return((h%5)-2)*0.6};

function renderBoard(){
  const inp=document.querySelector('[data-form=todo] input'),keep=inp?inp.value:'',foc=inp&&document.activeElement===inp;
  $('#dlabel').textContent=bd===TODAY?'Today · '+nice(bd,{day:'numeric',month:'short'}):nice(bd);
  const st=standings(bd),w=winnerOf(bd),ws=w&&byId(w.sid),over=w&&(w.crowned||bd<TODAY),{tally}=wins();
  let lead='';
  if(S.students.length){
    if(ws&&over)lead=`<div class="lead sk">${head(ws.av,true)}<div class="txt"><div class="k">Winner of ${esc(nice(bd))}</div><h3>${esc(ws.name)} takes the crown</h3><div>${w.done} of ${w.total} tasks done</div></div></div>`;
    else if(ws)lead=`<div class="lead sk">${head(ws.av,true)}<div class="txt"><div class="k">Leading right now</div><h3>${esc(ws.name)}</h3><div>${w.done} of ${w.total} tasks done. Most checks wins, then highest %, then whoever finished first.</div></div><button class="btn hot" data-act="crown">End session &amp; crown winner</button></div>`;
    else lead=`<div class="lead sk"><div class="txt"><div class="k">${esc(nice(bd))}</div><h3>No checks yet</h3><div>Write your to-dos, then tick them off. The first check takes the lead, and every day ends with a winner.</div></div></div>`;
  }
  $('#lead').innerHTML=lead;
  if(!S.students.length){$('#cols').innerHTML=`<div class="cta sk"><h3 style="font-size:36px">The board is empty</h3><p>Each of you makes a character, then pins today’s to-dos here as sticky notes.</p><button class="btn hot" data-act="new">Make your character</button></div>`;return}
  const order=[...st].sort((a,b)=>(b.s.id===me)-(a.s.id===me));
  $('#cols').innerHTML=order.map(r=>{
    const s=r.s,mine=s.id===me,ci=Math.max(0,S.students.indexOf(s))%NOTE.length,pct=r.total?Math.round(r.done/r.total*100):0;
    const all=S.todos.filter(t=>t.sid===s.id),allDone=all.filter(t=>t.done&&!t.movedTo).length,wn=tally[s.id]||0;
    const from=t=>t.movedFrom?`<small class="tag">delayed from ${esc(nice(t.movedFrom,{weekday:'short',day:'numeric',month:'short'}))}</small>`:'';
    const txt=t=>mine&&!t.done?`<button type="button" class="ntext" data-act="move" data-id="${esc(t.id)}" title="Tap to move to another day">${esc(t.text)}${from(t)}</button>`:`<span>${esc(t.text)}${from(t)}</span>`;
    const notes=r.t.sort((a,b)=>(a.at||0)-(b.at||0)).map(t=>`<div class="note${t.done?' done':''}" style="--c:${NOTE[ci]};--r:${rot(t.id)}deg"><button class="ck" data-act="tog" data-id="${esc(t.id)}"${mine?'':' disabled'} aria-label="${t.done?'Mark not done':'Mark done'}">${tick(t.done)}</button>${txt(t)}${mine?`<button class="x" data-act="deltodo" data-id="${esc(t.id)}" aria-label="Delete to-do">×</button>`:''}</div>`).join('');
    const ghosts=S.todos.filter(x=>x.sid===s.id&&x.date===bd&&x.movedTo).sort((a,b)=>(a.at||0)-(b.at||0)).map(t=>{
      const copy=S.todos.find(x=>x.id===t.movedId),canUndo=mine&&copy&&!copy.done&&!copy.movedTo;
      return `<div class="note ghost"><span class="gtxt"><span class="gt">${esc(t.text)}</span><small class="mv">delayed → moved to ${esc(nice(t.movedTo))}</small></span>${canUndo?`<button type="button" class="linkish" data-act="unmove" data-id="${esc(t.id)}">Undo</button>`:''}${mine?`<button class="x" data-act="deltodo" data-id="${esc(t.id)}" aria-label="Remove moved note">×</button>`:''}</div>`}).join('');
    return `<section class="col sk"><header>${head(s.av,w&&w.sid===s.id)}<div style="flex:1"><h3>${esc(s.name)}${mine?' <small>(you)</small>':''}</h3><div class="meter"><i style="width:${pct}%"></i></div><small>${r.done}/${r.total} done today</small></div></header>
<div class="stats"><span>Crowns <b>${wn}</b></span><span>All-time done <b>${allDone}</b></span></div>
<div class="notes">${notes||(ghosts?'':`<p class="empty">${mine?'Nothing planned yet — add your first to-do.':'No to-dos for this day.'}</p>`)}${ghosts}</div>${mine&&r.t.some(t=>!t.done)?'<p class="tip">Tap a task to move it to another day.</p>':''}
${mine?`<form class="add" data-form="todo"><input name="t" placeholder="Add a to-do…" maxlength="140" required aria-label="New to-do"><button class="btn">Add</button></form>`:''}</section>`;
  }).join('');
  const ni=document.querySelector('[data-form=todo] input');if(ni){ni.value=keep;if(foc)ni.focus()}
}
function renderFame(){
  const{tally,list}=wins();const rank=Object.entries(tally).sort((a,b)=>b[1]-a[1]);
  $('#pod').innerHTML=rank.length?rank.slice(0,8).map(([id,n],i)=>{const s=byId(id);return `<figure>${head(s.av,i===0)}<figcaption><b>${esc(s.name)}</b><small>${n} crown${n>1?'s':''}</small></figcaption></figure>`}).join('')
    :'<p class="empty">No crowns yet. When a study day ends, its winner shows up here.</p>';
  $('#days').innerHTML=list.length?list.slice(0,10).map(x=>`<li>${head(x.s.av,true)}<span>${esc(x.s.name)} <small>· ${x.n} done</small></span><time>${esc(nice(x.d))}</time></li>`).join(''):'<li class="empty">Winners of past days will be listed here.</li>';
}

/* ---------- character studio ---------- */
let draft=null;
function openProfile(s){
  draft=s?JSON.parse(JSON.stringify(s)):{id:uid(),name:'',av:{skin:1,hair:'short',hc:0,shirt:0,face:'smile'},exams:[]};
  draft.av=norm(draft.av);
  draft.exams=draft.exams||[];drawProfile(true);$('#dProf').showModal();
}
function drawProfile(first){
  const a=draft.av,isNew=!byId(draft.id);
  const sw=(k,arr)=>arr.map((c,i)=>`<button type="button" class="sw" style="background:${c}" data-act="av" data-k="${k}" data-v="${i}" aria-pressed="${(a[k]|0)===i}" aria-label="Colour ${i+1}"></button>`).join('');
  const op=(k,arr)=>arr.map(([v,l])=>`<button type="button" class="opt" data-act="av" data-k="${k}" data-v="${v}" aria-pressed="${a[k]===v}">${l}</button>`).join('');
  const nameVal=first?draft.name:($('#pName')?.value??draft.name);
  $('#fProf').innerHTML=`<h2>${isNew?'Make your character':'Edit your character'}</h2>
<div class="studio"><div><div class="preview">${avatar(a)}</div><p style="text-align:center"><button type="button" class="linkish" data-act="rand">Surprise me</button></p></div>
<div><div class="row"><span>Your name</span><input id="pName" maxlength="30" required value="${esc(nameVal)}" placeholder="e.g. Renad"></div>
<div class="row"><span>Skin</span><div class="opts">${sw('skin',SKIN)}</div></div>
<div class="row"><span>Hair</span><div class="opts">${op('hair',HAIRS)}</div></div>
<div class="row"><span>Hair / scarf colour</span><div class="opts">${sw('hc',HAIRC)}</div></div>
<div class="row"><span>Shirt</span><div class="opts">${sw('shirt',SHIRT)}</div></div>
<div class="row"><span>Face</span><div class="opts">${op('face',FACES)}</div></div>
<div class="row"><span>Accessories <small>(pick any)</small></span><div class="opts">${ACCS.map(([k,l])=>`<button type="button" class="opt" data-act="acc" data-k="${k}" aria-pressed="${!!a[k]}"${k==='cap'&&a.hair==='hijab'?' disabled title="Not with a hijab"':''}>${l}</button>`).join('')}</div></div></div></div>
<div class="foot"><div>${isNew?'':'<button type="button" class="linkish" data-act="delme" style="color:var(--red)">Delete my character</button>'}</div><div style="display:flex;gap:10px"><button type="button" class="btn" data-act="close">Cancel</button><button type="submit" class="btn hot">${isNew?'Join the squad':'Save'}</button></div></div>`;
}
$('#fProf').addEventListener('submit',e=>{
  e.preventDefault();const n=$('#pName').value.trim();if(!n){$('#pName').focus();return}
  draft.name=n;if(!draft.created)draft.created=Date.now();save('students',draft);setMe(draft.id);$('#dProf').close();render();
  if(backToDay){const k=backToDay;backToDay=null;openDay(k)}
});

/* ---------- clicks ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id;
  if(a==='mprev'||a==='mnext'){calM=new Date(calM.getFullYear(),calM.getMonth()+(a==='mnext'?1:-1),1);renderCal()}
  if(a==='mnow'){calM=new Date();calM.setDate(1);renderCal()}
  if(a==='dprev'||a==='dnext'){bd=shiftDay(bd,a==='dnext'?1:-1);renderBoard()}
  if(a==='dnow'){bd=TODAY;renderBoard()}
  if(a==='copy'){const l=$('#glink');const done=()=>{b.textContent='Copied!';setTimeout(()=>b.textContent='Copy group link',1600)};
    if(navigator.clipboard)navigator.clipboard.writeText(l.value).then(done,()=>{l.select()});else l.select()}
  if(a==='new')openProfile(null);
  if(a==='edit')openProfile(byId(me));
  if(a==='close'){backToDay=null;b.closest('dialog').close()}
  if(a==='av'){draft.name=$('#pName').value;const k=b.dataset.k,v=b.dataset.v;draft.av[k]=/^\d+$/.test(v)?+v:v;draft.av=norm(draft.av);drawProfile()}
  if(a==='acc'){draft.name=$('#pName').value;const k=b.dataset.k;draft.av[k]=!draft.av[k];draft.av=norm(draft.av);drawProfile()}
  if(a==='rand'){draft.name=$('#pName').value;const r=n=>Math.floor(Math.random()*n);draft.av={skin:r(SKIN.length),hair:HAIRS[r(HAIRS.length)][0],hc:r(HAIRC.length),shirt:r(SHIRT.length),face:FACES[r(FACES.length)][0],glasses:Math.random()<.35,headphones:Math.random()<.3,cap:Math.random()<.25};draft.av=norm(draft.av);drawProfile()}
  if(a==='addex'){const c=$('#eC').value.trim(),d=$('#eD').value,t=$('#eT').value;if(!c){$('#eC').focus();return}if(!d){$('#eD').focus();return}draft.name=$('#pName').value;draft.exams.push({id:uid(),c,d,t});drawProfile();$('#eC').focus()}
  if(a==='delex'){draft.name=$('#pName').value;draft.exams=draft.exams.filter(x=>x.id!==id);drawProfile()}
  if(a==='delme'){if(b.dataset.sure){const sid=draft.id;S.todos.filter(t=>t.sid===sid).forEach(t=>del('todos',t.id));del('students',sid);setMe(null);$('#dProf').close();render()}else{b.dataset.sure=1;b.textContent='Tap again to delete your character and to-dos'}}
  if(a==='who'){
    $('#who').innerHTML=`<h2>Who are you?</h2><div class="who">${S.students.map(s=>`<button data-act="pick" data-id="${esc(s.id)}">${head(s.av)}${esc(s.name)}</button>`).join('')}</div><div class="foot"><button class="btn" data-act="close">Cancel</button><button class="btn hot" data-act="newfromwho">I’m new here</button></div>`;
    $('#dWho').showModal();
  }
  if(a==='pick'){setMe(id);$('#dWho').close();render()}
  if(a==='newfromwho'){$('#dWho').close();openProfile(null)}
  if(a==='tog'){const t=S.todos.find(x=>x.id===id);if(t&&t.sid===me)save('todos',{...t,done:!t.done,doneAt:t.done?0:Date.now()})}
  if(a==='move'){const t=S.todos.find(x=>x.id===id);if(t&&t.sid===me&&!t.done)openMove(t)}
  if(a==='mvquick'){doMove(moveId,b.dataset.d)}
  if(a==='unmove'){const g=S.todos.find(x=>x.id===id);if(g&&g.sid===me){const c=S.todos.find(x=>x.id===g.movedId);if(c)del('todos',c.id);const ng={...g};delete ng.movedTo;delete ng.movedId;save('todos',ng);toast('Moved back to '+nice(g.date))}}
  if(a==='deltodo'){const t=S.todos.find(x=>x.id===id);if(t&&t.sid===me)del('todos',id)}
  if(a==='rengroup'){$('#renIn').value=meta.name;$('#renErr').textContent='';$('#dRen').showModal();$('#renIn').select()}
  if(a==='delgroup'){$('#delName').textContent=meta.name;$('#delIn').value='';$('#delBtn').disabled=true;$('#delErr').textContent='';$('#dDel').showModal();$('#delIn').focus()}
  if(a==='day')openDay(b.dataset.d);
  if(a==='newfromday'){$('#dDay').close();backToDay=dayK;openProfile(null)}
  if(a==='daydel'){const s=byId(me);if(s){save('students',{...s,exams:(s.exams||[]).filter(x=>x.id!==id)});drawDay()}}
  if(a==='crown'){
    const w=winnerOf(bd),s=w&&byId(w.sid);if(!s)return;
    save('crowns',{id:'d'+bd,date:bd,sid:s.id,done:w.done,total:w.total,at:Date.now()});
    $('#win').innerHTML=`<h2>${esc(nice(bd))} is a wrap!</h2>${head(s.av,true)}<h2 style="font-size:46px">${esc(s.name)} wins</h2><p>${w.done} of ${w.total} tasks checked off. Good work, everyone — rest up and go again.</p><button class="btn hot" data-act="close">Nice!</button>`;
    $('#dWin').showModal();
  }
});
document.addEventListener('submit',e=>{
  const df=e.target.closest('[data-form=dayex]');
  if(df){e.preventDefault();const s=byId(me),c=df.c.value.trim();if(!s||!c)return;
    save('students',{...s,exams:[...(s.exams||[]),{id:uid(),c,d:dayK,t:df.t.value}]});
    $('#dDay').close();toast(`${c} added on ${nice(dayK)}. Your friends can see it now.`);return}
  const f=e.target.closest('[data-form=todo]');if(!f)return;e.preventDefault();
  const v=f.t.value.trim();if(!v||!me)return;f.t.value='';
  save('todos',{id:uid(),sid:me,date:bd,text:v,done:false,doneAt:0,at:Date.now()});
  setTimeout(()=>{const i=document.querySelector('[data-form=todo] input');i&&i.focus()},30);
});

$('#fMove').addEventListener('submit',e=>{e.preventDefault();doMove(moveId,$('#mvD').value)});
$('#fRen').addEventListener('submit',async e=>{
  e.preventDefault();const n=$('#renIn').value.trim();if(!n)return;const btn=$('#renBtn');btn.disabled=true;
  pending++;
  try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'rename',code:CODE,name:n})});
    const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'');
    meta={...meta,name:j.name||n};$('#gname').textContent=meta.name;document.title=meta.name+' · itsfinalism';remember(CODE,meta.name);$('#dRen').close();toast('Group renamed to '+meta.name);
  }catch(x){$('#renErr').textContent='Couldn’t rename the group. Check your connection and try again.'}
  finally{pending--;btn.disabled=false}
});
$('#delIn').addEventListener('input',e=>{$('#delBtn').disabled=e.target.value.trim().toLowerCase()!==String(meta&&meta.name).trim().toLowerCase()});
$('#fDel').addEventListener('submit',async e=>{
  e.preventDefault();const btn=$('#delBtn');btn.disabled=true;btn.textContent='Deleting…';stopPoll();
  try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'delete',code:CODE})});
    if(!r.ok)throw 0;ls.set('fs-groups',ls.get('fs-groups',[]).filter(g=>g.code!==CODE));try{localStorage.removeItem('fs-me-'+CODE)}catch(x){}
    location.href='/';
  }catch(x){$('#delErr').textContent='Couldn’t delete the group. Check your connection and try again.';btn.disabled=false;btn.textContent='Delete group';startPoll()}
});
/* ---------- start ---------- */
if(codeOk){
  $('#app').hidden=false;$('#glink').value=groupUrl(CODE);me=ls.get('fs-me-'+CODE,null);
  load();startPoll();
}else showLanding();
}
