const $ = (id) => document.getElementById(id);
const BACKEND_URL = 'https://aistudywala-backend.onrender.com';

// ---- Admin login gate ----
// Every admin endpoint on the backend (question bank, test builder, AI
// generation, activity log) now requires this key as X-Admin-Key — set on
// the server as ADMIN_SECRET. It is kept only in sessionStorage (cleared
// when the tab closes), never localStorage, so it doesn't linger on a
// shared computer.
const ADMIN_KEY_STORAGE = 'asp_admin_key';
function getAdminKey(){ return sessionStorage.getItem(ADMIN_KEY_STORAGE) || ''; }
function adminHeaders(extra={}){ return { ...extra, 'X-Admin-Key': getAdminKey() }; }
async function verifyAdminKey(key){
  try {
    const res = await fetch(`${BACKEND_URL}/api/admin/login`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ key }) });
    return res.ok;
  } catch { return false; }
}
function hideAdminGate(){ const g = document.getElementById('adminLoginGate'); if (g) g.remove(); }
async function initAdminGate(){
  const saved = getAdminKey();
  if (saved && await verifyAdminKey(saved)) { hideAdminGate(); return; }
  sessionStorage.removeItem(ADMIN_KEY_STORAGE);
  const form = document.getElementById('adminLoginForm');
  const input = document.getElementById('adminPasswordInput');
  const err = document.getElementById('adminLoginError');
  if (!form) { hideAdminGate(); return; } // gate markup missing — don't lock the admin out
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = input.value;
    err.textContent = 'Checking…';
    const ok = await verifyAdminKey(key);
    if (ok) { sessionStorage.setItem(ADMIN_KEY_STORAGE, key); hideAdminGate(); renderDashboard(); checkHealth(); }
    else { err.textContent = 'Incorrect password, or the server has no ADMIN_SECRET set yet.'; }
  });
}
initAdminGate();

const store = {
  get(key, fallback=[]) { try { return JSON.parse(localStorage.getItem('asp_'+key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { localStorage.setItem('asp_'+key, JSON.stringify(value)); }
};
let generated = [];
let aiConfigured = false;
let dbConfigured = false;
let automationConfigured = false;
let remoteRuns = null;
let remoteQuestions = null; // populated from backend when dbConfigured
let remoteTests = null;
const demoQuestions = [
  {question:'Which state of matter has a fixed shape and fixed volume?',questionHi:'पदार्थ की किस अवस्था का आकार और आयतन निश्चित होता है?',options:['Solid','Liquid','Gas','Plasma'],optionsHi:['ठोस','द्रव','गैस','प्लाज़्मा'],correctIndex:0,explanation:'Solids have a definite shape and a definite volume because their particles are closely packed.',explanationHi:'ठोस पदार्थों के कण पास-पास व्यवस्थित होते हैं, इसलिए उनका आकार और आयतन निश्चित होता है।',difficulty:'Easy',topic:'States of matter'},
  {question:'The change of a liquid into vapour at its surface is called:',questionHi:'द्रव का उसकी सतह से वाष्प में बदलना कहलाता है:',options:['Condensation','Evaporation','Freezing','Sublimation'],optionsHi:['संघनन','वाष्पीकरण','जमना','उर्ध्वपातन'],correctIndex:1,explanation:'Evaporation is a surface phenomenon in which particles escape from a liquid into the vapour state.',explanationHi:'वाष्पीकरण सतह पर होने वाली प्रक्रिया है, जिसमें द्रव के कण वाष्प अवस्था में चले जाते हैं।',difficulty:'Medium',topic:'Change of state'},
  {question:'Which factor generally increases the rate of evaporation?',questionHi:'कौन-सा कारक सामान्यतः वाष्पीकरण की दर बढ़ाता है?',options:['Lower temperature','Higher humidity','Larger surface area','Lower wind speed'],optionsHi:['कम तापमान','अधिक आर्द्रता','अधिक सतही क्षेत्रफल','कम हवा की गति'],correctIndex:2,explanation:'A larger surface area allows more liquid particles to escape from the surface at the same time.',explanationHi:'अधिक सतही क्षेत्रफल होने पर एक ही समय में अधिक द्रव कण सतह से बाहर निकल सकते हैं।',difficulty:'Medium',topic:'Evaporation'},
  {question:'Which process changes water vapour into liquid water?',questionHi:'जलवाष्प को द्रव जल में बदलने वाली प्रक्रिया कौन-सी है?',options:['Melting','Sublimation','Condensation','Evaporation'],optionsHi:['गलन','उर्ध्वपातन','संघनन','वाष्पीकरण'],correctIndex:2,explanation:'Condensation occurs when water vapour loses energy and changes into liquid water.',explanationHi:'जब जलवाष्प ऊर्जा खोकर द्रव जल में बदलती है, तो इस प्रक्रिया को संघनन कहते हैं।',difficulty:'Easy',topic:'Change of state'},
  {question:'Why does evaporation cause cooling?',questionHi:'वाष्पीकरण से ठंडक क्यों उत्पन्न होती है?',options:['All particles stop moving','Higher-energy particles escape from the liquid','The liquid gains heat from air','The mass of liquid increases'],optionsHi:['सभी कण चलना बंद कर देते हैं','अधिक ऊर्जा वाले कण द्रव से बाहर निकल जाते हैं','द्रव हवा से ऊष्मा लेता है','द्रव का द्रव्यमान बढ़ता है'],correctIndex:1,explanation:'Higher-energy particles escape, lowering the average kinetic energy of the remaining liquid and producing cooling.',explanationHi:'अधिक ऊर्जा वाले कण बाहर निकल जाते हैं, जिससे बचे हुए द्रव की औसत गतिज ऊर्जा घटती है और ठंडक महसूस होती है।',difficulty:'Hard',topic:'Evaporation'}
];
function escapeHtml(s='') { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
// "COMP" is the grade value used for the Competitive Exams option (Bank
// Exam / NEET / IIT / JEE / etc. — see curriculum-data.js) — show it as a
// label instead of the literal "Class COMP" wherever a grade is displayed.
function formatGradeLabel(g){ return String(g) === 'COMP' ? 'Competitive Exams' : `Class ${escapeHtml(String(g ?? '—'))}`; }

// ---- Cascading Board / Class / Subject / Chapter / Topic ----
// Factory so the same cascading logic can drive both the AI Content
// Generator form (ids: board/grade/stream/subject/chapter/topic) and the
// Test Builder form (ids: testBoard/testGrade/testStream/.../testTopic).
function makeCascade(ids){
  function currentGrade(){ return Number($(ids.grade).value); }
  function populateBoards(){
    $(ids.board).innerHTML = CURRICULUM.BOARDS.map(b=>`<option value="${escapeHtml(b.code)}">${escapeHtml(b.name)}</option>`).join('');
  }
  function populateSubjects(){
    const isCompetitive = $(ids.grade).value === 'COMP';
    const g = currentGrade();
    const isSenior = !isCompetitive && g >= 11;
    $(ids.streamField).hidden = !isSenior;
    let list;
    if (isCompetitive) { list = CURRICULUM.COMPETITIVE_EXAMS; }
    else if (isSenior) { list = CURRICULUM.STREAMS[$(ids.stream).value] || CURRICULUM.STREAMS.Science; }
    else { list = CURRICULUM.getSubjects(g).General; }
    $(ids.subject).innerHTML = list.map(s=>`<option>${escapeHtml(s)}</option>`).join('');
    populateChapters();
  }
  function populateChapters(){
    const g = currentGrade(), subject = $(ids.subject).value;
    const list = CURRICULUM.getChapters(g, subject);
    if (list && list.length) {
      $(ids.chapterOtherField).hidden = true;
      $(ids.chapter).innerHTML = list.map(c=>`<option value="${escapeHtml(c.chapter)}">${escapeHtml(c.chapter)}</option>`).join('') + '<option value="__other__">Other (type manually)</option>';
    } else {
      $(ids.chapter).innerHTML = '<option value="__other__">Other (type manually)</option>';
      $(ids.chapterOtherField).hidden = false;
    }
    populateTopics();
  }
  function populateTopics(){
    const g = currentGrade(), subject = $(ids.subject).value, chapterVal = $(ids.chapter).value;
    const list = CURRICULUM.getChapters(g, subject);
    const entry = list && list.find(c=>c.chapter===chapterVal);
    const topics = (entry && entry.topics && entry.topics.length) ? entry.topics : [];
    const whole = 'General / whole chapter';
    $(ids.topic).innerHTML = [whole, ...topics].map(t=>`<option>${escapeHtml(t)}</option>`).join('');
    $(ids.chapterOtherField).hidden = chapterVal !== '__other__';
  }
  $(ids.grade).addEventListener('change', populateSubjects);
  $(ids.stream).addEventListener('change', populateSubjects);
  $(ids.subject).addEventListener('change', populateChapters);
  $(ids.chapter).addEventListener('change', populateTopics);
  populateBoards();
  populateSubjects();
  return { populateBoards, populateSubjects, populateChapters, populateTopics, currentGrade };
}
const generatorCascade = makeCascade({board:'board',grade:'grade',stream:'stream',streamField:'streamField',subject:'subject',chapter:'chapter',chapterOtherField:'chapterOtherField',topic:'topic'});
const testCascade = makeCascade({board:'testBoard',grade:'testGrade',stream:'testStream',streamField:'testStreamField',subject:'testSubject',chapter:'testChapter',chapterOtherField:'testChapterOtherField',topic:'testTopic'});
const contentCascade = $('contentBoard') ? makeCascade({board:'contentBoard',grade:'contentGrade',stream:'contentStream',streamField:'contentStreamField',subject:'contentSubject',chapter:'contentChapter',chapterOtherField:'contentChapterOtherField',topic:'contentTopic'}) : null;
function currentGrade(){ return generatorCascade.currentGrade(); }
function toast(message) { const el=$('toast'); el.textContent=message; el.classList.add('show'); clearTimeout(window.__toastTimer); window.__toastTimer=setTimeout(()=>el.classList.remove('show'),3200); }
function go(page) {
  document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+page));
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
  const labels={dashboard:'Overview',generator:'AI Content Generator',questions:'Question Bank',content:'Study Content',tests:'Test Builder',automation:'Automation',students:'Students',settings:'Settings'};
  $('crumbPage').textContent=labels[page]||'Overview'; $('pageTitle').innerHTML=page==='dashboard'?'Good evening, Admin <span>✦</span>':labels[page];
  if(page==='questions') renderQuestions(); if(page==='tests') renderTests(); if(page==='dashboard'){ renderDashboard(); loadAnalytics(); } if(page==='automation') renderAutomation(); if(page==='content') renderContent(); if(page==='students') loadStudents();
  window.scrollTo({top:0,behavior:'smooth'});
}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));
document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.goto)));
function getQuestions(){ if(dbConfigured && remoteQuestions) return remoteQuestions; return store.get('questions',[]); }
function getTests(){ if(dbConfigured && remoteTests) return remoteTests; return store.get('tests',[]); }
function renderDashboard(){
 const qs=getQuestions(), runs=store.get('runs',[]), tests=getTests();
 $('statQuestions').textContent=qs.length.toLocaleString('en-IN'); $('statRuns').textContent=runs.length; $('statReview').textContent=qs.filter(q=>q.status!=='Published').length; $('statTests').textContent=tests.length;
 $('progressCount').textContent=qs.length.toLocaleString('en-IN'); $('progressBar').style.width=Math.min(100,qs.length/1000000*100)+'%'; $('progressPct').textContent=(qs.length/1000000*100).toFixed(3)+'% complete';
 const recent=[...runs].reverse().slice(0,4); $('recentActivity').innerHTML=recent.length?recent.map(r=>`<div class="activity-row"><span class="activity-dot">✧</span><div><b>${escapeHtml(r.title)}</b><small>${escapeHtml(r.when)} · ${r.count} questions · ${escapeHtml(r.mode)}</small></div><span class="draft-tag">${escapeHtml(r.status)}</span></div>`).join(''):'<div class="empty-state compact"><span>◷</span><b>No activity yet</b><small>Your generation and publishing activity will appear here.</small></div>';
}

