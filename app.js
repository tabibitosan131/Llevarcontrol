import { firebaseConfig, firebaseEnabled } from './firebase.js';

const DEFAULT_CONFIG = {
  "pages": [
    {
      "name": "Palabra y Propósito",
      "type": "PRIORIDAD"
    },
    {
      "name": "Adorables",
      "type": "PRIORIDAD"
    },
    {
      "name": "El archivo Maldito",
      "type": "PRIORIDAD"
    },
    {
      "name": "Soy Javier",
      "type": "PRIORIDAD"
    },
    {
      "name": "Lucia Paccioli",
      "type": "PRIORIDAD"
    },
    {
      "name": "Restauration Manually",
      "type": "PRIORIDAD"
    },
    {
      "name": "Katerin Blanco",
      "type": "Mantener"
    },
    {
      "name": "Idalma Serrano",
      "type": "Mantener"
    },
    {
      "name": "Rosadita Fresita",
      "type": "Mantener"
    },
    {
      "name": "Dinero sin Excusas",
      "type": "Mantener"
    }
  ],
  "times": {
    "reel1": "08:00",
    "image": "12:00",
    "reel2": "16:00"
  },
  "startDate": "2026-07-07",
  "theme": "light"
};
const TASKS = [
  {id:'reel1', label:'🎬 Reel 1'},
  {id:'image', label:'🖼️ Imagen'},
  {id:'reel2', label:'🎬 Reel 2'}
];
const LS = { config:'fbcal_config_v1', posts:'fbcal_posts_v1', user:'fbcal_user_v1', theme:'fbcal_theme_v1' };
let config = load(LS.config, DEFAULT_CONFIG);
let posts = load(LS.posts, {});
let currentDate = todayISO();
let view = 'home';
let fb = { app:null, auth:null, db:null, user:null, ready:false };

