// itsfinalism · study with a stranger (/study)
//
// Screens:  pick → finding → session (commit → focus → review) → done
//   pick     your study character + how long (25 / 50 / 90 min)
//   finding  waiting to be paired (checks every 3 s, gives up after 5 min)
//   commit   both write "what will you finish?" and press "I'm in"
//   focus    shared timer, both characters, presence, preset reactions
//   review   "did you finish?" for each, then "keep going together?"
// The server (api/focus.js) is the source of truth; this file only shows it.
import {$,esc,uid,ls,avatar,toast,api,openStudio,flag,countryName,humanCheck} from './core.js';

const API='/api/focus';
const LENS=[[25,'Sprint','One pomodoro'],[50,'Deep focus','The classic'],[90,'Marathon','For big chapters']];
const REACTS=[['wave','👋','Hi!'],['fire','🔥','Keep going!'],['muscle','💪','You got this'],['coffee','☕','Break soon?'],['check','✅','Done a part!'],['clap','👏','Nice work!']];
const RX=Object.fromEntries(REACTS.map(r=>[r[0],r]));
// Timing. Pages say "still here" every 30 s during focus (60 s in a background tab),
// every 5 s around the start and end where things change quickly.
const BEAT_FOCUS_MS=30000, BEAT_HIDDEN_MS=60000, BEAT_FAST_MS=5000;
const SHAKY_MS=75000, LOST_MS=180000, FIND_MAX_MS=5*60000;
const FIN={yes:'finished it!',partly:'finished part of it',no:'didn’t finish this time'};
const LEFT={quit:'left early',had:'had to go',report:'left the session',before:'left before starting',after:'wrapped up'};
const TIPS=['Put your phone face down once the timer starts.','Pick one goal you can actually finish in this session.','Your partner sees if you leave early, so stay with them.','Water bottle nearby? Good. Now focus.'];

// A private id + secret for this browser. The secret never leaves the server side.
function identity(){
  let pid=ls.get('fs-pid',null),tok=ls.get('fs-tok',null);
  if(!pid||!tok){pid='p'+uid();tok=(uid()+uid()+uid()).replace(/[^A-Za-z0-9]/g,'');ls.set('fs-pid',pid);ls.set('fs-tok',tok)}
  return{pid,tok};
}
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const mmss=ms=>{ms=Math.max(0,ms);const s=Math.ceil(ms/1000),m=Math.floor(s/60);return `${m}:${String(s%60).padStart(2,'0')}`};