// ---- Analytics (Overview page: students/plan split, daily activity, bank status) ----
async function loadAnalytics(){
  if (!dbConfigured) return; // offline/local-only mode has no students or shared bank to report on
  try {
    const res = await fetch(`${BACKEND_URL}/api/analytics`, { headers: adminHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not load analytics');
    $('statTotalStudents').textContent = data.totalStudents.toLocaleString('en-IN');
    $('statPremiumStudents').textContent = data.premiumStudents.toLocaleString('en-IN');
    $('statFreeStudents').textContent = data.freeStudents.toLocaleString('en-IN');
    $('statPublishedQuestions').textContent = (data.questionStatusCounts.Published || 0).toLocaleString('en-IN');
    const maxAttempts = Math.max(1, ...data.dailyActivity.map(d => d.attempts));
    $('analyticsActivityChart').innerHTML = data.dailyActivity.map(d => {
      const pct = Math.round((d.attempts / maxAttempts) * 100);
      const dt = new Date(d.date + 'T00:00:00Z');
      return `<div class="bar-col"><span class="pct">${d.attempts}</span><div class="bar" style="height:${Math.max(3, pct)}%"></div><span class="date">${dt.getUTCDate()}/${dt.getUTCMonth() + 1}</span></div>`;
    }).join('');
    const statusOrder = ['Published', 'Needs review', 'Draft', 'Rejected'];
    const total = Object.values(data.questionStatusCounts).reduce((a, b) => a + b, 0) || 1;
    $('analyticsStatusBreakdown').innerHTML = statusOrder.filter(s => data.questionStatusCounts[s]).map(s =>
      `<div class="status-breakdown-row"><b>${escapeHtml(s)}</b><span>${data.questionStatusCounts[s]} · ${Math.round(data.questionStatusCounts[s] / total * 100)}%</span></div>`
    ).join('') || '<div class="empty-state compact"><span>☷</span><b>No questions yet</b></div>';
  } catch (err) {
    $('analyticsActivityChart').innerHTML = `<div class="empty-state compact"><span>⚠</span><b>Could not load analytics</b><small>${escapeHtml(err.message || 'unknown error')}</small></div>`;
  }
}

// ---- Students (Freemium plan management) ----
let students = [];
async function loadStudents(){
  if (!dbConfigured) { $('studentsEmpty').style.display = 'flex'; $('studentsEmpty').querySelector('b').textContent = 'Backend not connected'; return; }
  try {
    const res = await fetch(`${BACKEND_URL}/api/admin/students`, { headers: adminHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not load students');
    students = data.students;
    renderStudents();
  } catch (err) { toast('Could not load students: ' + (err.message || 'unknown error')); }
}
function renderStudents(){
  const term = ($('studentSearch').value || '').toLowerCase();
  const planFilter = $('studentPlanFilter').value;
  const filtered = students.filter(s =>
    (planFilter === 'all' || s.plan === planFilter) &&
    (!term || (s.email || '').toLowerCase().includes(term)));
  $('studentRows').innerHTML = filtered.map(s => `
    <tr><td>${escapeHtml(s.email || '—')}</td>
    <td>${s.grade ? 'Class ' + escapeHtml(String(s.grade)) : '—'}${s.board ? ' · ' + escapeHtml(s.board) : ''}</td>
    <td>${s.createdAt ? new Date(s.createdAt).toLocaleDateString() : '—'}</td>
    <td><span class="status-pill ${s.plan === 'premium' ? 'published' : 'draft'}">${s.plan === 'premium' ? 'Premium' : 'Free'}</span></td>
    <td><button class="plan-toggle ${s.plan === 'premium' ? '' : 'premium'}" data-id="${escapeHtml(s.id)}" data-plan="${s.plan === 'premium' ? 'free' : 'premium'}">${s.plan === 'premium' ? 'Move to Free' : 'Grant Premium'}</button></td></tr>`
  ).join('');
  $('studentsEmpty').style.display = filtered.length ? 'none' : 'flex';
  $('studentRows').querySelectorAll('button[data-id]').forEach(btn => btn.addEventListener('click', async () => {
    const original = btn.textContent; btn.disabled = true; btn.textContent = 'Saving…';
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/students/${btn.dataset.id}/plan`, {
        method: 'POST', headers: adminHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ plan: btn.dataset.plan })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update plan');
      toast(`Plan updated to ${data.plan === 'premium' ? 'Premium' : 'Free'}.`);
      await loadStudents();
    } catch (err) { toast('Could not update plan: ' + (err.message || 'unknown error')); btn.disabled = false; btn.textContent = original; }
  }));
}
$('studentSearch')?.addEventListener('input', renderStudents);
$('studentPlanFilter')?.addEventListener('change', renderStudents);
// The only offline sample content is a fixed 5-question Class 9 Science set
// (States of Matter). Honesty matters more than volume here: for any other
// subject we do NOT relabel that Science content as if it matched — that
// would show a student reviewing Hindi or Math a set of chemistry questions
// wearing the wrong subject's name. Science gets the real cycled sample
// (capped at the 5 distinct questions, never silently repeated past that to
// fake variety); every other subject gets a single, clearly-flagged notice
// instead of fabricated content.
function makeDemoQuestions(n, meta){
  const isScience = String(meta.subject||'').trim().toLowerCase() === 'science';
  if (!isScience) {
    return [{
      id: crypto.randomUUID(), board: meta.board, grade: meta.grade, subject: meta.subject, chapter: meta.chapter,
      language: meta.language, status: 'Draft', source: 'Demo sample',
      question: `Offline demo content is not available for ${meta.subject} yet — this placeholder is shown instead of mislabeling unrelated Science sample questions as ${meta.subject}.`,
      questionHi: `${meta.subject} के लिए अभी ऑफ़लाइन डेमो सामग्री उपलब्ध नहीं है — गलत विषय पर Science के नमूना प्रश्न दिखाने के बजाय यह सूचना दिखाई जा रही है।`,
      options: ['Use "Generate with AI" for real questions', 'Try again later', 'N/A', 'N/A'],
      optionsHi: ['वास्तविक प्रश्नों के लिए "Generate with AI" उपयोग करें', 'बाद में पुनः प्रयास करें', 'लागू नहीं', 'लागू नहीं'],
      correctIndex: 0, explanation: 'This is a placeholder notice, not a real question — please do not publish it.',
      explanationHi: 'यह केवल एक सूचना है, वास्तविक प्रश्न नहीं — कृपया इसे प्रकाशित न करें।',
      difficulty: meta.difficulty || 'Easy', topic: meta.chapter, reviewNote: 'Placeholder — not a real question for this subject.',
      createdAt: new Date().toISOString()
    }];
  }
  const count = Math.min(n, demoQuestions.length);
  return demoQuestions.slice(0, count).map(q => ({...q,id:crypto.randomUUID(),board:meta.board,grade:meta.grade,subject:meta.subject,chapter:meta.chapter,language:meta.language,status:'Draft',source:'Demo sample',createdAt:new Date().toISOString()}));
}
function getMeta(){
  const chapter = $('chapter').value === '__other__' ? $('chapterOther').value.trim() : $('chapter').value;
  const topicVal = $('topic').value;
  return {
    board:$('board').value, grade:$('grade').value, subject:$('subject').value.trim(), chapter,
    topic: topicVal && !topicVal.startsWith('General') ? topicVal : '',
    language:$('language').value, difficulty:$('difficulty').value, count:Number($('count').value)
  };
}
function getContentTypes(){
  const types=[];
  if ($('ctMCQ').checked) types.push('MCQ');
  if ($('ctNotes').checked) types.push('Notes');
  if ($('ctShort').checked) types.push('Short Answer');
  if ($('ctLong').checked) types.push('Long Answer');
  return types;
}
function showGenerated(list, mode){generated=list; $('generationResult').hidden=false; $('generationSummary').textContent=`${list.length} questions · ${mode} · ${getMeta().board} / ${formatGradeLabel(getMeta().grade)} / ${getMeta().subject}`; $('generatedList').innerHTML=list.map((q,i)=>`<article class="generated-question"><div class="q-top"><span>QUESTION ${String(i+1).padStart(2,'0')}</span><span class="level ${String(q.difficulty||'Medium').toLowerCase()}">${escapeHtml(q.difficulty||'Medium')}</span></div><b>${escapeHtml(q.question)}</b>${q.questionHi?`<p class="hindi">${escapeHtml(q.questionHi)}</p>`:''}<div class="option-grid">${q.options.map((o,j)=>`<div class="option ${j===q.correctIndex?'correct':''}"><span>${'ABCD'[j]}</span>${escapeHtml(o)}</div>`).join('')}</div><div class="explanation"><b>Correct answer: ${'ABCD'[q.correctIndex]}</b><p>${escapeHtml(q.explanation||'')}</p>${q.explanationHi?`<p class="hindi">${escapeHtml(q.explanationHi)}</p>`:''}</div></article>`).join(''); $('generationResult').scrollIntoView({behavior:'smooth',block:'start'});}
$('demoGenerate').addEventListener('click',()=>{if(!$('generatorForm').reportValidity())return;const m=getMeta(),list=makeDemoQuestions(m.count,m);showGenerated(list,'Demo data');addRun(m,list.length,'Demo','Draft');toast('Demo questions created. Save them to add to your bank.');});
$('generatorForm').addEventListener('submit', async e => {
  e.preventDefault();
  if(!$('generatorForm').reportValidity()) return;
  if(!aiConfigured){
    toast('Live AI backend is not reachable right now. Use "Create demo questions" instead.');
    $('generatorHint').textContent='The live AI backend could not be reached. It may be waking up (free hosting sleeps when idle) — try again in a moment, or use "Create demo questions".';
    return;
  }
  const m = getMeta();
  const types = getContentTypes();
  if (!types.length) { toast('Pick at least one content type to generate.'); return; }
  const useBulk = m.count > 30 || types.length > 1 || !types.includes('MCQ');
  if (useBulk) return runBulkGeneration(m, types);

  const btn = $('aiGenerate'); const original = btn.textContent; btn.disabled = true; btn.textContent = 'Generating…';
  try {
    const res = await fetch(`${BACKEND_URL}/api/generate`, {
      method: 'POST', headers: adminHeaders({'Content-Type':'application/json'}),
      body: JSON.stringify({board:m.board, grade:m.grade, subject:m.subject, chapter:m.chapter, topic:m.topic, language:m.language, difficulty:m.difficulty, count:m.count, provider:'gemini'})
    });
    const data = await res.json();
    if(!res.ok || !data.questions || !data.questions.length) throw new Error(data.error || 'AI did not return any valid questions');
    showGenerated(data.questions, data.source || 'AI (Gemini)');
    addRun(m, data.questions.length, data.source || 'AI (Gemini)', 'Draft');
    toast('AI questions generated. Review, then save them to your bank.');
  } catch (err) {
    toast('AI generation failed: ' + (err.message || 'unknown error') + '. You can try again or use demo questions.');
  } finally {
    btn.disabled = false; btn.textContent = original;
  }
});

function runBulkGeneration(m, types){
  const btn = $('aiGenerate'); const original = btn.textContent; btn.disabled = true; btn.textContent = 'Generating…';
  const box = $('bulkProgress'); box.hidden = false;
  $('bulkProgressTitle').textContent = `Generating ${types.join(' + ')}`;
  $('bulkProgressSub').textContent = 'Starting…';
  $('bulkProgressBar').style.width = '0%';
  const params = new URLSearchParams({
    board:m.board, grade:m.grade, subject:m.subject, chapter:m.chapter, topic:m.topic||'',
    language:m.language, difficulty:m.difficulty, count:String(m.count), contentTypes: types.join(','),
    adminKey: getAdminKey() // EventSource can't set custom headers, so the key travels in the query string here
  });
  const es = new EventSource(`${BACKEND_URL}/api/generate/bulk?${params.toString()}`);
  let settled = false;
  const finish = async (msg) => {
    if (settled) return; settled = true;
    es.close(); btn.disabled = false; btn.textContent = original;
    toast(msg);
    await syncQuestionsFromBackend(); await syncRunsFromBackend(); await syncContentFromBackend();
    renderDashboard();
    setTimeout(() => { box.hidden = true; }, 2500);
  };
  es.addEventListener('progress', e => {
    const d = JSON.parse(e.data);
    const pct = d.planned ? Math.min(100, Math.round(d.done / d.planned * 100)) : 0;
    $('bulkProgressBar').style.width = pct + '%';
    $('bulkProgressSub').textContent = `${d.label} · ${pct}% complete`;
  });
  es.addEventListener('done', e => {
    const d = JSON.parse(e.data);
    $('bulkProgressBar').style.width = '100%';
    finish(`Bulk generation complete — ${d.saved} item(s) saved as drafts.`);
  });
  es.addEventListener('error', e => {
    let msg = 'Bulk generation failed.';
    try { msg = JSON.parse(e.data).error || msg; } catch {}
    finish('Bulk generation stopped: ' + msg);
  });
  es.onerror = () => { finish('Connection to the backend was interrupted. Check the Question Bank / Study Content for what was saved before it stopped.'); };
}
function addRun(meta,count,mode,status){const runs=store.get('runs',[]);runs.push({id:crypto.randomUUID(),title:`${meta.subject}: ${meta.chapter}`,when:new Date().toLocaleString(),count,mode,status});store.set('runs',runs);renderDashboard();}
$('saveGenerated').addEventListener('click', async () => {
  if(!generated.length) return;
  const btn = $('saveGenerated'); const original = btn.textContent; btn.disabled = true; btn.textContent = 'Saving…';
  try {
    if (dbConfigured) {
      const m = getMeta();
      const payload = {
        questions: generated.map(q => ({...q, board:m.board, grade:m.grade, subject:m.subject, chapter:m.chapter, language:m.language})),
        run: { title: `${m.subject}: ${m.chapter}`, mode: 'Saved', status: 'Draft' }
      };
      const res = await fetch(`${BACKEND_URL}/api/questions`, {method:'POST', headers: adminHeaders({'Content-Type':'application/json'}), body: JSON.stringify(payload)});
      const data = await res.json();
      if(!res.ok) throw new Error(data.error || 'Save failed');
      await syncQuestionsFromBackend();
      toast('Questions saved to the shared online question bank.');
    } else {
      const qs = getQuestions(); store.set('questions',[...qs,...generated]);
      toast('Questions saved to your local question bank as drafts (backend unavailable).');
    }
    generated = []; $('generationResult').hidden = true; renderDashboard(); go('questions');
  } catch (err) {
    toast('Could not save to the online bank: ' + (err.message || 'unknown error') + '. Saving locally instead.');
    const qs = store.get('questions',[]); store.set('questions',[...qs,...generated]);
    generated = []; $('generationResult').hidden = true; renderDashboard();
  } finally {
    btn.disabled = false; btn.textContent = original;
  }
});
$('discardGenerated').addEventListener('click',()=>{$('generationResult').hidden=true;generated=[];toast('Generated set discarded.');});

// ---- Bulk import: parse MCQs out of an uploaded Word (.docx) file ----
// Supports two answer formats, since admins' source files vary:
//  (1) an inline "Answer: B" / "उत्तर: B" line right after the 4 options, or
//  (2) a separate answer-key table later in the doc (columns matched loosely
//      by header text: प्रश्न/question, विकल्प/option, स्रोत/source) plus an
//      optional numbered source/footnote list ("4. Label" then a line
//      starting with "http..."), as in a typical current-affairs question set.
// Runs entirely in the browser (mammoth.browser.min.js converts the .docx to
// HTML locally) — the file itself never has to be uploaded anywhere.
let importedQuestions = [];
function parseWordQuestionsHtml(html){
  const parsedDoc = new DOMParser().parseFromString(html, 'text/html');
  const children = Array.from(parsedDoc.body.children);
  const blocks = [], answerMap = {}, sourceMap = {};
  const qRe = /^(\d{1,6})[.)]\s*(.+)$/;
  const optRe = /^\(?([A-Da-d])\)?[.)]?\s*(.+)$/;
  const inlineAnsRe = /^(?:correct\s*)?(?:answer|ans|उत्तर)\s*[:\-]?\s*\(?([A-Da-d])\)?/i;

  for (let i = 0; i < children.length; i++) {
    const el = children[i];
    if (el.tagName === 'TABLE') {
      const rows = Array.from(el.querySelectorAll('tr')).map(tr => Array.from(tr.querySelectorAll('td,th')).map(td => (td.textContent || '').replace(/\s+/g, ' ').trim()));
      if (rows.length < 2) continue;
      const header = rows[0].map(h => h.toLowerCase());
      const findCol = (keys) => header.findIndex(h => keys.some(k => h.includes(k)));
      let qCol = findCol(['प्रश्न', 'question']); if (qCol === -1) qCol = 0;
      let letterCol = findCol(['विकल्प', 'option', 'letter']); if (letterCol === -1) letterCol = 1;
      let srcCol = findCol(['स्रोत', 'source', 'ref']);
      for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        const qNum = (row[qCol] || '').trim();
        const letter = (row[letterCol] || '').trim().toUpperCase().replace(/[^A-D]/g, '');
        if (qNum && letter) answerMap[qNum] = { letter, sourceNum: srcCol !== -1 ? (row[srcCol] || '').trim() : '' };
      }
      continue;
    }
    if (el.tagName !== 'P') continue;
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const qm = text.match(qRe);
    if (!qm) continue;
    const opts = []; let j = i + 1;
    while (j < children.length && children[j].tagName === 'P' && opts.length < 4) {
      const t2 = (children[j].textContent || '').replace(/\s+/g, ' ').trim();
      const om = t2.match(optRe);
      if (om) { opts.push(om[2].trim()); j++; } else break;
    }
    if (opts.length === 4) {
      let inlineLetter = null;
      if (j < children.length && children[j].tagName === 'P') {
        const am = (children[j].textContent || '').replace(/\s+/g, ' ').trim().match(inlineAnsRe);
        if (am) { inlineLetter = am[1].toUpperCase(); j++; }
      }
      blocks.push({ num: qm[1], question: qm[2].trim(), options: opts, inlineLetter });
      i = j - 1;
      continue;
    }
    if (opts.length > 0) {
      // Looked like a question (had at least one option-shaped line after
      // it) but not exactly 4 — keep it so it's reported as skipped rather
      // than silently vanishing, instead of guessing at the missing option.
      blocks.push({ num: qm[1], question: qm[2].trim(), options: opts, inlineLetter: null });
      i = j - 1;
      continue;
    }
    // No option-shaped lines followed at all — check whether it's a numbered
    // source/footnote entry instead ("4. Label" then a line that's just a URL).
    const next = children[i + 1];
    if (next && next.tagName === 'P') {
      const t2 = (next.textContent || '').trim();
      if (/^https?:\/\//i.test(t2)) sourceMap[qm[1]] = { label: qm[2].trim(), url: t2 };
    }
  }

  const letters = ['A', 'B', 'C', 'D'];
  const valid = [], invalid = [];
  for (const b of blocks) {
    const fromTable = answerMap[b.num];
    const letter = (fromTable && fromTable.letter) || b.inlineLetter;
    const idx = letter ? letters.indexOf(letter) : -1;
    if (idx === -1 || b.options.length !== 4 || !b.options.every(Boolean)) { invalid.push(b); continue; }
    const src = fromTable && fromTable.sourceNum && sourceMap[fromTable.sourceNum];
    valid.push({
      question: b.question, options: b.options, correctIndex: idx, difficulty: 'Medium',
      explanation: src ? `Source: ${src.label} — ${src.url}` : ''
    });
  }
  return { valid, invalid };
}

// Same loose normalization the backend's own dedupe check uses (lowercase,
// strip punctuation, collapse whitespace) so a trivially-reworded repeat
// still counts as the same question, not just an exact string match.
function normalizeQForDup(s){ return String(s || '').toLowerCase().replace(/[^a-z0-9ऀ-ॿ\s]/g, '').replace(/\s+/g, ' ').trim(); }

let importParseBuckets = { toImport: [], dupBank: [], dupFile: [] };
function splitImportDuplicates(validList){
  const existingNorm = new Set(getQuestions().map(q => normalizeQForDup(q.question)).filter(Boolean));
  const seenInFile = new Set();
  const toImport = [], dupBank = [], dupFile = [];
  for (const q of validList) {
    const norm = normalizeQForDup(q.question);
    if (norm && existingNorm.has(norm)) { dupBank.push(q); continue; }
    if (norm && seenInFile.has(norm)) { dupFile.push(q); continue; }
    if (norm) seenInFile.add(norm);
    toImport.push(q);
  }
  return { toImport, dupBank, dupFile };
}
function renderImportSummary(invalidCount){
  const { toImport, dupBank, dupFile } = importParseBuckets;
  const includeDupes = $('importIncludeDupes').checked;
  const dupCount = dupBank.length + dupFile.length;
  importedQuestions = includeDupes
    ? [...toImport, ...dupBank.map(q => ({ ...q, reviewNote: 'Possible duplicate: already in your question bank' })), ...dupFile.map(q => ({ ...q, reviewNote: 'Possible duplicate: repeated within this file' }))]
    : toImport;
  const parts = [`Found ${toImport.length + dupCount + invalidCount} question(s) in the file`, `${toImport.length} new`];
  if (dupBank.length) parts.push(`${dupBank.length} already in your question bank`);
  if (dupFile.length) parts.push(`${dupFile.length} repeated within the file`);
  if (invalidCount) parts.push(`${invalidCount} skipped (no matching answer or missing option)`);
  $('importSummaryText').textContent = parts[0] + ': ' + parts.slice(1).join(', ') + (dupCount ? (includeDupes ? ' — duplicates will be imported too (flagged for review).' : ' — duplicates are excluded by default.') : '.');
  $('importDupRow').hidden = dupCount === 0;
  const previewList = importedQuestions;
  $('importPreview').innerHTML = previewList.length ? previewList.slice(0, 5).map((q, i) => `<article class="generated-question"><div class="q-top"><span>PREVIEW ${i + 1}</span>${q.reviewNote ? `<span class="level hard">${escapeHtml(q.reviewNote)}</span>` : ''}</div><b>${escapeHtml(q.question)}</b><div class="option-grid">${q.options.map((o, j) => `<div class="option ${j === q.correctIndex ? 'correct' : ''}"><span>${'ABCD'[j]}</span>${escapeHtml(o)}</div>`).join('')}</div></article>`).join('') : '<p class="form-hint">Nothing left to import — check the counts above.</p>';
  $('importConfirmBtn').disabled = importedQuestions.length === 0;
}
$('importIncludeDupes').addEventListener('change', () => renderImportSummary(window.__importInvalidCount || 0));

$('importDocxBtn').addEventListener('click', async () => {
  const file = $('importDocxFile').files && $('importDocxFile').files[0];
  if (!file) { toast('Pick a .docx file first.'); return; }
  if (!window.mammoth) { toast('Word-reading library did not load — check your connection and reload the page.'); return; }
  const btn = $('importDocxBtn'); const original = btn.textContent; btn.disabled = true; btn.textContent = 'Reading file…';
  try {
    if (dbConfigured) await syncQuestionsFromBackend(); // fresh bank, so duplicate-of-existing checks are accurate
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer });
    const { valid, invalid } = parseWordQuestionsHtml(result.value || '');
    importParseBuckets = splitImportDuplicates(valid);
    window.__importInvalidCount = invalid.length;
    $('importSummary').hidden = false;
    $('importIncludeDupes').checked = false;
    renderImportSummary(invalid.length);
    toast(importedQuestions.length ? `Parsed ${valid.length} question(s). Review the preview below, then save.` : 'Could not find any new, valid questions in that file.');
  } catch (err) {
    toast('Could not read that Word file: ' + (err.message || 'unknown error'));
  } finally {
    btn.disabled = false; btn.textContent = original;
  }
});
$('importCancelBtn').addEventListener('click', () => { importedQuestions = []; importParseBuckets = { toImport: [], dupBank: [], dupFile: [] }; $('importSummary').hidden = true; $('importDocxFile').value = ''; });
$('importConfirmBtn').addEventListener('click', async () => {
  if (!importedQuestions.length) return;
  if (!$('generatorForm').reportValidity()) return;
  const m = getMeta();
  const btn = $('importConfirmBtn'); const original = btn.textContent; btn.disabled = true;
  const box = $('bulkProgress'); box.hidden = false;
  $('bulkProgressTitle').textContent = 'Importing from Word file';
  const BATCH = 150;
  let saved = 0;
  try {
    for (let i = 0; i < importedQuestions.length; i += BATCH) {
      const chunk = importedQuestions.slice(i, i + BATCH).map(q => ({
        ...q, board: m.board, grade: m.grade, subject: m.subject, chapter: m.chapter, language: m.language,
        status: 'Needs review', source: 'Word import'
      }));
      const res = await fetch(`${BACKEND_URL}/api/questions`, {
        method: 'POST', headers: adminHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ questions: chunk, run: { title: `${m.subject}: ${m.chapter} (Word import)`, mode: 'Word import', status: 'Needs review', count: chunk.length } })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Save failed around item ${i + 1}`);
      saved += (data.saved || chunk.length);
      const pct = Math.round(Math.min(100, (i + chunk.length) / importedQuestions.length * 100));
      $('bulkProgressBar').style.width = pct + '%';
      $('bulkProgressSub').textContent = `${saved} / ${importedQuestions.length} saved…`;
    }
    toast(`Imported ${saved} question(s) — saved as "Needs review" in the question bank.`);
    await syncQuestionsFromBackend(); await syncRunsFromBackend();
    renderDashboard();
    importedQuestions = []; $('importSummary').hidden = true; $('importDocxFile').value = '';
  } catch (err) {
    toast(`Import stopped: ${err.message || 'unknown error'}. ${saved} question(s) were saved before the error.`);
  } finally {
    btn.disabled = false; btn.textContent = original;
    setTimeout(() => { box.hidden = true; }, 2000);
  }
});

// ---- Import a book (.docx) into Study Content, as one "Notes" item per
// heading/chapter ----
// Splits on H1/H2/H3 paragraphs (mammoth maps Word's Heading styles to these
// tags). Any text before the first heading becomes its own "Introduction"
// section. A file with no headings at all comes back as one section titled
// after the file name, body = the whole document's text.
function parseWordBookHtml(html, fileName){
  const parsedDoc = new DOMParser().parseFromString(html, 'text/html');
  const children = Array.from(parsedDoc.body.children);
  const baseName = String(fileName || 'Imported book').replace(/\.docx$/i, '').replace(/[_-]+/g, ' ').trim() || 'Imported book';
  const sections = [];
  let current = null;
  for (const el of children) {
    const tag = el.tagName;
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
      current = { title: text, paras: [] };
      sections.push(current);
      continue;
    }
    if (tag === 'TABLE') continue; // tables (e.g. a contents/index page) aren't book body text
    if (!current) { current = { title: 'Introduction', paras: [] }; sections.push(current); }
    current.paras.push(text);
  }
  const named = sections
    .map(s => ({ title: s.title, body: s.paras.join('\n\n').trim() }))
    .filter(s => s.body.length >= 20); // drop empty/near-empty headings (e.g. a lone "Contents" line)
  // A file with no real headings produces just one "Introduction" section —
  // use the file name for its title instead, since it's really the whole book.
  if (named.length === 1 && named[0].title === 'Introduction') named[0].title = baseName;
  if (!named.length) {
    const wholeText = children.map(el => (el.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');
    if (!wholeText) return [];
    return [{ title: baseName, body: wholeText }];
  }
  return named;
}

function normalizeTitleForDup(s){ return String(s || '').toLowerCase().replace(/[^a-z0-9ऀ-ॿ\s]/g, '').replace(/\s+/g, ' ').trim(); }
let importBookParseBuckets = { toImport: [], dupBank: [], dupFile: [] };
let importedBookItems = [];
function splitImportBookDuplicates(sections){
  const existingNorm = new Set((remoteContent || []).filter(it => it.content_type === 'Notes').map(it => normalizeTitleForDup(it.title)).filter(Boolean));
  const seenInFile = new Set();
  const toImport = [], dupBank = [], dupFile = [];
  for (const s of sections) {
    const norm = normalizeTitleForDup(s.title);
    if (norm && existingNorm.has(norm)) { dupBank.push(s); continue; }
    if (norm && seenInFile.has(norm)) { dupFile.push(s); continue; }
    if (norm) seenInFile.add(norm);
    toImport.push(s);
  }
  return { toImport, dupBank, dupFile };
}
function renderImportBookSummary(){
  const { toImport, dupBank, dupFile } = importBookParseBuckets;
  const includeDupes = $('importBookIncludeDupes').checked;
  const dupCount = dupBank.length + dupFile.length;
  importedBookItems = includeDupes
    ? [...toImport, ...dupBank.map(s => ({ ...s, reviewNote: 'Possible duplicate: a Note with this title already exists' })), ...dupFile.map(s => ({ ...s, reviewNote: 'Possible duplicate: repeated within this file' }))]
    : toImport;
  const parts = [`Found ${toImport.length + dupCount} section(s) in the file`, `${toImport.length} new`];
  if (dupBank.length) parts.push(`${dupBank.length} title(s) already in Study Content`);
  if (dupFile.length) parts.push(`${dupFile.length} repeated within the file`);
  $('importBookSummaryText').textContent = parts[0] + ': ' + parts.slice(1).join(', ') + (dupCount ? (includeDupes ? ' — duplicates will be imported too (flagged for review).' : ' — duplicates are excluded by default.') : '.');
  $('importBookDupRow').hidden = dupCount === 0;
  const previewList = importedBookItems;
  $('importBookPreview').innerHTML = previewList.length ? previewList.slice(0, 6).map((s, i) => `<article class="generated-question"><div class="q-top"><span>SECTION ${i + 1}</span>${s.reviewNote ? `<span class="level hard">${escapeHtml(s.reviewNote)}</span>` : ''}</div><b>${escapeHtml(s.title)}</b><div class="explanation" style="margin-top:8px"><p>${escapeHtml(s.body.slice(0, 220))}${s.body.length > 220 ? '…' : ''}</p></div></article>`).join('') + (previewList.length > 6 ? `<p class="form-hint">+ ${previewList.length - 6} more section(s) not shown.</p>` : '') : '<p class="form-hint">Nothing left to import — check the counts above.</p>';
  $('importBookConfirmBtn').disabled = importedBookItems.length === 0;
}
if ($('importBookIncludeDupes')) $('importBookIncludeDupes').addEventListener('change', renderImportBookSummary);

if ($('importBookBtn')) $('importBookBtn').addEventListener('click', async () => {
  const file = $('importBookFile').files && $('importBookFile').files[0];
  if (!file) { toast('Pick a .docx file first.'); return; }
  if (!window.mammoth) { toast('Word-reading library did not load — check your connection and reload the page.'); return; }
  const btn = $('importBookBtn'); const original = btn.textContent; btn.disabled = true; btn.textContent = 'Reading file…';
  try {
    if (dbConfigured) await syncContentFromBackend(); // fresh library, so duplicate-title checks are accurate
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer });
    const sections = parseWordBookHtml(result.value || '', file.name);
    importBookParseBuckets = splitImportBookDuplicates(sections);
    $('importBookSummary').hidden = false;
    $('importBookIncludeDupes').checked = false;
    renderImportBookSummary();
    toast(sections.length ? `Parsed ${sections.length} section(s). Review the preview below, then save.` : 'Could not find any readable text in that file.');
  } catch (err) {
    toast('Could not read that Word file: ' + (err.message || 'unknown error'));
  } finally {
    btn.disabled = false; btn.textContent = original;
  }
});
if ($('importBookCancelBtn')) $('importBookCancelBtn').addEventListener('click', () => { importedBookItems = []; importBookParseBuckets = { toImport: [], dupBank: [], dupFile: [] }; $('importBookSummary').hidden = true; $('importBookFile').value = ''; });
if ($('importBookConfirmBtn')) $('importBookConfirmBtn').addEventListener('click', async () => {
  if (!importedBookItems.length) return;
  const chapter = $('contentChapter').value === '__other__' ? $('contentChapterOther').value.trim() : $('contentChapter').value;
  const meta = { board: $('contentBoard').value, grade: $('contentGrade').value, subject: $('contentSubject').value, chapter, language: $('contentLanguage').value };
  const btn = $('importBookConfirmBtn'); const original = btn.textContent; btn.disabled = true;
  const box = $('importBookProgress'); box.hidden = false;
  $('importBookProgressTitle').textContent = 'Importing book';
  const BATCH = 50;
  let saved = 0;
  try {
    for (let i = 0; i < importedBookItems.length; i += BATCH) {
      const chunk = importedBookItems.slice(i, i + BATCH).map(s => ({
        contentType: 'Notes', title: s.title, body: s.body, reviewNote: s.reviewNote || null,
        board: meta.board, grade: meta.grade, subject: meta.subject, chapter: meta.chapter, language: meta.language,
        status: 'Needs review', source: 'Word import (book)'
      }));
      const res = await fetch(`${BACKEND_URL}/api/study-content`, {
        method: 'POST', headers: adminHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ items: chunk, run: { title: `${meta.subject}: ${meta.chapter} (Book import)`, mode: 'Word import (book)', status: 'Needs review', count: chunk.length } })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Save failed around section ${i + 1}`);
      saved += (data.saved || chunk.length);
      const pct = Math.round(Math.min(100, (i + chunk.length) / importedBookItems.length * 100));
      $('importBookProgressBar').style.width = pct + '%';
      $('importBookProgressSub').textContent = `${saved} / ${importedBookItems.length} saved…`;
    }
    toast(`Imported ${saved} section(s) as Notes — saved as "Needs review" in Study Content.`);
    await syncContentFromBackend();
    if (document.getElementById('page-content').classList.contains('active')) renderContent();
    importedBookItems = []; $('importBookSummary').hidden = true; $('importBookFile').value = '';
  } catch (err) {
    toast(`Import stopped: ${err.message || 'unknown error'}. ${saved} section(s) were saved before the error.`);
  } finally {
    btn.disabled = false; btn.textContent = original;
    setTimeout(() => { box.hidden = true; }, 2000);
  }
});

function uniqSorted(arr){ return [...new Set(arr.filter(Boolean))].sort(); }
function populateQuestionFilters(){
  const qs = getQuestions();
  const sel=(id,values,label)=>{ const el=$(id); const cur=el.value; el.innerHTML=`<option value="all">${label}</option>`+values.map(v=>`<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join(''); if ([...el.options].some(o=>o.value===cur)) el.value=cur; };
  sel('boardFilter', uniqSorted(qs.map(q=>q.board)), 'All boards');
  sel('gradeFilter', uniqSorted(qs.map(q=>q.grade)), 'All classes');
  sel('subjectFilter', uniqSorted(qs.map(q=>q.subject)), 'All subjects');
  sel('chapterFilter', uniqSorted(qs.map(q=>q.chapter)), 'All chapters');
  sel('difficultyFilter', uniqSorted(qs.map(q=>q.difficulty)), 'All levels');
  sel('languageFilter', uniqSorted(qs.map(q=>q.language)), 'All languages');
}
function statusPillClass(s){ return s==='Published'?'published':s==='Rejected'?'rejected':s==='Needs review'?'needsreview':'draft'; }
function renderQuestions(){
  populateQuestionFilters();
  const qs=getQuestions(),term=$('questionSearch').value.toLowerCase();
  const f={status:$('statusFilter').value,verification:$('verificationFilter').value,board:$('boardFilter').value,grade:$('gradeFilter').value,subject:$('subjectFilter').value,chapter:$('chapterFilter').value,difficulty:$('difficultyFilter').value,language:$('languageFilter').value};
  const filtered=qs.filter(q=>
    (f.status==='all'||q.status===f.status) && (f.verification==='all'||(q.verification_status||'Unverified')===f.verification) && (f.board==='all'||q.board===f.board) && (f.grade==='all'||String(q.grade)===f.grade) &&
    (f.subject==='all'||q.subject===f.subject) && (f.chapter==='all'||q.chapter===f.chapter) && (f.difficulty==='all'||q.difficulty===f.difficulty) &&
    (f.language==='all'||q.language===f.language) &&
    [q.question,q.questionHi,q.subject,q.chapter,q.board].join(' ').toLowerCase().includes(term));
  $('questionRows').innerHTML=filtered.map(q=>`<tr class="clickable" data-id="${escapeHtml(q.id||'')}"><td><div class="table-question">${escapeHtml(q.question)}</div><small>${escapeHtml(q.questionHi||'')}</small></td><td>${escapeHtml(q.board)}<br><small>${formatGradeLabel(q.grade)} · ${escapeHtml(q.subject)}</small></td><td>${escapeHtml(q.chapter)}</td><td><span class="level ${(q.difficulty||'medium').toLowerCase()}">${escapeHtml(q.difficulty||'Medium')}</span></td><td><span class="status-pill ${(q.verification_status==='Verified')?'published':(q.verification_status==='Rejected'?'rejected':'draft')}">${escapeHtml(q.verification_status||'Unverified')}</span></td><td><span class="status-pill ${statusPillClass(q.status)}"${q.status==='Needs review'&&q.reviewNote?` title="${escapeHtml(q.reviewNote)}"`:''}>${escapeHtml(q.status)}</span>${q.status==='Needs review'&&q.reviewNote?' <span style="color:#bd594d;cursor:help" title="'+escapeHtml(q.reviewNote)+'">⚠</span>':''}</td></tr>`).join('');
  $('questionEmpty').style.display=filtered.length?'none':'flex';
  $('questionRows').querySelectorAll('tr[data-id]').forEach(tr=>tr.addEventListener('click',()=>openQuestionDetail(tr.dataset.id)));
}
['questionSearch','statusFilter','verificationFilter','boardFilter','gradeFilter','subjectFilter','chapterFilter','difficultyFilter','languageFilter'].forEach(id=>{
  $(id).addEventListener(id==='questionSearch'?'input':'change', renderQuestions);
});

// ---- Question detail modal (view metadata, moderate status) ----
let qdCurrent = null;
function openQuestionDetail(id){
  const q = getQuestions().find(x=>String(x.id)===String(id));
  if (!q) return;
  qdCurrent = q;
  $('qdId').textContent = q.id || '—';
  $('qdSource').textContent = q.source || '—';
  $('qdCurriculum').textContent = `${q.board||'—'} · ${formatGradeLabel(q.grade)} · ${q.subject||'—'}`;
  $('qdChapterTopic').textContent = `${q.chapter||'—'}${q.topic?' · '+q.topic:''}`;
  $('qdVersion').textContent = q.version || 1;
  $('qdCreated').textContent = q.createdAt ? new Date(q.createdAt).toLocaleString() : '—';
  const noteEl = $('qdReviewNote');
  if (q.reviewNote && q.reviewNote.trim()) {
    noteEl.innerHTML = `<b>⚠ Flagged for review</b>${escapeHtml(q.reviewNote)}`;
    noteEl.style.display = 'block';
  } else {
    noteEl.style.display = 'none';
  }
  $('qdQuestionEn').textContent = q.question || '';
  $('qdQuestionHi').textContent = q.questionHi || '';
  const correctIdx = q.correctIndex ?? q.correct_index;
  $('qdOptions').innerHTML = (q.options||[]).map((o,i)=>`<div class="option ${i===correctIdx?'correct':''}"><span>${'ABCD'[i]}</span>${escapeHtml(o)}${q.optionsHi&&q.optionsHi[i]?` <small class="hindi">(${escapeHtml(q.optionsHi[i])})</small>`:''}</div>`).join('');
  $('qdExplanation').textContent = q.explanation || '—';
  $('qdExplanationHi').textContent = q.explanationHi || '';
  $('qdStatus').value = q.status || 'Draft';
  $('qdVerification').value = q.verification_status || 'Unverified';
  $('qdReference').value = q.reference || '';
  $('qDetailOverlay').hidden = false;
}
function closeQuestionDetail(){ $('qDetailOverlay').hidden = true; qdCurrent = null; }
$('qDetailClose').addEventListener('click', closeQuestionDetail);
$('qDetailClose2').addEventListener('click', closeQuestionDetail);
$('qDetailOverlay').addEventListener('click', e=>{ if (e.target.id==='qDetailOverlay') closeQuestionDetail(); });
$('qdSave').addEventListener('click', async () => {
  if (!qdCurrent) return;
  const btn = $('qdSave'); const original = btn.textContent; btn.disabled = true; btn.textContent = 'Saving…';
  try {
    const payload = { status: $('qdStatus').value, verificationStatus: $('qdVerification').value, reference: $('qdReference').value };
    const res = await fetch(`${BACKEND_URL}/api/questions/${qdCurrent.id}`, { method:'POST', headers: adminHeaders({'Content-Type':'application/json'}), body: JSON.stringify(payload) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Save failed');
    toast(data.note || 'Question updated.');
    await syncQuestionsFromBackend();
    renderQuestions(); renderDashboard();
    closeQuestionDetail();
  } catch (err) {
    toast('Could not save: ' + (err.message || 'unknown error') + '. Run supabase/migrations/003_test_engine_and_metadata.sql if this keeps failing.');
  } finally { btn.disabled = false; btn.textContent = original; }
});
function getTestMeta(){
  const chapter = $('testChapter').value === '__other__' ? $('testChapterOther').value.trim() : $('testChapter').value;
  const topicVal = $('testTopic').value;
  return {
    title: $('testTitle').value, board: $('testBoard').value, grade: $('testGrade').value, subject: $('testSubject').value.trim(),
    chapter, topic: topicVal && !topicVal.startsWith('General') ? topicVal : '',
    difficulty: $('testDifficulty').value, language: $('testLanguage').value,
    duration: $('testDuration').value, questionCount: Number($('testCount').value) || 20,
    instructions: $('testInstructions').value.trim()
  };
}
$('testForm').addEventListener('submit', async e => {
  e.preventDefault();
  const m = getTestMeta();
  if (dbConfigured) {
    try {
      const res = await fetch(`${BACKEND_URL}/api/tests`, {method:'POST', headers: adminHeaders({'Content-Type':'application/json'}), body: JSON.stringify(m)});
      const data = await res.json();
      if(!res.ok) throw new Error(data.error || 'Save failed');
      await syncTestsFromBackend();
      renderTests(); renderDashboard(); toast(`Test created with ${data.test.question_count} question(s), saved online.`);
      return;
    } catch (err) {
      toast('Could not create test: ' + (err.message || 'unknown error') + '.');
      return;
    }
  }
  toast('Database is not connected, so a test cannot be created right now — connect Supabase first.');
});
function renderTests(){const tests=getTests();$('testList').innerHTML=tests.length?tests.slice().reverse().map(t=>`<div class="activity-row"><span class="activity-dot">◷</span><div><b>${escapeHtml(t.title)}</b><small>${escapeHtml(t.board||'')} · ${formatGradeLabel(t.grade)} · ${escapeHtml(t.subject)}${t.chapter?' · '+escapeHtml(t.chapter):''} · ${t.duration} min · ${t.questions||t.question_count||0} question(s) · ${escapeHtml((t.createdAt||t.created_at||'').toString().slice(0,19).replace('T',' '))}</small></div></div>`).join(''):'<div class="empty-state compact"><span>◷</span><b>No tests created</b><small>Create a test using your saved question bank.</small></div>';}
async function syncQuestionsFromBackend(){
  try{
    const res = await fetch(`${BACKEND_URL}/api/questions`, { headers: adminHeaders() });
    const data = await res.json();
    if(res.ok && Array.isArray(data.questions)){
      remoteQuestions = data.questions.map(q => ({...q, questionHi:q.question_hi, optionsHi:q.options_hi, correctIndex:q.correct_index, explanationHi:q.explanation_hi, reviewNote:q.review_note, createdAt:q.created_at}));
    }
  } catch {}
}
async function syncTestsFromBackend(){
  try{
    const res = await fetch(`${BACKEND_URL}/api/tests`, { headers: adminHeaders() });
    const data = await res.json();
    if(res.ok && Array.isArray(data.tests)) remoteTests = data.tests;
  } catch {}
}
async function syncRunsFromBackend(){
  try{
    const res = await fetch(`${BACKEND_URL}/api/runs`, { headers: adminHeaders() });
    const data = await res.json();
    if(res.ok && Array.isArray(data.runs)) remoteRuns = data.runs;
  } catch {}
}
let remoteContent = null;
async function syncContentFromBackend(){
  try{
    const res = await fetch(`${BACKEND_URL}/api/study-content`, { headers: adminHeaders() });
    const data = await res.json();
    if(res.ok && Array.isArray(data.items)) remoteContent = data.items;
  } catch {}
}
function renderContent(){
  const term = ($('contentSearch').value||'').toLowerCase();
  const typeFilter = $('contentTypeFilter').value;
  const items = (remoteContent||[]).filter(it => (typeFilter==='all'||it.content_type===typeFilter) &&
    [it.title,it.body,it.question,it.answer,it.subject,it.chapter].join(' ').toLowerCase().includes(term));
  $('contentRows').innerHTML = items.map(it => {
    const heading = it.content_type==='Notes' ? it.title : it.question;
    const body = it.content_type==='Notes' ? it.body : it.answer;
    return `<div class="generated-question"><div class="q-top"><span>${escapeHtml(it.content_type)}</span><span class="status-pill ${it.status==='Published'?'published':'draft'}">${escapeHtml(it.status)}</span></div><b>${escapeHtml(heading||'')}</b><small style="color:#8993a5">${formatGradeLabel(it.grade)} · ${escapeHtml(it.subject)} · ${escapeHtml(it.chapter||'')}</small><div class="explanation" style="margin-top:10px"><p>${escapeHtml((body||'').slice(0,400))}${(body||'').length>400?'…':''}</p></div></div>`;
  }).join('');
  $('contentEmpty').style.display = items.length ? 'none' : 'flex';
}
if ($('contentSearch')) { $('contentSearch').addEventListener('input', renderContent); $('contentTypeFilter').addEventListener('change', renderContent); }
function renderAutomation(){
  const tag = $('automationStatusTag');
  if (tag) { tag.textContent = automationConfigured ? 'ACTIVE' : 'NOT CONFIGURED'; tag.className = automationConfigured ? 'enabled-tag' : 'review-tag'; }
  const box = $('automationRuns'); if (!box) return;
  const runs = (remoteRuns || []).filter(r => r.mode === 'Automation').slice(0, 8);
  box.innerHTML = runs.length ? runs.map(r => `<div class="activity-row"><span class="activity-dot">☼</span><div><b>${escapeHtml(r.title||'')}</b><small>${escapeHtml(new Date(r.created_at).toLocaleString())} · ${r.count} questions · ${escapeHtml(r.status||'')}</small></div></div>`).join('')
    : `<div class="empty-state compact"><span>◷</span><b>${automationConfigured ? 'No automation runs yet' : 'Automation not configured'}</b><small>${automationConfigured ? 'The daily GitHub Action has not run yet — check back after 06:00 IST, or trigger it manually from the Actions tab.' : 'Set AUTOMATION_SECRET on the backend (Render) and as a matching GitHub Actions secret to activate the daily run.'}</small></div>`;
}
async function checkHealth(){
  try {
    const res = await fetch(`${BACKEND_URL}/api/health`);
    const data = await res.json();
    if(res.ok && data.ok){
      aiConfigured = !!data.aiConfigured;
      dbConfigured = !!data.dbConfigured;
      automationConfigured = !!data.automationConfigured;
      $('apiStatus').textContent = aiConfigured ? 'Live AI connected' : 'Backend connected, AI key not set';
      $('generatorMode').textContent = aiConfigured ? 'Live AI (Gemini)' : 'Demo (AI key missing)';
      if ($('connectionStatus')) $('connectionStatus').innerHTML = `<span class="connection-dot" style="background:#2fbf71"></span><div><b>Backend connected</b><small>${BACKEND_URL} — AI: ${aiConfigured?'ready':'not configured'} · Database: ${dbConfigured?'connected (Supabase)':'not configured'} · Automation: ${automationConfigured?'active':'not configured'}</small></div>`;
      if (dbConfigured) { await syncQuestionsFromBackend(); await syncTestsFromBackend(); await syncContentFromBackend(); renderDashboard(); if(document.getElementById('page-questions').classList.contains('active')) renderQuestions(); if(document.getElementById('page-tests').classList.contains('active')) renderTests(); if(document.getElementById('page-content').classList.contains('active')) renderContent(); if(document.getElementById('page-dashboard').classList.contains('active')) loadAnalytics(); if(document.getElementById('page-students').classList.contains('active')) loadStudents(); }
      await syncRunsFromBackend();
      if(document.getElementById('page-automation').classList.contains('active')) renderAutomation();
      return;
    }
    throw new Error('Backend not healthy');
  } catch {
    aiConfigured = false; dbConfigured = false;
    $('apiStatus').textContent = 'Demo mode (backend unreachable)';
    $('generatorMode').textContent = 'Demo (backend unreachable)';
    if ($('connectionStatus')) $('connectionStatus').innerHTML = `<span class="connection-dot"></span><div><b>Backend unreachable</b><small>Could not reach ${BACKEND_URL}. It may be waking up from sleep (free hosting) — reload in a moment, or continue in demo mode.</small></div>`;
  }
}
$('clearData').addEventListener('click',()=>{if(confirm('Clear all local demo questions, tests and activity from this browser?')){['questions','tests','runs'].forEach(k=>localStorage.removeItem('asp_'+k));renderDashboard();renderQuestions();renderTests();toast('Local demo data cleared.');}});
$('todayLabel').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
renderDashboard();checkHealth();