function load(k, fallback){ try{ return JSON.parse(localStorage.getItem(k)) ?? fallback }catch{ return fallback } }
function save(k,v){ localStorage.setItem(k, JSON.stringify(v)); }
function idFor(date,page,task){ return `${date}::${page}::${task}`; }
function post(date,page,task){ return posts[idFor(date,page,task)] || {done:false, link:'', note:'', updatedAt:null}; }
function setPost(date,page,task,data){ posts[idFor(date,page,task)] = {...post(date,page,task), ...data, updatedAt:new Date().toISOString()}; save(LS.posts, posts); debouncedCloudSave(); }
function todayISO(){ const d=new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,10); }
function fmtDate(iso, long=true){ const d = new Date(iso+'T12:00:00'); return d.toLocaleDateString('es-ES', long?{weekday:'long', day:'numeric', month:'long', year:'numeric'}:{day:'numeric', month:'short'}); }
function pct(a,b){ return b?Math.round(a*100/b):0; }
function escapeHtml(s){ return String(s??'').replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function pageTypeClass(p){ return p.type === 'PRIORIDAD' ? 'prio':'maint'; }
function dayStats(date){ let done=0,total=config.pages.length*3, completePages=0; for(const p of config.pages){ let pd=0; for(const t of TASKS){ if(post(date,p.name,t.id).done){ done++; pd++; } } if(pd===3) completePages++; } return {done,total,completePages,percent:pct(done,total)}; }
function rangeDates(daysBack, end=currentDate){ const arr=[]; const d=new Date(end+'T12:00:00'); for(let i=daysBack-1;i>=0;i--){ const x=new Date(d); x.setDate(d.getDate()-i); arr.push(x.toISOString().slice(0,10)); } return arr; }
function aggregate(dates){ let done=0,total=0,complete=0; for(const d of dates){ const s=dayStats(d); done+=s.done; total+=s.total; complete+=s.completePages; } return {done,total,complete,percent:pct(done,total)}; }
function streak(){ let count=0; const d=new Date(currentDate+'T12:00:00'); while(true){ const iso=d.toISOString().slice(0,10); const s=dayStats(iso); if(s.total && s.done===s.total){ count++; d.setDate(d.getDate()-1); } else break; } return count; }
function bestPage(){ let best={name:'-', percent:0}; for(const p of config.pages){ let done=0,total=0; for(const k in posts){ const parts=k.split('::'); if(parts[1]===p.name){ total++; if(posts[k].done) done++; } } const val=pct(done,total); if(total && val>=best.percent) best={name:p.name, percent:val}; } return best; }

async function initFirebase(){
  if(!firebaseEnabled) return;
  try{
    const appMod = await import('https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js');
    const authMod = await import('https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js');
    const fsMod = await import('https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js');
    fb.app = appMod.initializeApp(firebaseConfig); fb.auth = authMod; fb.fs = fsMod; fb.db = fsMod.getFirestore(fb.app);
    authMod.onAuthStateChanged(authMod.getAuth(fb.app), async user => { fb.user=user; if(user) await cloudLoad(); render(); });
    fb.ready = true;
  }catch(e){ console.warn('Firebase no cargó:', e); }
}
async function login(){
  if(!firebaseEnabled || !fb.ready){ localStorage.setItem(LS.user, JSON.stringify({displayName:'Modo local', local:true})); render(); return; }
  const provider = new fb.auth.GoogleAuthProvider();
  await fb.auth.signInWithPopup(fb.auth.getAuth(fb.app), provider);
}
async function logout(){ if(fb.user) await fb.auth.signOut(fb.auth.getAuth(fb.app)); localStorage.removeItem(LS.user); render(); }
async function cloudLoad(){ if(!fb.user) return; const ref=fb.fs.doc(fb.db,'users',fb.user.uid); const snap=await fb.fs.getDoc(ref); if(snap.exists()){ const data=snap.data(); config=data.config||config; posts=data.posts||posts; save(LS.config,config); save(LS.posts,posts); } else await cloudSave(); }
let cloudTimer=null; function debouncedCloudSave(){ clearTimeout(cloudTimer); cloudTimer=setTimeout(cloudSave,800); }
async function cloudSave(){ if(!fb.user||!fb.db) return; await fb.fs.setDoc(fb.fs.doc(fb.db,'users',fb.user.uid),{config,posts,updatedAt:new Date().toISOString()},{merge:true}); }

function shell(content){
  const theme = localStorage.getItem(LS.theme) || config.theme || 'light';
  document.documentElement.dataset.theme = theme;
  const user = fb.user || load(LS.user, null);
  document.getElementById('app').innerHTML = `<main class="app">
    <div class="topbar"><div class="brand"><div class="logo">FB</div><div><div class="title">Gestor de publicaciones</div><div class="subtitle">Reels, imágenes, links y progreso diario</div></div></div>
    <div class="userbox"><span class="pill">${firebaseEnabled ? (fb.user?'☁️ Sincronizado':'☁️ Firebase listo') : '💾 Modo local'}</span><button class="btn secondary" id="themeBtn">${theme==='dark'?'☀️ Claro':'🌙 Oscuro'}</button><button class="btn secondary" id="loginBtn">${user?'Salir':'Google / local'}</button></div></div>
    ${content}
    <nav class="bottomnav"><button class="navbtn ${view==='home'?'active':''}" data-view="home">🏠<br>Inicio</button><button class="navbtn ${view==='calendar'?'active':''}" data-view="calendar">📅<br>Calendario</button><button class="navbtn ${view==='stats'?'active':''}" data-view="stats">📊<br>Stats</button><button class="navbtn ${view==='settings'?'active':''}" data-view="settings">⚙️<br>Ajustes</button></nav>
  </main>`;
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view; render();});
  document.getElementById('themeBtn').onclick=()=>{ const n=(document.documentElement.dataset.theme==='dark')?'light':'dark'; localStorage.setItem(LS.theme,n); config.theme=n; save(LS.config,config); render(); };
  document.getElementById('loginBtn').onclick=()=>{ const user = fb.user || load(LS.user,null); user ? logout() : login(); };
}
function renderHome(){ const s=dayStats(currentDate); const week=aggregate(rangeDates(7)); shell(`<section class="card hero"><div><div class="subtitle">📅 Hoy</div><div class="date">${fmtDate(currentDate)}</div><div class="progressbar"><span style="width:${s.percent}%"></span></div><b>${s.percent}%</b> · ${s.done} / ${s.total} publicaciones <span class="pill">🔥 Racha: ${streak()} días</span></div><input type="date" id="datePick" value="${currentDate}"></section>
  <section class="metricrow"><div class="metric"><b>${s.completePages}/${config.pages.length}</b><span>Páginas completas hoy</span></div><div class="metric"><b>${week.percent}%</b><span>Semana</span></div><div class="metric"><b>${aggregate(rangeDates(30)).percent}%</b><span>Últimos 30 días</span></div><div class="metric"><b>${bestPage().name}</b><span>🏆 más constante</span></div></section>
  <div class="sectionTitle"><h2>Publicaciones del día</h2><div class="actions"><button class="btn secondary" id="printBtn">Imprimir</button><button class="btn" id="addPageBtn">➕ Nueva página</button></div></div><div class="pageList">${config.pages.map((p,i)=>pageCard(p,i)).join('')}</div>`); attachHome(); }
