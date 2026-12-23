const content = document.querySelector('#content');
const state = {view:'overview', jd:'', inputs:[], result:null, selected:null, tab:'score', messages:[], questions:{}, draft:null, stages:{}, compare:[], screeningId:null, createdAt:null};
const esc = v => String(v ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const initials = n => n.split(/\s+/).filter(Boolean).slice(0,2).map(s=>s[0].toUpperCase()).join('');
const colors = [['#f5dfd2','#884936'],['#e9def2','#624679'],['#f2e4be','#765522'],['#dce9e5','#396457'],['#eedce4','#78485f']];
function avatar(c, size='') { const col=colors[(Number(c.id)||1)%colors.length]; return `<span class="avatar ${size}" style="background:${col[0]};color:${col[1]}">${esc(initials(c.name))}</span>`; }
function toast(s){const t=document.querySelector('#toast');t.textContent=s;t.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.style.display='none',4000);}
async function api(path, data){const r=await fetch('/api/'+path, data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j;}
function heading(k,title,sub,action=''){return `<div class="heading"><div><div class="eyebrow">${k}</div><h1>${title}</h1><p class="sub">${sub}</p></div>${action}</div>`;}
function navigate(view){state.view=view;render();}
function render(){
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===state.view));
  document.querySelector('#crumb').textContent={overview:'Overview',screenings:'Screenings',candidates:'Candidates',job:'Job description',chat:'Recruiter chat',compare:'Compare',pipeline:'Pipeline',heatmap:'Skill heatmap',analytics:'Analytics'}[state.view];
  if(state.view==='screenings')return renderScreenings();
  if(state.view==='job')return renderJob();
  if(state.view==='chat')return renderChat();
  if(state.view==='compare')return renderCompare();
  if(state.view==='pipeline')return renderPipeline();
  if(state.view==='heatmap')return renderHeatmap();
  if(state.view==='analytics')return renderAnalytics();
  renderBoard();
}
function metric(label,val,note){
  const shapes={
    'Candidates':'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5"/>',
    'Strong matches':'<path d="m12 3 2.6 5.3 5.9.9-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.9z"/>',
    'Average score':'<path d="M4 19V5M4 19h16M8 15l4-5 4 2 4-7"/>',
    'Required skills':'<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>'
  };
  return `<div class="metric"><div class="metric-top">${label}<span class="metric-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${shapes[label]||''}</svg></span></div><div class="metric-value">${val}</div><div class="metric-note">${note}</div></div>`;
}
function roleIllustration(count){
  const dots = Array.from({length:Math.min(count,12)},(_,i)=>{
    const a=(i*2.399+0.45), radius=30+(i%4)*20;
    const x=139+Math.cos(a)*radius, y=77+Math.sin(a)*radius*.57;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i===0?5:3.5}" fill="${i%3===0?'#ffc6a7':'#c6a4cb'}" stroke="#35233c" stroke-width="1.5"/>`;
  }).join('');
  return `<div class="role-art" aria-hidden="true"><svg viewBox="0 0 278 150" fill="none">
    <g stroke="#b38bb4" stroke-width=".7" opacity=".58">
      <path d="M12 77h254M139 5v140" stroke-dasharray="2 4"/>
      <g transform="rotate(-17 139 77)">
        ${[30,48,67,86,106,124].map(n=>`<ellipse cx="139" cy="77" rx="${n}" ry="${n*.57}"/>`).join('')}
      </g>
      <ellipse cx="139" cy="77" rx="103" ry="48" transform="rotate(22 139 77)"/>
      <ellipse cx="139" cy="77" rx="82" ry="35" transform="rotate(22 139 77)"/>
    </g>
    <circle cx="139" cy="77" r="8" fill="#f2ab8f"/><circle cx="139" cy="77" r="3" fill="#412b48"/>
    ${dots}<path d="M19 30h9m-4.5-4.5v9M247 112h9m-4.5-4.5v9" stroke="#f2ab8f" stroke-width="1.3"/>
  </svg><span>Screening pool <b>·</b> ${count} profiles</span></div>`;
}
function renderBoard(){
  const r=state.result; if(!r){content.innerHTML='<div class="empty">Loading workspace…</div>';return;}
  const cs=r.candidates, scored=cs.filter(c=>c.score!==null), avg=scored.length?Math.round(scored.reduce((a,c)=>a+c.score,0)/scored.length):null;
  const top=scored.filter(c=>c.score>=80).length;
  content.innerHTML=heading('Recruitment',state.view==='overview'?'Resume screening':'Candidate ranking','Review applications against the current role.',`<div class="actions"><button class="primary" id="edit-job">+ New screening</button></div>`)
  + (state.view==='overview'?`<div class="metrics">${metric('Candidates',cs.length,'Resumes in this screening','♙')}${metric('Strong matches',top,'Scores of 80% or higher','✓')}${metric('Average score',avg===null?'—':avg+'%','Across scored candidates','◷')}${metric('Required skills',r.required.length,'Identified in job description','◇')}</div>`:'')
  + `<div class="grid"><section class="panel"><div class="panel-head"><div><h2>Candidate ranking</h2><p class="sub">Select a candidate to inspect the evidence.</p></div><span class="count">${cs.length} candidates</span></div><div>${cs.map((c,i)=>`<button class="candidate ${c.id===state.selected?'selected':''}" data-id="${esc(c.id)}">${'<span class="rank">'+String(i+1).padStart(2,'0')+'</span>'}${avatar(c)}<span class="candidate-info"><strong>${esc(c.name)}</strong><small>${c.experience===null?'Experience not stated':c.experience+' years experience'} · ${esc(c.education)}</small></span><span class="score"><b>${c.score===null?'—':c.score+'%'}</b><div class="mini-track"><div class="fill" style="width:${c.score||0}%"></div></div></span></button>`).join('')}</div></section><section class="panel" id="detail"></section></div>`
  + `<section class="panel job-strip"><div><div class="eyebrow">Active job description</div><h3>${esc(state.jd.split('\n')[0]||'Job description')}</h3><div class="chips">${r.required.slice(0,6).map(s=>`<span class="chip">${esc(s)}</span>`).join('')}${r.required.length>6?`<span class="chip">+${r.required.length-6} more</span>`:''}</div></div><button class="secondary" id="view-job">Edit description</button></section><p class="footnote">Decision support only. Review original resumes and verify evidence before making hiring decisions. Matching mode · ${esc(r.mode)}</p>`;
  const role=document.querySelector('.job-strip');
  document.querySelector('.heading').after(role);
  role.querySelector(':scope > div').append(role.querySelector('.secondary'));
  role.insertAdjacentHTML('beforeend',roleIllustration(cs.length));
  const listHeader=document.createElement('div');listHeader.className='list-header';listHeader.innerHTML='<span>Candidate</span><span>Match score</span>';
  document.querySelector('.candidate').parentElement.prepend(listHeader);
  if(state.view==='overview'){
    document.querySelector('.grid').insertAdjacentHTML('afterend',`<section class="overview-analytics"><div class="section-heading"><div><div class="eyebrow">Screening insights</div><h2>At a glance</h2></div><button class="secondary" data-go="analytics">Open analytics</button></div>${analyticsPanels(true)}</section>`);
    bindReviewLinks();
  }
  if(r.preferred?.length){const note=document.createElement('p');note.className='evidence';note.textContent='Preferred skills · '+r.preferred.join(', ');role.querySelector('div').append(note);}
  document.querySelector('#edit-job').onclick=startScreening;
  document.querySelector('#view-job').onclick=()=>{state.draft=null;navigate('job');};
  document.querySelectorAll('.candidate').forEach(b=>b.onclick=()=>{state.selected=b.dataset.id;state.tab='score';renderBoard();});
  renderDetail();
}
function renderDetail(){
  const c=state.result.candidates.find(x=>x.id===state.selected), el=document.querySelector('#detail');
  if(!c){el.innerHTML='<div class="empty">Select a candidate.</div>';return;}
  let body='';
  if(state.tab==='score'){
    body=`<div class="section-label">Score breakdown</div>${c.breakdown.length?c.breakdown.map(d=>`<div class="breakdown" title="${esc(d.reason)}"><div class="breakdown-top"><b>${esc(d.name)}</b><span>${d.points.toFixed(1)} / ${d.max.toFixed(1)}</span></div><div class="track"><div class="fill" style="width:${d.max?d.points/d.max*100:0}%"></div></div><div class="evidence">${esc(d.reason)}</div></div>`).join(''):'<p class="sub">No recognizable requirements to score.</p>'}
    <div class="section-label">Matched skills</div><div class="chips">${c.matched.map(m=>`<span class="chip good" title="${esc(m.method+' · '+m.evidence)}">${esc(m.skill)}</span>`).join('')||'None identified'}</div>`;
  } else if(state.tab==='gaps'){
    body=`<div class="section-label">Skills to verify</div><div class="chips">${c.missing.map(s=>`<span class="chip gap">${esc(s)}</span>`).join('')||'<span class="chip good">No identified gaps</span>'}</div><p class="footnote">A missing skill means it was not detected in the resume. Confirm with the candidate.</p><div class="section-label">Other requirements</div>${c.breakdown.filter(d=>d.name!=='Skills').map(d=>`<p class="evidence">${esc(d.name)} · ${esc(d.reason)}</p>`).join('')||'<p class="sub">No other requirements scored.</p>'}`;
  } else {
    const qs=state.questions[c.id];
    body=qs?qs.map(q=>`<div class="question"><b>${esc(q.type)}</b>${esc(q.question)}</div>`).join(''):'<p class="sub">Generate questions based on this candidate’s matched and missing skills.</p>';
    if(!qs){el.innerHTML='';}
  }
  el.innerHTML=`<div class="panel-head"><div><h2>Candidate insights</h2><p class="sub">Explainable screening results</p></div></div><div class="panel-body"><div class="detail-person">${avatar(c)}<div><h3>${esc(c.name)}</h3><small>${c.score===null?'Unscored':c.score+'% match'}</small></div></div></div><div class="tabs">${[['score','Score'],['gaps','Skill gaps'],['questions','Interview']].map(([id,label])=>`<button class="${state.tab===id?'active':''}" data-tab="${id}">${label}</button>`).join('')}</div><div class="panel-body">${body}</div>`;
  if(c.score!==null){
    const seal=document.createElement('div');seal.className='score-seal';
    seal.innerHTML=`<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" class="seal-track"/><circle cx="24" cy="24" r="20" class="seal-fill" stroke-dasharray="${c.score*1.2566} 125.66"/></svg><b>${c.score}%</b>`;
    el.querySelector('.detail-person').append(seal);
  }
  const actions=document.createElement('div');actions.className='profile-actions';
  actions.innerHTML='<button class="secondary" data-preview>Preview resume</button><button class="secondary" data-compare>'+(isCompared(c.id)?'Remove from compare':'Add to compare')+'</button>';
  el.querySelector('.detail-person').after(actions);
  actions.querySelector('[data-preview]').onclick=()=>openPreview(c.id);
  actions.querySelector('[data-compare]').onclick=()=>{toggleCompare(c.id);renderDetail();};
  if(state.tab==='score' && c.matched.length){const details=document.createElement('details');details.className='evidence';details.innerHTML='<summary>Review matching evidence</summary>'+c.matched.map(m=>'<p><b>'+esc(m.skill)+'</b> · '+esc(m.method)+' · '+esc(m.evidence)+'</p>').join('');el.querySelector('.panel-body:last-child').append(details);}
  el.querySelectorAll('[data-tab]').forEach(b=>b.onclick=async()=>{state.tab=b.dataset.tab;if(state.tab==='questions'&&!state.questions[c.id]){try{state.questions[c.id]=(await api('questions',{candidate:c,required:state.result.required})).questions;}catch(e){toast(e.message);return;}}renderDetail();});
}
function renderJob(){
  if(!state.draft)state.draft={jd:state.jd,inputs:state.inputs.map(x=>({...x}))};
  const d=state.draft;
  content.innerHTML=heading('Screening setup','Job description & resumes','Add the role requirements and candidate files to run a screening.')
  +`<section class="panel form-panel"><label class="field">Job description<textarea id="jd" placeholder="Paste the job title, required skills, education and experience…">${esc(d.jd)}</textarea></label><div class="section-label">Candidate resumes</div><div class="drop"><strong>Upload PDF, DOCX or TXT resumes</strong><br><input id="files" type="file" accept=".pdf,.docx,.txt" multiple></div><div id="files-list"></div><p class="footnote">Edit candidate names if needed. Text-based PDFs are supported. Scanned files require OCR before upload.</p><div class="actions"><button class="primary" id="run">Run screening →</button><button class="secondary" id="cancel">Cancel</button></div></section>`;
  document.querySelector('#jd').oninput=e=>d.jd=e.target.value;
  function list(){const el=document.querySelector('#files-list');el.innerHTML=d.inputs.map((f,i)=>`<div class="file-row"><input class="name-edit" aria-label="Candidate name" value="${esc(f.name)}" data-index="${i}"><small>${esc(f.filename)}</small><button class="secondary" data-remove="${i}">Remove</button></div>`).join('');
    el.querySelectorAll('[data-index]').forEach(b=>b.oninput=()=>d.inputs[Number(b.dataset.index)].name=b.value);
    el.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{d.inputs.splice(Number(b.dataset.remove),1);list();});}
  list();
  document.querySelector('#files').onchange=async e=>{try{
    const files=Array.from(e.target.files);if(!files.length)return;
    if(d.inputs.length+files.length>30)throw Error('Maximum 30 resumes per screening.');
    if(files.some(f=>f.size>10000000))throw Error('Each file must be under 10 MB.');
    const payload=await Promise.all(files.map(f=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:f.name,data:reader.result.split(',')[1]});reader.onerror=reject;reader.readAsDataURL(f);})));
    const res=await api('extract',{files:payload});res.inputs.forEach((f,i)=>f.original=payload[i]);d.inputs.push(...res.inputs);d.inputs.forEach((f,i)=>f.id=String(i+1));list();toast('Resumes added.');
  }catch(err){toast(err.message||'Unable to read file.');}e.target.value='';};
  document.querySelector('#run').onclick=e=>runScreening(d,e.target);
  document.querySelector('#cancel').onclick=()=>{state.draft=null;navigate('overview');};
}
function renderChat(){
  content.innerHTML=heading('Recruiter assistant','Recruiter chat','Ask questions about the current screening results.')
  +`<section class="panel chat-panel"><div class="panel-head"><div><h2>Screening assistant</h2><p class="sub">Answers use extracted candidate evidence.</p></div><span class="count">Local</span></div><div class="messages" id="messages"><div class="bubble">Ask me to compare candidates, find a skill, or identify gaps.</div>${state.messages.map(m=>`<div class="bubble ${m.user?'user':''}">${esc(m.text)}</div>`).join('')}</div><div class="suggestions">${['Compare top candidates','Who has Python?','Show skill gaps'].map(q=>`<button class="secondary" data-question="${esc(q)}">${esc(q)}</button>`).join('')}</div><form class="chat-input"><input aria-label="Ask a question" placeholder="Ask about candidates…" required><button class="primary">Send</button></form></section>`;
  const messages=document.querySelector('#messages');messages.scrollTop=messages.scrollHeight;
  async function send(q){if(!q.trim())return;state.messages.push({user:true,text:q});try{const a=await api('chat',{question:q,result:state.result});state.messages.push({text:a.answer});}catch(e){state.messages.push({text:e.message});}renderChat();}
  content.querySelector('form').onsubmit=e=>{e.preventDefault();send(e.target.querySelector('input').value);};
  content.querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>send(b.dataset.question));
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{if(b.dataset.view!=='job')state.draft=null;navigate(b.dataset.view);});
bootWorkspace();

