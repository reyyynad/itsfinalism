// itsfinalism · home page (/)
// First choice: study with a stranger. Second: join or create a group.
import {$,esc,ls,head,api} from './core.js';

export function remember(code,name){
  const r=ls.get('fs-groups',[]).filter(g=>g.code!==code);
  r.unshift({code,name});ls.set('fs-groups',r.slice(0,8));
}

export function showLanding(msg){
  $('#landing').hidden=false;$('#app').hidden=true;$('#focus').hidden=true;
  $('#crowd').innerHTML=[{skin:2,hair:'curly',hc:0,shirt:1,face:'grin'},{skin:0,hair:'long',hc:0,shirt:3,face:'smile',glasses:true},{skin:3,hair:'long',hc:1,shirt:2,face:'focused',headphones:true}].map((a,i)=>head(a,i===1)).join('');
  $('#duo').innerHTML=`${head({skin:1,hair:'bun',hc:1,shirt:4,face:'focused',headphones:true})}<span class="duo-clock">50:00</span>${head({skin:4,hair:'short',hc:0,shirt:8,face:'smile',cap:true})}`;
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
    const j=await api('/api/group',{action:'create',name:e.target.n.value});
    remember(j.code,j.name);location.href='/g/'+j.code;
  }catch(err){$('#lstatus').textContent=err.message||'Could not create the group. Try again.';btn.disabled=false;btn.textContent='Create group'}
});