function pageCard(p,i){ const doneCount = TASKS.filter(t=>post(currentDate,p.name,t.id).done).length; return `<article class="pageCard ${pageTypeClass(p)}"><div class="pageHead"><div><div class="pageName">${escapeHtml(p.name)}</div><span class="subtitle">${escapeHtml(p.type)} · ${doneCount}/3</span></div><span class="tag">${doneCount===3?'✅ Completa':'🟡 Pendiente'}</span></div><div class="checks">${TASKS.map(t=>`<label class="check"><input type="checkbox" data-page="${escapeHtml(p.name)}" data-task="${t.id}" ${post(currentDate,p.name,t.id).done?'checked':''}> ${t.label}</label>`).join('')}</div><div class="fields"><div class="field"><label>🔗 Link Facebook</label><input data-link="${escapeHtml(p.name)}" value="${escapeHtml(firstLink(currentDate,p.name))}" placeholder="Pega aquí el enlace publicado"></div><div class="field"><label>📝 Notas</label><textarea data-note="${escapeHtml(p.name)}" placeholder="Notas">${escapeHtml(firstNote(currentDate,p.name))}</textarea></div></div></article>`; }
function firstLink(date,page){ return TASKS.map(t=>post(date,page,t.id).link).find(Boolean)||'' } function firstNote(date,page){ return TASKS.map(t=>post(date,page,t.id).note).find(Boolean)||'' }
function attachHome(){ document.getElementById('datePick').onchange=e=>{currentDate=e.target.value; render();}; document.getElementById('printBtn').onclick=()=>window.print(); document.getElementById('addPageBtn').onclick=()=>{ const name=prompt('Nombre de la página'); if(name){config.pages.push({name,type:'Mantener'}); save(LS.config,config); cloudSave(); render();} }; document.querySelectorAll('input[type=checkbox][data-page]').forEach(cb=>cb.onchange=e=>{ setPost(currentDate,e.target.dataset.page,e.target.dataset.task,{done:e.target.checked}); render(); }); document.querySelectorAll('[data-link]').forEach(el=>el.oninput=e=>{ for(const t of TASKS) setPost(currentDate,e.target.dataset.link,t.id,{link:e.target.value}); }); document.querySelectorAll('[data-note]').forEach(el=>el.oninput=e=>{ for(const t of TASKS) setPost(currentDate,e.target.dataset.note,t.id,{note:e.target.value}); }); }
function renderCalendar(){ const d=new Date(currentDate+'T12:00:00'); const y=d.getFullYear(), m=d.getMonth(); const first=new Date(y,m,1); const start=(first.getDay()+6)%7; const last=new Date(y,m+1,0).getDate(); let cells=''; ['L','M','M','J','V','S','D'].forEach(x=>cells+=`<div class="dow">${x}</div>`); for(let i=0;i<start;i++) cells+='<div></div>'; for(let day=1;day<=last;day++){ const iso=new Date(y,m,day,12).toISOString().slice(0,10); const s=dayStats(iso); const cls=s.done===s.total?'ok':s.done?'partial':'bad'; cells+=`<button class="day ${cls} ${iso===currentDate?'today':''}" data-date="${iso}"><b>${day}</b><br>${s.done===s.total?'✅':s.done?'🟡':'❌'}</button>`; } shell(`<section class="card"><div class="sectionTitle"><h2>📅 ${d.toLocaleDateString('es-ES',{month:'long',year:'numeric'})}</h2><input type="month" id="monthPick" value="${currentDate.slice(0,7)}"></div><div class="calendar">${cells}</div></section>`); document.getElementById('monthPick').onchange=e=>{currentDate=e.target.value+'-01'; render();}; document.querySelectorAll('[data-date]').forEach(b=>b.onclick=()=>{currentDate=b.dataset.date; view='home'; render();}); }
function renderStats(){ const today=dayStats(currentDate), week=aggregate(rangeDates(7)), month=aggregate(rangeDates(30)), all=aggregate(Object.keys(posts).map(k=>k.split('::')[0]).filter((v,i,a)=>a.indexOf(v)===i)); const best=bestPage(); shell(`<section class="grid"><div class="card"><h2>📊 Estadísticas</h2><div class="statsGrid"><div class="metric"><div class="statBig">${today.percent}%</div><span>Hoy · ${today.done}/${today.total}</span></div><div class="metric"><div class="statBig">${week.percent}%</div><span>Semana · ${week.done}/${week.total}</span></div><div class="metric"><div class="statBig">${month.percent}%</div><span>30 días · ${month.done}/${month.total}</span></div><div class="metric"><div class="statBig">${all.done}</div><span>Total publicado</span></div></div><h3>🏆 Mejor página</h3><p><b>${escapeHtml(best.name)}</b> — ${best.percent}%</p></div><div class="card"><h2>🔎 Buscar publicaciones</h2><div class="searchbar"><input id="q" placeholder="Página, link o nota"><button class="btn" id="go">Buscar</button></div><div id="results"></div></div></section>`); document.getElementById('go').onclick=search; document.getElementById('q').onkeydown=e=>{if(e.key==='Enter')search()}; }
function search(){ const q=document.getElementById('q').value.toLowerCase(); const res=[]; for(const [k,v] of Object.entries(posts)){ const [date,page,task]=k.split('::'); if(page.toLowerCase().includes(q)||(v.link||'').toLowerCase().includes(q)||(v.note||'').toLowerCase().includes(q)) res.push({date,page,task,...v}); } document.getElementById('results').innerHTML=res.slice(0,80).map(r=>`<div class="result"><b>${fmtDate(r.date,false)} · ${escapeHtml(r.page)} · ${r.task}</b><br>${r.done?'✅':'☐'} ${escapeHtml(r.link||'')}<br><span class="subtitle">${escapeHtml(r.note||'')}</span></div>`).join('')||'<p class="subtitle">Sin resultados.</p>'; }
function renderSettings(){ shell(`<section class="card settings"><h2>⚙️ Configuración</h2><div class="notice"><b>Firebase es opcional.</b> Ahora funciona en modo local y guarda en este navegador. Cuando pegues tu configuración en <code>js/firebase.js</code>, se activa Google + nube.</div><div class="fields"><div class="field"><label>Hora Reel 1</label><input type="time" id="t1" value="${config.times.reel1}"></div><div class="field"><label>Hora Imagen</label><input type="time" id="t2" value="${config.times.image}"></div><div class="field"><label>Hora Reel 2</label><input type="time" id="t3" value="${config.times.reel2}"></div><div class="field"><label>Fecha inicial</label><input type="date" id="startDate" value="${config.startDate}"></div></div><h3>Páginas</h3><div class="pageList">${config.pages.map((p,i)=>`<div class="pageCard"><div class="fields"><div class="field"><label>Nombre</label><input data-pname="${i}" value="${escapeHtml(p.name)}"></div><div class="field"><label>Tipo</label><select data-ptype="${i}"><option ${p.type==='PRIORIDAD'?'selected':''}>PRIORIDAD</option><option ${p.type==='Mantener'?'selected':''}>Mantener</option></select></div></div><button class="btn danger" data-del="${i}">Eliminar</button></div>`).join('')}</div><div class="actions"><button class="btn" id="saveCfg">Guardar ajustes</button><button class="btn secondary" id="exportBtn">Exportar respaldo</button><label class="btn secondary">Importar respaldo <input class="fileInput" id="importFile" type="file" accept="application/json"></label><button class="btn danger" id="resetBtn">Borrar todo</button></div></section>`); attachSettings(); }
function attachSettings(){ document.getElementById('saveCfg').onclick=()=>{ config.times={reel1:t1.value,image:t2.value,reel2:t3.value}; config.startDate=startDate.value; document.querySelectorAll('[data-pname]').forEach(inp=>config.pages[+inp.dataset.pname].name=inp.value); document.querySelectorAll('[data-ptype]').forEach(sel=>config.pages[+sel.dataset.ptype].type=sel.value); save(LS.config,config); cloudSave(); alert('Guardado'); render(); }; document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{ if(confirm('Eliminar página?')){config.pages.splice(+b.dataset.del,1); save(LS.config,config); render();} }); document.getElementById('exportBtn').onclick=()=>{ const blob=new Blob([JSON.stringify({config,posts},null,2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='respaldo-gestor-publicaciones.json'; a.click(); URL.revokeObjectURL(a.href); }; document.getElementById('importFile').onchange=e=>{ const f=e.target.files[0]; if(!f)return; const r=new FileReader(); r.onload=()=>{ const data=JSON.parse(r.result); config=data.config||config; posts=data.posts||posts; save(LS.config,config); save(LS.posts,posts); cloudSave(); render(); }; r.readAsText(f); }; document.getElementById('resetBtn').onclick=()=>{ if(confirm('Borrar toda la data local?')){posts={}; save(LS.posts,posts); render();} }; }
function render(){ if(view==='home') return renderHome(); if(view==='calendar') return renderCalendar(); if(view==='stats') return renderStats(); if(view==='settings') return renderSettings(); }
if('serviceWorker' in navigator) navigator.serviceWorker.register('./service-worker.js').catch(console.warn);
await initFirebase(); render();
