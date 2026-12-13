// itsfinalism · core
// Shared by every page: small helpers, character drawing, the character studio,
// toasts and a tiny API helper. Pages import what they need from here.

export const $=s=>document.querySelector(s);
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const parse=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
export const shiftDay=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return ymd(d)};
export const nice=(s,o={weekday:'short',day:'numeric',month:'short'})=>parse(s).toLocaleDateString(undefined,o);
export const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
export const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

export const SKIN=['#f8dcc0','#eebd93','#d39a6a','#a8704a','#7c4c2c','#5a3620'];
export const HAIRC=['#2a1d17','#5a3a22','#a0662e','#e2b765','#c2452d','#8c8f99','#2f4fa8','#e79ac0','#f4f1e8','#2e9e6a'];
export const SHIRT=['#e0392d','#2f5fd0','#2e9e6a','#f2b632','#8a5cd6','#ef7fb0','#22262e','#f4f1e8','#29a3b8','#ff8a3d'];
export const HAIRS=[['short','Short'],['long','Long'],['bun','Bun'],['curly','Curly'],['hijab','Hijab'],['none','None']];
export const FACES=[['smile','Smile'],['grin','Grin'],['focused','Focused'],['wow','Wow']];
export const ACCS=[['glasses','Glasses'],['headphones','Headphones'],['cap','Cap']];
// Older characters saved one 'extra' or a 'cap' hairstyle; turn them into the new on/off accessories.
export function norm(a){a={...(a||{})};if(a.hair==='cap'){a.hair='short';a.cap=true}if(a.extra==='glasses')a.glasses=true;if(a.extra==='headphones')a.headphones=true;delete a.extra;if(a.hair==='hijab')a.cap=false;return a}

/* ---------- character drawing ---------- */
export function avatar(a,crown){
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
export const head=(a,crown)=>`<div class="h">${avatar(a,crown)}</div>`;


/* ---------- countries (for the study-with-a-stranger flags) ---------- */
export function flag(cc){
  return /^[A-Z]{2}$/.test(cc||'')?String.fromCodePoint(...[...cc].map(c=>127397+c.charCodeAt(0))):'';
}
export function countryName(cc){
  try{return cc?new Intl.DisplayNames(undefined,{type:'region'}).of(cc):''}catch(e){return cc||''}
}

/* ---------- toast + API ---------- */
let toastT=null;
// toast('Saved') · toast('Task deleted', {action:'Undo', onAction(){…}}) keeps an action button for 7 s.
export function toast(m,opt){
  const t=$('#toast');t.textContent='';
  const s=document.createElement('span');s.textContent=m;t.appendChild(s);
  if(opt&&opt.action){
    const b=document.createElement('button');b.type='button';b.className='toast-act';b.textContent=opt.action;
    b.addEventListener('click',()=>{clearTimeout(toastT);t.hidden=true;opt.onAction()});t.appendChild(b);
  }
  t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,opt&&opt.action?7000:3600);
}

export async function api(url,body){
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){const e=new Error(j.error||'Request failed');e.status=r.status;throw e}
  return j;
}

// Any [data-act=close] button closes the dialog it sits in.
document.addEventListener('click',e=>{const b=e.target.closest('[data-act=close]');if(b){const d=b.closest('dialog');if(d)d.close()}});