export function startFocus(){
  $('#landing').hidden=true;$('#app').hidden=true;$('#focus').hidden=false;
  document.title='Study with a stranger · itsfinalism';
  const root=$('#fview');
  const {pid,tok}=identity();
  let profile=ls.get('fs-profile',null);
  let stats=null;
  let view='pick';
  let len=[25,50,90].includes(ls.get('fs-len',50))?ls.get('fs-len',50):50;
  let ticket=null,findT=null,findStart=0,tipI=0;
  let sid=ls.get('fs-sid',null),S=null,off=0,beatT=null,lastKey='',lastPhase='',doneInfo=null,nexting=false,markAt=0,halfShown=false;
  const seen=new Set();
  const now=()=>Date.now()+off;

  async function call(action,extra={}){
    const j=await api(API,{action,pid,tok,...extra});
    if(j.now)off=j.now-Date.now();
    if(j.stats)stats=j.stats;
    return j;
  }

  /* ---------- reading the session ---------- */
  function derive(){
    const ps=Object.values(S.players),mine=S.players[pid],o=ps.find(p=>p.pid!==pid)||null,t=now();
    const startAt=ps.length===2&&ps.every(p=>p.readyAt)?Math.max(...ps.map(p=>p.readyAt)):0;
    const endAt=startAt?startAt+S.meta.len*60000:0;
    const phase=!startAt?'commit':t<endAt?'focus':'review';
    const gone=p=>!!(p&&(p.left||(p.marked&&!(p.last>p.marked))));
    return{mine,o,startAt,endAt,phase,t,oGone:gone(o),meGone:gone(mine)};
  }
  function presence(p,d,isMe){
    if(p.left)return['off',isMe?'You '+(LEFT[p.why]||'left'):LEFT[p.why]||'left'];
    if(p.marked&&!(p.last>p.marked))return['off','lost connection · counted as left'];
    if(p.marked)return['warn','is back'];
    if(!isMe&&d.t-p.last>SHAKY_MS)return['warn','connection is shaky…'];
    if(d.phase==='commit')return p.readyAt?['on',isMe?'You’re in':'is in!']:['wait',isMe?'Write your goal':'is writing their goal…'];
    if(d.phase==='focus')return['on',isMe?'Focusing':'is focusing'];
    return p.fin?['on',isMe?'You answered':'answered']:['wait',isMe?'Your turn to answer':'is answering…'];
  }

  /* ---------- screens ---------- */
  function render(){
    clearTimeout(findT);
    if(view==='pick')return renderPick();
    if(view==='finding')return renderFinding();
    if(view==='nobody')return renderNobody();
    if(view==='done')return renderDone();
    if(view==='session')return renderSession(true);
  }

  function meCard(){
    if(!profile)return `<div class="mecard sk"><div class="pav ghosty">?</div><div><b>No study character yet</b><p>Strangers only see your character, first name and country flag.</p><button class="btn hot" data-f="studio">Make your study character</button></div></div>`;
    const s=stats||{};
    return `<div class="mecard sk"><div class="pav">${avatar(profile.av)}</div><div><b class="nm">${esc(profile.name)}</b>
<p class="pstat">${plural(s.done||0,'session')} finished · streak ${s.streak||0}${s.best?` · best ${s.best}`:''}</p>
<button class="linkish" data-f="studio">Edit character</button></div></div>`;
  }
  function renderPick(){
    root.innerHTML=`<section class="band fhero">
  <div><p class="kicker"><a href="/">itsfinalism</a> · study with a stranger</p>
  <h1><span>Study with a stranger</span></h1>
  <p class="lead-in">Get paired with another student who's studying right now. You each share what you'll finish, focus together until the timer ends, then check in.</p>
  <ol class="how"><li><b>Share your goal.</b> “Finish chapter 4”.</li><li><b>Focus together.</b> Same timer, no chatting, just cheering.</li><li><b>Check in.</b> Did you finish? Keep going together?</li></ol></div>
  ${meCard()}
</section>
<section class="band">
  <h2 class="sec">How long?</h2>
  <div class="lens">${LENS.map(([m,t,d])=>`<button type="button" class="len sk" data-f="len" data-len="${m}" aria-pressed="${m===len}"><b>${m}<small> min</small></b><span>${t}</span><small>${d}</small></button>`).join('')}</div>
  <div class="gofind"><button class="btn hot big" data-f="find"${profile?'':' disabled'}>Find a study partner</button>${profile?'':'<span class="hint">Make your character first.</span>'}</div>
  <ul class="rules">
    <li><b>No chatting with strangers:</b> only friendly preset reactions.</li>
    <li><b>Leaving early shows:</b> your partner sees it and your streak goes back to 0.</li>
    <li><b>Bad Wi-Fi is OK:</b> you have 3 minutes to come back.</li>
    <li><b>Anyone weird?</b> Tap Report. You'll never be paired with them again.</li>
  </ul>
</section>`;
  }
  function renderFinding(){
    root.innerHTML=`<section class="band center finding">
  <h1>Looking for a study partner…</h1>
  <p class="lead-in">Someone who also wants <b>${len} minutes</b>.</p>
  <div class="matchrow"><div class="pav big">${avatar(profile.av)}</div><div class="dots" aria-hidden="true"><i></i><i></i><i></i></div><div class="pav big ghosty">?</div></div>
  <p class="elapsed" id="fElapsed">0:00</p>
  <p class="tip" id="fTip">${esc(TIPS[tipI%TIPS.length])}</p>
  <button class="btn" data-f="cancel">Cancel</button>
</section>`;
    tickFinding();
  }
  function tickFinding(){
    if(view!=='finding')return;
    const el=$('#fElapsed');if(el)el.textContent=mmss(Date.now()-findStart).replace(/^(\d+):/,'$1:');
    findT=setTimeout(tickFinding,1000);
  }
  function renderNobody(){
    root.innerHTML=`<section class="band center">
  <h1>No one's around right now</h1>
  <p class="lead-in">Nobody picked ${len} minutes in the last 5 minutes. Try another length, or send <b>${esc(location.origin)}/study</b> to a friend and start together.</p>
  <div class="gofind"><button class="btn hot" data-f="find">Keep looking</button><button class="btn" data-f="back">Back</button></div>
</section>`;
  }
  function renderDone(){
    const i=doneInfo||{};
    root.innerHTML=`<section class="band center">
  <h1>${esc(i.title||'Session over')}</h1>
  ${i.text?`<p class="lead-in">${esc(i.text)}</p>`:''}
  ${i.lines?`<ul class="summary">${i.lines.map(l=>`<li>${l}</li>`).join('')}</ul>`:''}
  <p class="pstat">${stats?`You: ${plural(stats.done,'session')} finished · streak ${stats.streak}`:''}</p>
  <div class="gofind"><button class="btn hot" data-f="find">Find a new partner</button><a class="btn" href="/">Home</a></div>
</section>`;
  }

  function card(p,d,isMe){
    const [cls,txt]=presence(p,d,isMe),st=p.stats||{},fl=flag(p.cc),cn=countryName(p.cc);
    return `<div class="pcard sk ${cls}${isMe?' me':''}" data-pid="${esc(p.pid)}">
  <div class="bubble" aria-live="polite"></div>
  <div class="pav">${avatar(p.av)}</div>
  <div class="pname"><b>${esc(p.name)}</b>${isMe?' <small>(you)</small>':''}</div>
  <div class="pflag">${fl?`<span class="fl" aria-hidden="true">${fl}</span>`:''}${esc(cn||'Somewhere on Earth')}</div>
  <div class="pstat">${st.done||0} finished · streak ${st.streak||0}</div>
  <div class="pres"><i></i>${isMe?esc(txt):esc(p.name)+' '+esc(txt)}</div>
  <div class="pgoal">${p.goal?`<small>Goal</small>${esc(p.goal)}`:'<small>Goal</small><em>not written yet</em>'}</div>
</div>`;
  }
  function ghostCard(){return `<div class="pcard sk off"><div class="pav ghosty">?</div><div class="pname"><b>Partner</b></div></div>`}

  function sessionKey(d){
    const ps=Object.values(S.players).map(p=>[p.pid,p.readyAt?1:0,p.left,p.marked,p.marked&&p.last>p.marked,p.fin,p.cont,p.goal,presence(p,d,p.pid===pid)[1]]);
    return JSON.stringify([S.sid,d.phase,ps]);
  }
  function renderSession(force){
    if(!S)return;
    const d=derive(),key=sessionKey(d);
    if(!force&&key===lastKey){paintClock(d);return}
    lastKey=key;
    const inp=$('#goalIn'),keep=inp?inp.value:'',foc=inp&&document.activeElement===inp;
    const o=d.o,mine=d.mine,round=S.meta.round>1?` · round ${S.meta.round}`:'';
    const title={commit:'Before we start',focus:'Focus time',review:'Time’s up!'}[d.phase];
    const sub={commit:`Write what you'll finish in the next ${S.meta.len} minutes. The timer starts when you're both in.`,
      focus:d.oGone?`${o?esc(o.name):'Your partner'} left. Keep going, your session still counts when the timer ends.`:`You and ${esc(o?o.name:'your partner')} are studying together. Stay until the end.`,
      review:'Check in with each other.'}[d.phase];
    root.innerHTML=`<section class="band sess phase-${d.phase}">
  <div class="shead"><p class="kicker"><a href="/">itsfinalism</a> · study with a stranger · ${S.meta.len} min${round}</p><h1>${title}</h1><p class="lead-in">${sub}</p></div>
  <div class="stage">${card(mine,d,true)}<div class="mid">${midHtml(d)}</div>${o?card(o,d,false):ghostCard()}</div>
  <div class="panel">${panelHtml(d)}</div>
  <div class="sfoot">${footHtml(d)}</div>
</section>`;
    const ni=$('#goalIn');if(ni){ni.value=keep||ni.value;if(foc)ni.focus()}
    paintClock(d);
    showNewReactions(true);
  }
  function midHtml(d){
    if(d.phase==='commit')return `<div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="track"/></svg><div class="clock"><b>${S.meta.len}:00</b><small>ready?</small></div></div>`;
    if(d.phase==='focus')return `<div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="track"/><circle cx="60" cy="60" r="52" class="prog" id="ringP" pathLength="100"/></svg><div class="clock"><b id="clock">--:--</b><small>left</small></div></div>`;
    return `<div class="ring done"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="track"/></svg><div class="clock"><b>0:00</b><small>done!</small></div></div>`;
  }
  function reactRow(){return `<div class="reacts" role="group" aria-label="Send a reaction">${REACTS.map(([k,e,l])=>`<button type="button" class="react" data-f="react" data-r="${k}"><span aria-hidden="true">${e}</span>${l}</button>`).join('')}</div>`}
  function panelHtml(d){
    const o=d.o,m=d.mine,on=o?esc(o.name):'Your partner';
    if(d.phase==='commit'){
      if(d.oGone)return `<div class="note-box"><b>${on} left before starting.</b> No problem, let's find you someone else.</div><div class="gofind"><button class="btn hot" data-f="find">Find another partner</button></div>`;
      if(!m.readyAt)return `<form class="goalform" id="goalForm"><label for="goalIn">What do you want to finish in this session?</label><div class="gl-row"><input id="goalIn" maxlength="120" required autocomplete="off" placeholder="e.g. Finish chapter 4 of my OS notes"><button class="btn hot">I'm in</button></div><small>${on} will see your goal, and you'll see theirs.</small></form>${reactRow()}`;
      return `<div class="note-box">You're in! ${o&&o.readyAt?'Starting…':`Waiting for ${on} to write their goal…`}</div>${reactRow()}`;
    }
    if(d.phase==='focus')return d.oGone?`<div class="note-box">You're finishing solo now. Stay to the end to keep your streak.</div>`:reactRow();
    // review
    let h='';
    if(d.meGone)h+=`<div class="note-box">You left before the timer ended, so this one doesn't count toward your streak.</div>`;
    else if(!m.fin)h+=`<div class="ask"><h3>${o&&!d.oGone?`${on} asks`:'Quick check'}: did you finish “${esc(m.goal)}”?</h3><div class="gofind"><button class="btn hot" data-f="fin" data-v="yes">Yes, done!</button><button class="btn" data-f="fin" data-v="partly">Partly</button><button class="btn" data-f="fin" data-v="no">Not yet</button></div></div>`;
    else h+=`<div class="note-box">You ${FIN[m.fin]}</div>`;
    if(o){
      if(d.oGone)h+=`<div class="note-box">${on} ${o.left?LEFT[o.why]||'left':'lost connection'} before the end.</div>`;
      else h+=`<div class="note-box">${o.fin?`<b>${on}</b> ${FIN[o.fin]} <small>(“${esc(o.goal)}”)</small>`:`Asking ${on} if they finished “${esc(o.goal)}”…`}</div>`;
    }
    const canCont=o&&!d.oGone&&!d.meGone;
    if(canCont&&(m.fin||d.meGone)){
      if(m.cont===null)h+=`<div class="ask"><h3>Keep going together for another ${S.meta.len} minutes?</h3><div class="gofind"><button class="btn hot" data-f="cont" data-v="1">Yes, again!</button><button class="btn" data-f="cont" data-v="0">I'm done for now</button></div></div>`;
      else if(m.cont===true)h+=`<div class="note-box">${o.cont===false?`${on} is done for now. Nice studying together!`:o.cont===true?'You both said yes. Starting round '+(S.meta.round+1)+'…':`You said yes! Waiting for ${on}…`}</div>`;
    }
    const finished=(m.fin||d.meGone)&&(!canCont||m.cont===false||(m.cont===true&&o.cont===false));
    if(finished)h+=`<div class="gofind"><button class="btn hot" data-f="find">Find a new partner</button><button class="btn" data-f="finish">Finish</button></div>`;
    h+=reactRow();
    return h;
  }
  function footHtml(d){
    const o=d.o;let h='';
    if(d.phase==='focus'&&!d.meGone)h+=`<button class="linkish" data-f="leaveAsk">Leave early</button>`;
    if(d.phase==='commit'&&!d.oGone)h+=`<button class="linkish" data-f="leaveNow">Leave</button>`;
    if(o&&!d.oGone)h+=`<button class="linkish rep" data-f="reportAsk">Report ${esc(o.name)}</button>`;
    return h;
  }
  function paintClock(d){
    if(d.phase!=='focus')return;
    const left=d.endAt-d.t,total=S.meta.len*60000,c=$('#clock'),r=$('#ringP');
    if(c)c.textContent=mmss(left);
    if(r)r.style.strokeDasharray=`${Math.max(0,Math.min(100,(left/total)*100))} 100`;
    document.title=`${mmss(left)} · Focus with ${d.o?d.o.name:'a stranger'}`;
    if(!halfShown&&left<=total/2&&left>total/2-60000){halfShown=true;toast('Halfway there! Keep going.')}
  }
  function showNewReactions(quiet){
    for(const f of (S.feed||[]).slice().reverse()){
      const k=f.pid+'-'+f.at;if(seen.has(k))continue;seen.add(k);
      if(quiet&&Date.now()+off-f.at>8000)continue;
      const r=RX[f.r];const b=root.querySelector(`.pcard[data-pid="${CSS.escape(f.pid)}"] .bubble`);
      if(!r||!b)continue;
      b.innerHTML=`<span aria-hidden="true">${r[1]}</span> ${esc(r[2])}`;b.classList.remove('show');void b.offsetWidth;b.classList.add('show');
    }
  }

  /* ---------- session loop ---------- */
  function onState(st){
    if(st.sid!==sid)return;
    S=st;const d=derive();
    if(d.phase!==lastPhase){
      if(lastPhase==='commit'&&d.phase==='focus'){halfShown=false;toast('You’re both in. Timer started!')}
      lastPhase=d.phase;
    }
    renderSession(false);showNewReactions(false);
    // Partner went silent too long during focus → ask the server to mark them.
    if(d.phase==='focus'&&d.o&&!d.o.left&&!d.o.marked&&d.t-d.o.last>LOST_MS&&Date.now()-markAt>30000){markAt=Date.now();call('mark',{sid}).then(j=>j.state&&onState(j.state)).catch(()=>{})}
    // Both said "again" → move to the next round together.
    if(d.phase==='review'&&d.mine.cont===true&&d.o&&d.o.cont===true&&!d.oGone&&!nexting){
      nexting=true;
      call('next',{sid}).then(j=>{enterSession(j.sid);toast('Round '+(S?S.meta.round+1:2)+'! Write a new goal.')}).catch(()=>{nexting=false});
    }
  }
  async function beat(){
    clearTimeout(beatT);
    if(view!=='session'||!sid)return;
    try{const j=await call('beat',{sid});onState(j.state);$('#fnet').hidden=true}
    catch(e){
      if(e.status===404||e.status===403){ls.set('fs-sid',null);sid=null;S=null;view='pick';render();return}
      $('#fnet').hidden=false;
    }
    const d=S?derive():null;
    beatT=setTimeout(beat,!d||d.phase!=='focus'?BEAT_FAST_MS:document.hidden?BEAT_HIDDEN_MS:BEAT_FOCUS_MS);
  }
  function enterSession(newSid){
    sid=newSid;ls.set('fs-sid',sid);S=null;lastKey='';lastPhase='';nexting=false;halfShown=false;
    view='session';root.innerHTML=`<section class="band center"><h1>Connecting…</h1></section>`;
    beat();
  }
  setInterval(()=>{
    if(view!=='session'||!S)return;
    const d=derive();
    if(d.phase!==lastPhase){lastPhase=d.phase;renderSession(true);beat()}
    else paintClock(d);
  },1000);

  /* ---------- matching ---------- */
  async function startFind(){
    if(!profile)return openProfile(true);
    ls.set('fs-sid',null);sid=null;S=null;
    view='finding';findStart=Date.now();ticket=null;tipI=Math.floor(Math.random()*TIPS.length);render();
    pollFind();
  }
  let findLoop=null;
  async function pollFind(){
    clearTimeout(findLoop);
    if(view!=='finding')return;
    try{
      const j=await call('find',{len,ticket,profile});
      if(view!=='finding')return;
      $('#fnet').hidden=true;
      if(j.status==='matched'){ticket=null;enterSession(j.sid);return}
      ticket=j.ticket||ticket;
    }catch(e){
      if(e.status===428){                       // first match of the day: prove you're human
        try{const token=await humanCheck();if(token)await call('human',{token})}
        catch(err){if(err.message==='cancelled'){await stopFind();view='pick';render();return}toast(err.message)}
        if(view==='finding')findLoop=setTimeout(pollFind,300);return;
      }
      if(e.status===429)toast(e.message);else $('#fnet').hidden=false;
    }
    if(Date.now()-findStart>FIND_MAX_MS){await stopFind();view='nobody';render();return}
    if(Date.now()-findStart>20000){tipI++;const t=$('#fTip');if(t)t.textContent=TIPS[tipI%TIPS.length]}
    findLoop=setTimeout(pollFind,3000);
  }
  async function stopFind(){clearTimeout(findLoop);if(ticket)try{await call('cancel',{len,ticket})}catch(e){}ticket=null}

  /* ---------- character ---------- */
  function openProfile(thenFind){
    openStudio({name:profile?profile.name:'',av:profile?profile.av:null,
      title:profile?'Edit your study character':'Make your study character',
      note:'Strangers see only your character, your first name and your country flag.',
      submit:thenFind?'Save and find a partner':'Save',adult:true,adultDone:ls.get('fs-adult',false),
      onSave:p=>{profile=p;ls.set('fs-profile',p);ls.set('fs-adult',true);if(thenFind)startFind();else render()}});
  }

  /* ---------- clicks ---------- */
  root.addEventListener('click',async e=>{
    const b=e.target.closest('[data-f]');if(!b)return;const f=b.dataset.f;
    if(f==='studio')openProfile(false);
    if(f==='len'){len=+b.dataset.len;ls.set('fs-len',len);render()}
    if(f==='find')startFind();
    if(f==='cancel'){await stopFind();view='pick';render()}
    if(f==='back'){view='pick';render()}
    if(f==='finish'){wrapUp()}
    if(f==='react'){
      b.disabled=true;setTimeout(()=>b.disabled=false,4000);
      try{const j=await call('react',{sid,r:b.dataset.r});onState(j.state)}catch(err){toast(err.status===429?'One reaction every few seconds 🙂':'Couldn’t send that, check your connection.')}
    }
    if(f==='fin'){try{const j=await call('answer',{sid,fin:b.dataset.v});onState(j.state);if(j.stats&&j.stats.streak)toast('Streak: '+j.stats.streak+'. Nice!')}catch(err){toast(err.message)}}
    if(f==='cont'){try{const j=await call('answer',{sid,cont:b.dataset.v==='1'});onState(j.state)}catch(err){toast(err.message)}}
    if(f==='leaveAsk'){const d=derive();$('#leaveWho').textContent=d.o&&!d.oGone?d.o.name+' is still studying with you.':'You’re almost there.';$('#dLeave').showModal()}
    if(f==='leaveNow'){await leave('before')}
    if(f==='reportAsk'){const d=derive();$('#repWho').textContent=d.o?d.o.name:'them';$('#dRep').showModal()}
  });
  root.addEventListener('submit',async e=>{
    if(e.target.id!=='goalForm')return;e.preventDefault();
    const g=$('#goalIn').value.trim();if(!g)return;
    const btn=e.target.querySelector('button');btn.disabled=true;
    try{const j=await call('ready',{sid,goal:g});onState(j.state)}catch(err){toast(err.message);btn.disabled=false}
  });
  $('#leaveGo').addEventListener('click',async()=>{$('#dLeave').close();await leave('had')});
  $('#fRep').addEventListener('submit',async e=>{
    e.preventDefault();const reason=(new FormData(e.target)).get('reason')||'other';$('#dRep').close();
    const d=derive(),name=d.o?d.o.name:'them';
    try{await call('report',{sid,reason})}catch(err){if(err.status===429)toast(err.message)}
    endTo({title:'Thanks for telling us',text:`You won't be paired with ${name} again. Let's find you someone better.`});
  });

  async function leave(why){
    const d=S?derive():null;
    try{await call('leave',{sid,why})}catch(e){}
    if(d&&d.phase==='commit'){ls.set('fs-sid',null);sid=null;S=null;view='pick';render();return}
    endTo({title:'You left early',text:'Your partner can see you left, and your streak is back to 0. Next time, pick a shorter session.'});
  }
  function wrapUp(){
    const d=derive(),o=d.o,m=d.mine;const lines=[];
    if(m.goal)lines.push(`You: “${esc(m.goal)}”, ${m.fin?esc(FIN[m.fin]):'no answer'}`);
    if(o&&o.goal)lines.push(`${esc(o.name)}: “${esc(o.goal)}”, ${o.fin?esc(FIN[o.fin]):'no answer'}`);
    endTo({title:'Great session!',text:o?`You studied with ${o.name}${o.cc?' from '+countryName(o.cc):''}.`:'',lines});
  }
  function endTo(info){clearTimeout(beatT);ls.set('fs-sid',null);sid=null;S=null;doneInfo=info;view='done';document.title='Study with a stranger · itsfinalism';render()}

  // Closing the tab mid-focus: the browser asks "Leave site?"
  window.addEventListener('beforeunload',e=>{
    if(view!=='session'||!S)return;const d=derive();
    if(d.phase==='focus'&&!d.meGone){e.preventDefault();e.returnValue=''}
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&view==='session')beat()});

  /* ---------- start ---------- */
  call('me').catch(()=>{}).finally(()=>{if(view==='pick')render()});
  if(sid){enterSession(sid)}else render();
}