const STAGES = ['Screening', 'Shortlisted', 'Interview', 'Selected'];
function stageOf(id){return STAGES.includes(state.stages[id])?state.stages[id]:STAGES[0];}
function bindReviewLinks(){
  content.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>navigate(b.dataset.go));
}
function compareKey(id,sid=state.screeningId){return sid+'|'+id;}
function isCompared(id,sid=state.screeningId){return state.compare.includes(compareKey(id,sid));}
function toggleCompare(id,sid=state.screeningId){
  const key=compareKey(id,sid);
  if(state.compare.includes(key)) state.compare=state.compare.filter(x=>x!==key);
  else if(state.compare.length<3) state.compare.push(key);
  else {toast('Compare up to three candidates at a time.');return false;}
  saveWorkspace();return true;
}

// Keep the current screening on this device, including original uploaded files.
let dbPromise;
function workspaceDB(){
  if(!dbPromise) dbPromise=new Promise((resolve,reject)=>{
    if(!window.indexedDB){reject(Error('Local storage is unavailable.'));return;}
    const request=indexedDB.open('talentmatch-workspace',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('workspace');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  return dbPromise;
}
function newScreeningId(){
  return globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
}
function startScreening(){
  state.draft={jd:'',inputs:[],isNew:true};navigate('job');
}
async function saveWorkspace(){
  if(!state.result)return false;
  if(!state.screeningId)state.screeningId=newScreeningId();
  if(!state.createdAt)state.createdAt=new Date().toISOString();
  const updatedAt=new Date().toISOString();
  const data=structuredClone({id:state.screeningId,createdAt:state.createdAt,updatedAt,
    jd:state.jd,inputs:state.inputs,result:state.result,stages:state.stages,compare:state.compare});
  try{
    const db=await workspaceDB();
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('workspace','readwrite'), store=tx.objectStore('workspace');
      const req=store.get('catalog');
      req.onsuccess=()=>{
        const catalog=(req.result||[]).filter(x=>x.id!==data.id);
        catalog.push({id:data.id,createdAt:data.createdAt,updatedAt,title:data.jd.split('\n')[0]||'Untitled role',
          count:data.result.candidates.length,candidates:data.result.candidates});
        store.put(catalog,'catalog');
        store.put(data,'screening:'+data.id);
        store.put(data.compare,'comparison');
        store.put({activeId:data.id},'current');
      };
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });
    document.querySelector('.top-pill').innerHTML='<i></i> Saved on this device';
    return true;
  }catch(e){toast('Local saving is unavailable. Your screening was kept open.');return false;}
}
async function readWorkspace(key){
  const db=await workspaceDB();
  return new Promise((resolve,reject)=>{
    const req=db.transaction('workspace','readonly').objectStore('workspace').get(key);
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
function applyScreening(d){
  state.screeningId=d.id||newScreeningId();state.createdAt=d.createdAt||new Date().toISOString();
  state.jd=d.jd;state.inputs=d.inputs;state.result=d.result;
  state.stages=d.stages||{};
  state.selected=d.result.candidates[0]?.id;state.tab='score';
  state.questions={};state.messages=[];state.draft=null;
}
async function bootWorkspace(){
  let d;
  try{
    const current=await readWorkspace('current');
    d=current?.activeId?await readWorkspace('screening:'+current.activeId):current;
  }catch(e){}
  try{
    if(!d?.result?.candidates?.length)d=await api('demo');
    applyScreening(d);
    const savedCompare=await readWorkspace('comparison').catch(()=>null);
    state.compare=(savedCompare||d.compare||[]).slice(0,3).map(k=>k.includes('|')?k:compareKey(k));
    render();
    // Migrate the earlier single-screening format into the history.
    if(!d.id||!savedCompare)await saveWorkspace();
    else document.querySelector('.top-pill').innerHTML='<i></i> Saved on this device';
  }catch(e){content.innerHTML='<div class="empty">Unable to load workspace.</div>';toast(e.message);}
}
async function runScreening(d,button){
  if(!d.jd.trim()||!d.inputs.length||d.inputs.some(f=>!f.name.trim())){
    toast('Add a job description and named resumes first.');return;
  }
  button.disabled=true;button.textContent='Screening…';
  try{
    d.inputs.forEach((f,i)=>f.id=String(i+1));
    const r=await api('screen',{jd:d.jd,inputs:d.inputs.map(({id,name,filename,text})=>({id,name,filename,text}))});
    if(d.isNew && state.result && !(await saveWorkspace()))return;
    const oldStages=state.stages, oldInputs=state.inputs, stages={};
    if(!d.isNew)d.inputs.forEach(f=>{
      const old=oldInputs.find(o=>o.filename===f.filename&&o.name===f.name);
      if(old&&oldStages[old.id])stages[f.id]=oldStages[old.id];
    });
    applyScreening({id:d.isNew?newScreeningId():state.screeningId,
      createdAt:d.isNew?new Date().toISOString():state.createdAt,
      jd:d.jd,inputs:d.inputs,result:r,stages,compare:[]});
    const saved=await saveWorkspace();
    navigate('overview');toast(saved?'Screening saved.':'Screening is open for this session only.');
  }catch(err){toast(err.message);}
  finally{button.disabled=false;button.textContent='Run screening →';}
}
async function renderScreenings(){
  content.innerHTML=heading('Workspace','Screening history','Open a saved role to review its candidates and pipeline.',
    '<button class="primary" id="new-history">+ New screening</button>')
    +'<section class="panel tool-panel"><div class="panel-head"><h2>Saved screenings</h2></div><div id="history-list" class="empty">Loading…</div></section>';
  document.querySelector('#new-history').onclick=startScreening;
  try{
    if(!(await saveWorkspace()))return;
    const catalog=(await readWorkspace('catalog')||[]).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
    if(state.view!=='screenings')return;
    const list=document.querySelector('#history-list');
    list.className='history-list';
    list.innerHTML=catalog.map(item=>'<article class="history-card"><div><h3>'+esc(item.title)+'</h3><p class="sub">'
      +item.count+' candidates · Updated '+esc(new Date(item.updatedAt).toLocaleString())+'</p></div>'
      +(item.id===state.screeningId?'<span class="count">Current</span>':'<button class="secondary" data-open-screening="'+esc(item.id)+'">Open screening</button>')
      +'</article>').join('')||'<p class="empty">No saved screenings yet.</p>';
    list.querySelectorAll('[data-open-screening]').forEach(b=>b.onclick=()=>activateScreening(b.dataset.openScreening));
  }catch(e){if(state.view==='screenings')toast('Unable to load screening history.');}
}
async function activateScreening(id){
  try{
    if(!(await saveWorkspace()))return;
    const d=await readWorkspace('screening:'+id);
    if(!d?.result)throw Error('Screening could not be found.');
    applyScreening(d);
    await saveWorkspace();navigate('overview');toast('Screening opened.');
  }catch(e){toast(e.message);}
}

async function comparisonPool(){
  // Older saved screenings may have only metadata in the catalog.
  await saveWorkspace();
  const catalog=await readWorkspace('catalog')||[];
  const groups=await Promise.all(catalog.map(async item=>{
    const candidates=item.candidates||(await readWorkspace('screening:'+item.id))?.result?.candidates||[];
    return {id:item.id,title:item.title,createdAt:item.createdAt,candidates};
  }));
  return groups;
}
async function renderCompare(){
  content.innerHTML=heading('Review tools','Candidate comparison','Choose candidates from any saved screening.')
    +'<div class="empty">Loading candidates…</div>';
  try{
    const groups=await comparisonPool();
    if(state.view!=='compare')return;
    const pool=groups.flatMap(g=>g.candidates.map(c=>({key:compareKey(c.id,g.id),sid:g.id,title:g.title,c})));
    const chosen=state.compare.map(k=>pool.find(x=>x.key===k)).filter(Boolean);
    const dimensions=['Skills','Experience','Education','Projects'];
    content.innerHTML=heading('Review tools','Candidate comparison','Choose up to three candidates across your saved screenings.')
      +'<section class="panel tool-panel"><div class="panel-head"><div><h2>Choose candidates</h2><p class="sub">Selected '+chosen.length+' of 3 · All saved screenings</p></div></div>'
      +groups.map(g=>'<div class="compare-group"><h3>'+esc(g.title)+'</h3><p class="compare-date">'+(g.createdAt?'Saved '+esc(new Date(g.createdAt).toLocaleString()):'Saved screening')+'</p><div class="compare-picker">'
        +g.candidates.map(c=>{const key=compareKey(c.id,g.id);return '<label class="pick-card"><input type="checkbox" data-pick="'+esc(key)+'" '+(state.compare.includes(key)?'checked':'')+'>'+avatar(c)+'<span><b>'+esc(c.name)+'</b><small>'+(c.score===null?'Unscored':c.score+'% match')+'</small></span></label>';}).join('')
        +'</div></div>').join('')+'</section>'
      +(chosen.length?'<section class="panel tool-panel"><div class="panel-head"><div><h2>Side-by-side review</h2><p class="sub">Scores are based on each role’s requirements and may differ in meaning.</p></div></div><div class="table-scroll"><table class="review-table"><thead><tr><th>Evidence</th>'
        +chosen.map(x=>'<th>'+esc(x.c.name)+'<small class="compare-role">'+esc(x.title)+'</small></th>').join('')+'</tr></thead><tbody>'
        +'<tr><th>Match score</th>'+chosen.map(x=>'<td class="table-score">'+(x.c.score===null?'—':x.c.score+'%')+'</td>').join('')+'</tr>'
        +dimensions.map(n=>'<tr><th>'+n+'</th>'+chosen.map(x=>{const d=x.c.breakdown.find(v=>v.name===n);return '<td>'+(d?'<b>'+d.points.toFixed(1)+' / '+d.max.toFixed(1)+'</b><small>'+esc(d.reason)+'</small>':'Not scored')+'</td>';}).join('')+'</tr>').join('')
        +'<tr><th>Skills to verify</th>'+chosen.map(x=>'<td>'+esc(x.c.missing.join(', ')||'None detected')+'</td>').join('')+'</tr>'
        +'<tr><th>Resume</th>'+chosen.map(x=>'<td><button class="secondary" data-preview-key="'+esc(x.key)+'">Preview</button></td>').join('')+'</tr></tbody></table></div></section>'
        :'<div class="notice">Select candidates above to see their evidence side by side.</div>');
    content.querySelectorAll('[data-pick]').forEach(b=>b.onchange=()=>{
      const [sid,id]=b.dataset.pick.split('|');toggleCompare(id,sid);renderCompare();
    });
    content.querySelectorAll('[data-preview-key]').forEach(b=>b.onclick=()=>{
      const [sid,id]=b.dataset.previewKey.split('|');openPreview(id,sid);
    });
  }catch(e){
    if(state.view==='compare'){content.innerHTML=heading('Review tools','Candidate comparison','')+'<div class="notice">Unable to load saved candidates.</div>';toast(e.message);}
  }
}

function changeStage(id,stage){
  if(!STAGES.includes(stage)||!state.result.candidates.some(c=>c.id===id))return;
  state.stages[id]=stage;saveWorkspace();renderPipeline();toast('Pipeline stage updated.');
}
function renderPipeline(){
  const cs=state.result.candidates;
  content.innerHTML=heading('Review tools','Recruitment pipeline','Track the stage of each application. Changes are made by the recruiter.')
    +'<div class="pipeline-board">'+STAGES.map((s,i)=>{
      const group=cs.filter(c=>stageOf(c.id)===s);
      return '<section class="pipeline-column" data-stage="'+s+'"><div class="pipeline-head"><span class="stage-dot stage-'+i+'"></span><h3>'+s+'</h3><span class="count">'+group.length+'</span></div>'
        +(group.length?group.map(c=>'<article class="pipeline-card" draggable="true" data-card="'+esc(c.id)+'"><div class="pipeline-person">'+avatar(c)+'<div><b>'+esc(c.name)+'</b><small>'+(c.score===null?'Unscored':c.score+'% match')+'</small></div></div>'
          +'<label>Move to<select data-move="'+esc(c.id)+'">'+STAGES.map(x=>'<option '+(s===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label><button class="text-button" data-preview-id="'+esc(c.id)+'">Preview resume</button></article>').join(''):'<p class="stage-empty">No candidates</p>')+'</section>';
    }).join('')+'</div>';
  content.querySelectorAll('[data-move]').forEach(b=>b.onchange=()=>changeStage(b.dataset.move,b.value));
  content.querySelectorAll('[data-preview-id]').forEach(b=>b.onclick=()=>openPreview(b.dataset.previewId));
  content.querySelectorAll('[data-card]').forEach(b=>b.ondragstart=e=>{e.dataTransfer.setData('text/plain',b.dataset.card);});
  content.querySelectorAll('[data-stage]').forEach(b=>{
    b.ondragover=e=>{e.preventDefault();b.classList.add('drag-over');};
    b.ondragleave=e=>{if(!b.contains(e.relatedTarget))b.classList.remove('drag-over');};
    b.ondrop=e=>{e.preventDefault();b.classList.remove('drag-over');changeStage(e.dataTransfer.getData('text/plain'),b.dataset.stage);};
  });
}

function renderHeatmap(){
  const cs=state.result.candidates, skills=state.result.required;
  content.innerHTML=heading('Review tools','Skill heatmap','Compare required skills across the screening pool.')
    +'<section class="panel tool-panel"><div class="panel-head"><div><h2>Required skill coverage</h2><p class="sub">Each cell reflects evidence found in the resume.</p></div></div>'
    +'<div class="heat-legend"><span><i class="heat-cell found"></i> Explicit match</span><span><i class="heat-cell review"></i> Semantic match</span><span><i class="heat-cell absent"></i> Not detected</span></div>'
    +(skills.length?'<div class="table-scroll"><table class="review-table heat-table"><thead><tr><th>Candidate</th>'+skills.map(s=>'<th>'+esc(s)+'</th>').join('')+'</tr></thead><tbody>'
      +cs.map(c=>'<tr><th><button class="text-button" data-preview-id="'+esc(c.id)+'">'+esc(c.name)+'</button></th>'+skills.map(s=>{
        const m=c.matched.find(x=>x.skill===s), kind=!m?'absent':m.method.includes('Semantic')?'review':'found';
        const label=!m?'Not detected':kind==='review'?'Semantic match':'Explicit match';
        return '<td><span class="heat-cell '+kind+'" title="'+label+'" aria-label="'+label+'">'+(!m?'–':kind==='review'?'≈':'✓')+'</span></td>';
      }).join('')+'</tr>').join('')+'</tbody></table></div>':'<div class="empty">No required skills were detected in this job description.</div>')+'</section>';
  content.querySelectorAll('[data-preview-id]').forEach(b=>b.onclick=()=>openPreview(b.dataset.previewId));
}

function analyticsPanels(compact=false){
  const cs=state.result.candidates, scored=cs.filter(c=>c.score!==null);
  const bands=[['0–49',0,49],['50–69',50,69],['70–79',70,79],['80–89',80,89],['90–100',90,100]]
    .map(([label,min,max])=>({label,n:scored.filter(c=>c.score>=min&&c.score<=max).length}));
  const peak=Math.max(1,...bands.map(b=>b.n));
  const coverage=state.result.required.map(skill=>({skill,n:cs.filter(c=>c.matched.some(m=>m.skill===skill)).length}))
    .sort((a,b)=>b.n-a.n||a.skill.localeCompare(b.skill));
  const shown=compact?coverage.slice(0,5):coverage;
  return '<div class="analytics-grid"><section class="panel chart-panel"><div class="panel-head"><div><h2>Score distribution</h2><p class="sub">Candidates by match-score range</p></div></div>'
    +'<div class="bar-chart" role="img" aria-label="'+esc(bands.map(b=>b.label+': '+b.n).join(', '))+'">'
    +bands.map((b,i)=>'<div class="bar-column"><span class="bar-number">'+b.n+'</span><div class="bar-space"><div class="chart-bar bar-'+i+'" style="height:'+(b.n/peak*100)+'%"></div></div><span class="bar-label">'+b.label+'</span></div>').join('')
    +'</div><p class="chart-caption">'+scored.length+' scored of '+cs.length+' candidates</p></section>'
    +'<section class="panel chart-panel"><div class="panel-head"><div><h2>Skill coverage</h2><p class="sub">Profiles with each required skill</p></div><button class="text-button" data-go="heatmap">Heatmap</button></div><div class="coverage-list">'
    +(shown.length?shown.map(s=>'<div class="coverage-row"><div><b>'+esc(s.skill)+'</b><span>'+s.n+' / '+cs.length+'</span></div><div class="track"><div class="fill" style="width:'+(s.n/cs.length*100)+'%"></div></div></div>').join(''):'<p class="sub">No required skills detected.</p>')
    +'</div></section></div>';
}
function renderAnalytics(){
  const cs=state.result.candidates;
  const counts=STAGES.map(s=>cs.filter(c=>stageOf(c.id)===s).length);
  content.innerHTML=heading('Review tools','Screening analytics','A closer look at the current screening pool.')
    +analyticsPanels(false)
    +'<section class="panel tool-panel"><div class="panel-head"><div><h2>Pipeline breakdown</h2><p class="sub">Recruiter-assigned stages</p></div><button class="secondary" data-go="pipeline">Open pipeline</button></div><div class="pipeline-summary">'
    +STAGES.map((s,i)=>'<div><span class="stage-dot stage-'+i+'"></span><b>'+s+'</b><strong>'+counts[i]+'</strong></div>').join('')
    +'</div></section>';
  bindReviewLinks();
}

function originalBlob(input){
  if(!input.original)return new Blob([input.text],{type:'text/plain'});
  const bytes=Uint8Array.from(atob(input.original.data),ch=>ch.charCodeAt(0));
  const ext=input.original.name.split('.').pop().toLowerCase();
  const types={pdf:'application/pdf',txt:'text/plain',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
  return new Blob([bytes],{type:types[ext]||'application/octet-stream'});
}
async function openPreview(id,sid=state.screeningId){
  let screening;
  try{screening=sid===state.screeningId?{result:state.result,inputs:state.inputs}:await readWorkspace('screening:'+sid);}
  catch(e){toast('Unable to open saved resume.');return;}
  if(!screening)return;
  const c=screening.result.candidates.find(x=>x.id===id), input=screening.inputs.find(x=>x.id===id);
  if(!c||!input)return;
  const url=URL.createObjectURL(originalBlob(input));
  const ext=input.filename.split('.').pop().toLowerCase();
  const dialog=document.createElement('dialog');dialog.className='preview-dialog';
  dialog.innerHTML='<div class="preview-head"><div><div class="eyebrow">Resume preview</div><h2>'+esc(c.name)+'</h2><p class="sub">'+esc(input.filename)+'</p></div><button class="secondary" data-close>Close</button></div>'
    +'<div class="preview-layout"><section class="preview-document"><div class="preview-toolbar"><b>Resume</b><a href="'+url+'" download="'+esc(input.filename)+'">Download original</a></div>'
    +(ext==='pdf'?'<iframe title="Original PDF resume" src="'+url+'"></iframe>':'<pre>'+esc(input.text)+'</pre>')+'</section>'
    +'<aside class="preview-evidence"><h3>Extracted evidence</h3><p class="sub">'+(c.score===null?'Unscored':c.score+'% match')+'</p><div class="section-label">Matched skills</div><div class="chips">'
    +(c.matched.map(m=>'<span class="chip good" title="'+esc(m.method)+'">'+esc(m.skill)+'</span>').join('')||'None identified')
    +'</div><div class="section-label">Skills to verify</div><div class="chips">'
    +(c.missing.map(s=>'<span class="chip gap">'+esc(s)+'</span>').join('')||'None identified')
    +'</div><div class="section-label">Profile</div><p class="evidence">'+esc(c.education)+' · '+(c.experience===null?'Experience not stated':c.experience+' years stated')+'</p></aside></div>';
  document.body.append(dialog);
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{URL.revokeObjectURL(url);dialog.remove();},{once:true});
  dialog.showModal();
}

document.querySelector('#local-data').onclick=()=>{
  const dialog=document.createElement('dialog');dialog.className='data-dialog';
  dialog.innerHTML='<h2>Local workspace data</h2><p>Your screenings, uploaded files and pipeline stages are saved in this browser on this device.</p>'
    +'<p>Resetting removes all saved screenings and restores the fictional sample data.</p><div class="actions"><button class="secondary" data-cancel>Cancel</button><button class="primary" data-reset>Reset workspace</button></div>';
  document.body.append(dialog);
  dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
  dialog.querySelector('[data-reset]').onclick=async e=>{
    e.target.disabled=true;
    try{
      const db=await workspaceDB();
      await new Promise((resolve,reject)=>{
        const tx=db.transaction('workspace','readwrite');tx.objectStore('workspace').clear();
        tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
      });
      location.reload();
    }catch(err){e.target.disabled=false;toast('Unable to reset local data.');}
  };
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
};
