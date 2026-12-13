// itsfinalism · home page (/)
// First choice: study with a stranger. Second: join or create a group.
import {$,esc,ls,head,api,humanCheck} from './core.js';

// The home page's characters (used at the top and in the stranger card).
const CREW=[{skin:2,hair:'curly',hc:0,shirt:1,face:'grin'},{skin:0,hair:'long',hc:0,shirt:3,face:'smile',glasses:true},{skin:3,hair:'long',hc:1,shirt:2,face:'focused',headphones:true}];

export function remember(code,name){
  const r=ls.get('fs-groups',[]).filter(g=>g.code!==code);
  r.unshift({code,name});ls.set('fs-groups',r.slice(0,8));
}

export function showLanding(msg){
  $('#landing').hidden=false;$('#app').hidden=true;$('#focus').hidden=true;
  $('#crowd').innerHTML=CREW.map((a,i)=>head(a,i===1)).join('');
  // Same characters as the trio at the top of the page.
  $('#duo').innerHTML=`${head(CREW[0])}<span class="duo-clock">50:00</span>${head(CREW[2])}`;
  const rec=ls.get('fs-groups',[]);
  $('#recentWrap').hidden=!rec.length;
  $('#recent').innerHTML=rec.map(g=>`<li><a class="btn" href="/g/${esc(g.code)}">${esc(g.name)}</a></li>`).join('');
  $('#lstatus').textContent=msg||'';
}

$('#fJoin').addEventListener('submit',e=>{
  e.preventDefault();const v=e.target.c.value.trim();const m=v.match(/([a-z0-9]{6,12})\/?$/i);
  if(m)location.href='/g/'+m[1].toLowerCase();else $('#lstatus').textContent='That doesn’t look like a group link or code.';
});
$('#fCreate').addEventListener('submit',async e=>{
  e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;btn.textContent='Creating…';
  try{
    const human=await humanCheck();            // null when the check is switched off
    const j=await api('/api/group',{action:'create',name:e.target.n.value,human});
    remember(j.code,j.name);location.href='/g/'+j.code;
  }catch(err){$('#lstatus').textContent=err.message==='cancelled'?'':err.status===428?'The human check didn’t pass. Please try again.':(err.message||'Could not create the group. Try again.');btn.disabled=false;btn.textContent='Create group'}
});