/* ---------- character studio (used by groups and by stranger study) ---------- */
// openStudio({name, av, title, submit, adult, note, onSave({name,av}), onDelete, deleteLabel})
let st=null;
export function openStudio(o){
  st={...o,name:o.name||'',av:norm(o.av||{skin:1,hair:'short',hc:0,shirt:0,face:'smile'})};
  drawStudio(true);$('#dProf').showModal();
}
function drawStudio(first){
  const a=st.av;
  const sw=(k,arr)=>arr.map((c,i)=>`<button type="button" class="sw" style="background:${c}" data-sa="av" data-k="${k}" data-v="${i}" aria-pressed="${(a[k]|0)===i}" aria-label="Colour ${i+1}"></button>`).join('');
  const op=(k,arr)=>arr.map(([v,l])=>`<button type="button" class="opt" data-sa="av" data-k="${k}" data-v="${v}" aria-pressed="${a[k]===v}">${l}</button>`).join('');
  const nameVal=first?st.name:($('#pName')?.value??st.name);
  const adultOn=first?!!st.adultDone:!!$('#pAdult')?.checked;
  $('#fProf').innerHTML=`<h2>${esc(st.title)}</h2>${st.note?`<p class="hint" style="margin:0 0 12px">${esc(st.note)}</p>`:''}
<div class="studio"><div><div class="preview">${avatar(a)}</div><p style="text-align:center"><button type="button" class="linkish" data-sa="rand">Surprise me</button></p></div>
<div><div class="row"><span>Your name</span><input id="pName" maxlength="24" required value="${esc(nameVal)}" placeholder="e.g. Renad" autocomplete="nickname"></div>
<div class="row"><span>Skin</span><div class="opts">${sw('skin',SKIN)}</div></div>
<div class="row"><span>Hair</span><div class="opts">${op('hair',HAIRS)}</div></div>
<div class="row"><span>Hair / scarf colour</span><div class="opts">${sw('hc',HAIRC)}</div></div>
<div class="row"><span>Shirt</span><div class="opts">${sw('shirt',SHIRT)}</div></div>
<div class="row"><span>Face</span><div class="opts">${op('face',FACES)}</div></div>
<div class="row"><span>Accessories <small>(pick any)</small></span><div class="opts">${ACCS.map(([k,l])=>`<button type="button" class="opt" data-sa="acc" data-k="${k}" aria-pressed="${!!a[k]}"${k==='cap'&&a.hair==='hijab'?' disabled title="Not with a hijab"':''}>${l}</button>`).join('')}</div></div></div></div>
${st.adult?`<label class="adult"><input type="checkbox" id="pAdult"${adultOn?' checked':''} required> I’m 18 or older, and I’ll keep it friendly and focused.</label>`:''}
<div class="foot"><div>${st.onDelete?`<button type="button" class="linkish" data-sa="del" style="color:var(--red)">${esc(st.deleteLabel||'Delete my character')}</button>`:''}</div><div style="display:flex;gap:10px"><button type="button" class="btn" data-act="close">Cancel</button><button type="submit" class="btn hot">${esc(st.submit||'Save')}</button></div></div>`;
}
$('#fProf').addEventListener('click',e=>{
  const b=e.target.closest('[data-sa]');if(!b||!st)return;const a=b.dataset.sa;
  st.name=$('#pName').value;
  if(a==='av'){const k=b.dataset.k,v=b.dataset.v;st.av[k]=/^\d+$/.test(v)?+v:v;st.av=norm(st.av);drawStudio()}
  if(a==='acc'){const k=b.dataset.k;st.av[k]=!st.av[k];st.av=norm(st.av);drawStudio()}
  if(a==='rand'){const r=n=>Math.floor(Math.random()*n);st.av=norm({skin:r(SKIN.length),hair:HAIRS[r(HAIRS.length)][0],hc:r(HAIRC.length),shirt:r(SHIRT.length),face:FACES[r(FACES.length)][0],glasses:Math.random()<.35,headphones:Math.random()<.3,cap:Math.random()<.25});drawStudio()}
  if(a==='del'){if(b.dataset.sure){$('#dProf').close();st.onDelete()}else{b.dataset.sure=1;b.textContent='Tap again to delete'}}
});
$('#fProf').addEventListener('submit',e=>{
  e.preventDefault();const n=$('#pName').value.trim();if(!n){$('#pName').focus();return}
  if(st.adult&&!$('#pAdult').checked)return;
  const out={name:n,av:norm(st.av)};$('#dProf').close();st.onSave(out);
});

/* ---------- "are you human?" check (Cloudflare Turnstile) ---------- */
// Off until the site owner adds Turnstile keys in Vercel; then humanCheck()
// shows a small pop-up and resolves with a one-time token (or null when off).
let cfgP=null,tsP=null;
export function siteConfig(){return cfgP||(cfgP=fetch('/api/config').then(r=>r.ok?r.json():{}).catch(()=>({})))}
function loadTurnstile(){
  return tsP||(tsP=new Promise((res,rej)=>{
    const s=document.createElement('script');
    s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;
    s.onload=()=>res(window.turnstile);
    s.onerror=()=>{tsP=null;rej(new Error('Couldn’t load the human check. Check your connection and try again.'))};
    document.head.appendChild(s);
  }));
}
export async function humanCheck(){
  const c=await siteConfig();if(!c.turnstile)return null;
  const ts=await loadTurnstile();
  const d=$('#dHuman'),box=$('#tsBox');box.innerHTML='';$('#tsErr').textContent='';
  return new Promise((resolve,reject)=>{
    let settled=false,wid=null;
    const finish=(fn,v)=>{if(settled)return;settled=true;try{if(wid!==null)ts.remove(wid)}catch(e){}if(d.open)d.close();fn(v)};
    d.addEventListener('close',()=>finish(reject,new Error('cancelled')),{once:true});
    d.showModal();
    wid=ts.render(box,{sitekey:c.turnstile,
      callback:t=>finish(resolve,t),
      'error-callback':()=>{$('#tsErr').textContent='That didn’t work. Close this and try again.'}});
  });
}
