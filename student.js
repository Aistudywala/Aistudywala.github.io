const $ = (id) => document.getElementById(id);
const BACKEND_URL = 'https://aistudywala-backend.onrender.com';

// Safe to be public: this is Supabase's "publishable" key, meant to live in
// browser code (never the secret/service key — that one stays server-side
// only, in the backend's Render environment variables).
const SUPABASE_URL = 'https://botrbpzjctbeylhxxjfc.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_ihorQD_gMAZ_k1t1WyspHA_0OYhQPYO';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

let session = null;
let isSignup = false;
let tests = [];
let activeTest = null;      // the test/daily-practice shell currently being taken
let quizQuestions = [];
let qIndex = 0;
let answers = {}, marked = {}, visited = {};
let timerId = null, remainingSeconds = 0;
let lastResult = null;      // kept for the PDF report / certificate

function toast(message) { const el=$('toast'); el.textContent=message; el.classList.add('show'); clearTimeout(window.__t); window.__t=setTimeout(()=>el.classList.remove('show'),3200); }
function escapeHtml(s='') { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function showError(msg) { const el = $('authError'); el.textContent = msg; el.style.display = msg ? 'block' : 'none'; }
function showPane(id) { document.querySelectorAll('.tab-pane').forEach(p => p.hidden = (p.id !== id)); }

function setAuthMode(signup) {
  isSignup = signup;
  $('authTitle').textContent = signup ? 'Create your student account' : 'Student login';
  $('authSubtitle').textContent = signup ? 'Sign up with your email to start practicing.' : 'Sign in to take tests and track your scores.';
  $('authSubmit').textContent = signup ? 'Create account' : 'Sign in';
  $('authSwitchText').textContent = signup ? 'Already have an account?' : 'New here?';
  $('authSwitchBtn').textContent = signup ? 'Sign in instead' : 'Create an account';
  showError('');
}
$('authSwitchBtn').addEventListener('click', () => setAuthMode(!isSignup));

$('authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  showError('');
  const email = $('authEmail').value.trim();
  const password = $('authPassword').value;
  const btn = $('authSubmit'); const original = btn.textContent; btn.disabled = true; btn.textContent = 'Please wait…';
  try {
    const { data, error } = isSignup
      ? await sb.auth.signUp({ email, password })
      : await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (isSignup && !data.session) {
      toast('Account created. Check your email to confirm, then sign in.');
      setAuthMode(false);
      return;
    }
    session = data.session;
    await enterApp();
  } catch (err) {
    showError(err.message || 'Something went wrong.');
  } finally {
    btn.disabled = false; btn.textContent = original;
  }
});

$('logoutBtn').addEventListener('click', async () => {
  await sb.auth.signOut();
  session = null;
  $('appView').hidden = true; $('authView').hidden = false; $('logoutBtn').hidden = true;
  $('whoami').textContent = '';
});

// ---- Tabs ----
document.querySelectorAll('.tab-btn').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
  const tab = btn.dataset.tab;
  showPane('tab-' + tab);
  if (tab === 'courses') renderCourses();
  if (tab === 'daily') renderDailyPanel();
  if (tab === 'history') loadAttempts();
  if (tab === 'performance') renderPerformance();
  if (tab === 'profile') loadProfileForm();
}));

async function enterApp() {
  $('authView').hidden = true; $('appView').hidden = false; $('logoutBtn').hidden = false;
  $('whoami').textContent = session.user.email;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === 'tests'));
  showPane('tab-tests');
  await loadTests();
  loadProfileForm();
}

// ---- Profile (board + class, stored in Supabase Auth user metadata) ----
function studentProfile() {
  const md = (session && session.user && session.user.user_metadata) || {};
  return { board: md.board || 'CBSE', grade: md.grade || '9' };
}
function loadProfileForm() {
  $('profileBoard').innerHTML = CURRICULUM.BOARDS.map(b => `<option value="${escapeHtml(b.code)}">${escapeHtml(b.name)}</option>`).join('');
  const p = studentProfile();
  $('profileBoard').value = p.board;
  $('profileGrade').value = p.grade;
}
$('profileForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const { error } = await sb.auth.updateUser({ data: { board: $('profileBoard').value, grade: $('profileGrade').value } });
    if (error) throw error;
    const { data } = await sb.auth.getSession();
    session = data.session;
    toast('Profile saved.');
  } catch (err) { toast('Could not save profile: ' + (err.message || 'unknown error')); }
});

// ---- Curriculum helpers (shared with admin via /curriculum-data.js) ----
function subjectsForGrade(grade) {
  const g = Number(grade);
  if (g >= 11) return CURRICULUM.STREAMS.Science;
  return CURRICULUM.getSubjects(g).General;
}
function allChaptersForGrade(grade) {
  const out = [];
  subjectsForGrade(grade).forEach(subject => {
    const chapters = CURRICULUM.getChapters(Number(grade), subject) || [];
    chapters.forEach(c => out.push({ subject, chapter: c.chapter }));
  });
  return out;
}
function dayOfYear(d = new Date()) { const start = new Date(d.getFullYear(), 0, 0); return Math.floor((d - start) / 86400000); }
function pickDailyItem() {
  const p = studentProfile();
  const list = allChaptersForGrade(p.grade);
  if (!list.length) return null;
  return list[dayOfYear() % list.length];
}

// ---- My Courses ----
function renderCourses() {
  const p = studentProfile();
  $('coursesSubtitle').textContent = `Subjects for Class ${p.grade} (${p.board}).`;
  const subjects = subjectsForGrade(p.grade);
  $('courseCards').innerHTML = subjects.map(s => `
    <div class="course-card"><div><b>${escapeHtml(s)}</b><small style="color:#8993a5;font-size:10px">Class ${escapeHtml(p.grade)}</small></div>
    <button class="secondary" data-subject="${escapeHtml(s)}">Practice this subject →</button></div>`).join('');
  $('courseCards').querySelectorAll('button[data-subject]').forEach(b => b.addEventListener('click', () => {
    const subject = b.dataset.subject;
    const chapters = CURRICULUM.getChapters(Number(p.grade), subject) || [];
    const chapter = chapters.length ? chapters[dayOfYear() % chapters.length].chapter : null;
    startDailyPractice(subject, chapter);
  }));
}

// ---- Daily Practice ----
function renderDailyPanel() {
  const item = pickDailyItem();
  if (!item) { $('dailyPanel').innerHTML = '<div class="empty-state compact"><span>☀</span><b>No curriculum data for your class yet</b></div>'; return; }
  $('dailyPanel').innerHTML = `
    <div class="tag-row"><span class="tag">Today</span></div>
    <h3 style="margin:10px 0 4px">${escapeHtml(item.subject)}</h3>
    <p style="color:var(--muted);font-size:11px;margin:0 0 16px">${escapeHtml(item.chapter)}</p>
    <button class="primary" id="startDailyBtn">Start today's practice →</button>`;
  $('startDailyBtn').addEventListener('click', () => startDailyPractice(item.subject, item.chapter));
}
async function startDailyPractice(subject, chapter) {
  const p = studentProfile();
  try {
    const url = `${BACKEND_URL}/api/questions/public?grade=${encodeURIComponent(p.grade)}&subject=${encodeURIComponent(subject)}&chapter=${encodeURIComponent(chapter)}&limit=10`;
    const res = await fetch(url);
    const data = await res.json();
    quizQuestions = res.ok && Array.isArray(data.questions) ? data.questions : [];
  } catch { quizQuestions = []; }
  if (!quizQuestions.length) { toast('No published questions for this chapter yet. Try another subject or check back later.'); return; }
  activeTest = { id: null, title: `Daily Practice: ${subject}`, grade: p.grade, subject, chapter, duration: 0,
    instructions: 'This is self-paced daily practice — there is no timer and no auto-submit. Answer at your own pace, mark any question for review, and submit whenever you are ready.' };
  openInstructions();
}

// ---- Practice tests (admin-created, locked question set) ----
async function loadTests() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/tests`);
    const data = await res.json();
    tests = res.ok && Array.isArray(data.tests) ? data.tests : [];
  } catch { tests = []; }
  $('testCards').innerHTML = tests.length ? tests.map((t, i) => `
    <div class="test-card">
      <div><b>${escapeHtml(t.title)}</b><small>${escapeHtml(t.board||'')} · Class ${escapeHtml(String(t.grade))} · ${escapeHtml(t.subject)} · ${t.duration} min</small>
        <div class="tag-row">${t.chapter?`<span class="tag">${escapeHtml(t.chapter)}</span>`:''}${t.difficulty?`<span class="tag">${escapeHtml(t.difficulty)}</span>`:''}<span class="tag">${t.question_count||0} questions</span></div>
      </div>
      <button class="primary" data-i="${i}">Start →</button>
    </div>`).join('') : '<div class="empty-state compact"><span>◷</span><b>No tests available yet</b><small>Ask your teacher to create one from the admin dashboard.</small></div>';
  $('testCards').querySelectorAll('button[data-i]').forEach(b => b.addEventListener('click', () => openTestInstructions(tests[Number(b.dataset.i)])));
}
async function openTestInstructions(test) {
  try {
    const res = await fetch(`${BACKEND_URL}/api/tests/${test.id}/questions`);
    const data = await res.json();
    quizQuestions = res.ok && Array.isArray(data.questions) ? data.questions : [];
  } catch { quizQuestions = []; }
  if (!quizQuestions.length) { toast('This test has no questions saved yet.'); return; }
  activeTest = test;
  openInstructions();
}

// ---- Instructions screen (shown before every test and daily practice) ----
function defaultInstructions(t) {
  return `This test has ${quizQuestions.length} question(s)${t.duration ? ` and a time limit of ${t.duration} minutes` : ''}.
Each question has exactly one correct option.
Use "Mark for review" to flag a question and come back to it later — it will not affect scoring.
Your progress is saved automatically as you go, so a reload or a connection drop will not lose your answers.
${t.duration ? 'The test will submit automatically when the timer reaches zero.' : 'There is no timer — submit whenever you are ready.'}`;
}
function openInstructions() {
  $('instrTitle').textContent = activeTest.title;
  $('instrMeta').textContent = `${quizQuestions.length} question(s)${activeTest.duration ? ' · ' + activeTest.duration + ' minutes' : ' · no time limit'}`;
  $('instrText').textContent = activeTest.instructions || defaultInstructions(activeTest);
  showPane('instructionsView');
}
$('instrBack').addEventListener('click', () => { document.querySelectorAll('.tab-btn').forEach(b=>b.classList.toggle('active', b.dataset.tab==='tests')); showPane('tab-tests'); });
$('instrStart').addEventListener('click', beginQuiz);

// ---- Quiz engine: palette, timer, mark-for-review, auto-save, auto-submit ----
function autosaveKey() { return `aspw_attempt_${activeTest.id || 'daily-' + (activeTest.subject + activeTest.chapter)}_${session.user.id}`; }
function saveProgress() {
  try { localStorage.setItem(autosaveKey(), JSON.stringify({ answers, marked, visited, remainingSeconds, qCount: quizQuestions.length })); } catch {}
}
function restoreProgress() {
  try {
    const raw = localStorage.getItem(autosaveKey());
    if (!raw) return false;
    const saved = JSON.parse(raw);
    if (saved.qCount !== quizQuestions.length) return false;
    answers = saved.answers || {}; marked = saved.marked || {}; visited = saved.visited || {};
    if (activeTest.duration) remainingSeconds = Number(saved.remainingSeconds) || activeTest.duration * 60;
    return true;
  } catch { return false; }
}
function beginQuiz() {
  answers = {}; marked = {}; visited = {}; qIndex = 0;
  remainingSeconds = activeTest.duration ? activeTest.duration * 60 : 0;
  restoreProgress();
  showPane('quizView');
  renderPalette(); renderQuestion();
  clearInterval(timerId);
  if (activeTest.duration) {
    $('timerPill').hidden = false;
    timerId = setInterval(() => {
      remainingSeconds--;
      updateTimerDisplay();
      if (remainingSeconds % 5 === 0) saveProgress();
      if (remainingSeconds <= 0) { clearInterval(timerId); toast('Time is up — submitting your test.'); submitTest(true); }
    }, 1000);
    updateTimerDisplay();
  } else {
    $('timerPill').textContent = 'No limit';
  }
}
function updateTimerDisplay() {
  const m = Math.max(0, Math.floor(remainingSeconds / 60)), s = Math.max(0, remainingSeconds % 60);
  const el = $('timerPill');
  el.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  el.classList.toggle('low', remainingSeconds <= 60);
}
function qState(i) {
  if (answers[i] != null && marked[i]) return 'answered-marked';
  if (answers[i] != null) return 'answered';
  if (marked[i]) return 'marked';
  return 'none';
}
function renderPalette() {
  $('paletteGrid').innerHTML = quizQuestions.map((_, i) => `<button type="button" class="palette-btn ${qState(i)} ${i===qIndex?'current':''}" data-i="${i}">${i+1}</button>`).join('');
  $('paletteGrid').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { qIndex = Number(b.dataset.i); renderQuestion(); }));
}
function renderQuestion() {
  visited[qIndex] = true;
  const q = quizQuestions[qIndex];
  $('quizTitle').textContent = activeTest.title;
  $('quizMeta').textContent = `Question ${qIndex + 1} of ${quizQuestions.length} · ${activeTest.subject}${activeTest.chapter ? ' · ' + activeTest.chapter : ''}`;
  $('quizQuestions').innerHTML = `
    <div class="quiz-q">
      <b>${qIndex + 1}. ${escapeHtml(q.question)}${q.question_hi ? `<br><span class="hindi">${escapeHtml(q.question_hi)}</span>` : ''}</b>
      ${q.options.map((o, j) => `<button type="button" class="quiz-opt ${answers[qIndex]===j?'picked':''}" data-oi="${j}">${'ABCD'[j]}. ${escapeHtml(o)}${q.options_hi&&q.options_hi[j]?' — '+escapeHtml(q.options_hi[j]):''}</button>`).join('')}
    </div>`;
  $('quizQuestions').querySelectorAll('.quiz-opt').forEach(b => b.addEventListener('click', () => {
    answers[qIndex] = Number(b.dataset.oi);
    saveProgress(); renderPalette(); renderQuestion();
  }));
  renderPalette();
}
$('markReview').addEventListener('click', () => { marked[qIndex] = !marked[qIndex]; saveProgress(); renderPalette(); });
$('clearResponse').addEventListener('click', () => { delete answers[qIndex]; saveProgress(); renderPalette(); renderQuestion(); });
$('prevQ').addEventListener('click', () => { if (qIndex > 0) { qIndex--; renderQuestion(); } });
$('nextQ').addEventListener('click', () => { saveProgress(); if (qIndex < quizQuestions.length - 1) { qIndex++; renderQuestion(); } else { toast('This is the last question. Use "Submit test" when you are ready.'); } });
$('quitQuiz').addEventListener('click', () => {
  if (!confirm('Exit this test? Your progress is saved and you can resume later.')) return;
  clearInterval(timerId);
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.toggle('active', b.dataset.tab==='tests'));
  showPane('tab-tests');
});
$('submitQuiz').addEventListener('click', () => {
  const unanswered = quizQuestions.length - Object.keys(answers).length;
  if (unanswered > 0 && !confirm(`${unanswered} question(s) are unanswered. Submit anyway?`)) return;
  submitTest(false);
});

async function submitTest(auto) {
  clearInterval(timerId);
  let score = 0;
  const breakdown = quizQuestions.map((q, i) => {
    const correctIdx = q.correctIndex ?? q.correct_index;
    const picked = answers[i];
    const ok = picked === correctIdx;
    if (ok) score++;
    return { q, picked, correctIdx, ok };
  });
  const total = quizQuestions.length;
  try {
    await fetch(`${BACKEND_URL}/api/attempts`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ testId: activeTest.id, grade: activeTest.grade, subject: activeTest.subject, chapter: activeTest.chapter, score, total, answers })
    });
  } catch {}
  try { localStorage.removeItem(autosaveKey()); } catch {}
  lastResult = { test: activeTest, breakdown, score, total, when: new Date() };
  showResult();
}

function showResult() {
  const { test, breakdown, score, total } = lastResult;
  showPane('resultView');
  $('resultScore').textContent = `${score}/${total}`;
  const pct = total ? Math.round(score / total * 100) : 0;
  $('resultNote').textContent = pct === 100 ? 'Perfect score!' : pct >= 60 ? `Good job — ${pct}%. Keep practicing.` : `${pct}%. Review the explanations below and try again.`;
  $('downloadCertificate').hidden = pct < 80;
  $('resultExplain').innerHTML = breakdown.map(({ q, picked, correctIdx, ok }, i) => `
    <div class="explain-card">
      <b>${i + 1}. ${escapeHtml(q.question)}${q.question_hi?`<br><span class="hindi">${escapeHtml(q.question_hi)}</span>`:''}</b>
      <div class="ans-row ${ok ? 'ok' : 'bad'}">Your answer: ${picked != null ? 'ABCD'[picked] + '. ' + escapeHtml(q.options[picked]) : 'Not answered'} ${ok ? '✓' : '✗'}</div>
      ${!ok ? `<div class="ans-row ok">Correct answer: ${'ABCD'[correctIdx]}. ${escapeHtml(q.options[correctIdx])}</div>` : ''}
      ${q.explanation ? `<div class="explanation" style="margin-top:8px"><b>Explanation</b><p>${escapeHtml(q.explanation)}</p>${q.explanation_hi?`<p class="hindi">${escapeHtml(q.explanation_hi)}</p>`:''}</div>` : ''}
    </div>`).join('');
}
$('resultBack').addEventListener('click', () => {
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.toggle('active', b.dataset.tab==='tests'));
  showPane('tab-tests'); loadTests();
});

// ---- Test history ----
let allAttempts = [];
async function loadAttempts() {
  const box = $('attemptRows');
  try {
    const res = await fetch(`${BACKEND_URL}/api/attempts/me`, { headers: { Authorization: `Bearer ${session.access_token}` } });
    const data = await res.json();
    allAttempts = res.ok && Array.isArray(data.attempts) ? data.attempts : [];
  } catch { allAttempts = []; }
  box.innerHTML = allAttempts.length ? allAttempts.map(a => {
    const pct = a.total ? Math.round(a.score / a.total * 100) : 0;
    return `<div class="activity-row"><span class="activity-dot">✓</span><div><b>${escapeHtml(a.subject)}${a.chapter?' · '+escapeHtml(a.chapter):''} · Class ${escapeHtml(String(a.grade))}</b><small>${escapeHtml(new Date(a.created_at).toLocaleString())} · Score ${a.score}/${a.total} (${pct}%)</small></div></div>`;
  }).join('') : '<div class="empty-state compact"><span>◷</span><b>No attempts yet</b></div>';
}

// ---- Performance (bar chart) + weak chapter analysis ----
function renderPerformance() {
  const recent = allAttempts.slice().reverse().slice(-10);
  if (!recent.length) {
    $('perfChart').innerHTML = '<div class="empty-state compact"><span>📈</span><b>No attempts yet</b><small>Take a test to see your progress here.</small></div>';
  } else {
    $('perfChart').innerHTML = recent.map(a => {
      const pct = a.total ? Math.round(a.score / a.total * 100) : 0;
      const d = new Date(a.created_at);
      return `<div class="bar-col"><span class="pct">${pct}%</span><div class="bar" style="height:${Math.max(3, pct)}%"></div><span class="date">${d.getDate()}/${d.getMonth()+1}</span></div>`;
    }).join('');
  }
  const byChapter = {};
  allAttempts.forEach(a => {
    const key = a.chapter || a.subject;
    if (!key || !a.total) return;
    if (!byChapter[key]) byChapter[key] = { score: 0, total: 0 };
    byChapter[key].score += a.score; byChapter[key].total += a.total;
  });
  const rows = Object.entries(byChapter).map(([chapter, v]) => ({ chapter, pct: Math.round(v.score / v.total * 100) })).sort((a, b) => a.pct - b.pct).slice(0, 5);
  $('weakChapters').innerHTML = rows.length ? rows.map(r => `<div class="weak-row"><b>${escapeHtml(r.chapter)}</b><span>${r.pct}%</span></div>`).join('')
    : '<div class="empty-state compact"><span>◷</span><b>Not enough data yet</b><small>Attempt a few tests across chapters to see weak areas here.</small></div>';
}

// ---- PDF report + certificate (jsPDF) ----
function getJsPDF() { return window.jspdf && window.jspdf.jsPDF; }
$('downloadReport').addEventListener('click', () => {
  const JsPDF = getJsPDF(); if (!JsPDF) { toast('PDF library did not load — check your connection and try again.'); return; }
  const { test, breakdown, score, total, when } = lastResult;
  const doc = new JsPDF();
  let y = 16;
  doc.setFontSize(16); doc.text('AIStudyWala — Test Result Report', 14, y); y += 8;
  doc.setFontSize(10);
  doc.text(`Student: ${session.user.email}`, 14, y); y += 6;
  doc.text(`Test: ${test.title}`, 14, y); y += 6;
  doc.text(`Date: ${when.toLocaleString()}`, 14, y); y += 6;
  doc.text(`Score: ${score}/${total} (${total ? Math.round(score/total*100) : 0}%)`, 14, y); y += 10;
  breakdown.forEach(({ q, picked, correctIdx, ok }, i) => {
    if (y > 275) { doc.addPage(); y = 16; }
    const qLines = doc.splitTextToSize(`${i + 1}. ${q.question}`, 180);
    doc.setFontSize(10); doc.text(qLines, 14, y); y += qLines.length * 5 + 2;
    doc.setFontSize(9);
    doc.text(`Your answer: ${picked != null ? 'ABCD'[picked] + '. ' + q.options[picked] : 'Not answered'} ${ok ? '(Correct)' : '(Incorrect)'}`, 16, y); y += 5;
    if (!ok) { doc.text(`Correct answer: ${'ABCD'[correctIdx]}. ${q.options[correctIdx]}`, 16, y); y += 5; }
    if (q.explanation) { const exLines = doc.splitTextToSize(`Explanation: ${q.explanation}`, 175); doc.text(exLines, 16, y); y += exLines.length * 5; }
    y += 4;
  });
  doc.save(`AIStudyWala_Report_${test.title.replace(/[^a-z0-9]+/gi, '_')}.pdf`);
});
$('downloadCertificate').addEventListener('click', () => {
  const JsPDF = getJsPDF(); if (!JsPDF) { toast('PDF library did not load — check your connection and try again.'); return; }
  const { test, score, total, when } = lastResult;
  const doc = new JsPDF({ orientation: 'landscape' });
  const w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight();
  doc.setDrawColor(118, 102, 230); doc.setLineWidth(1.5); doc.rect(8, 8, w - 16, h - 16);
  doc.setFontSize(26); doc.setTextColor(23, 35, 61); doc.text('Certificate of Achievement', w / 2, 40, { align: 'center' });
  doc.setFontSize(12); doc.setTextColor(100, 100, 100); doc.text('This certifies that', w / 2, 55, { align: 'center' });
  doc.setFontSize(20); doc.setTextColor(118, 102, 230); doc.text(session.user.email, w / 2, 68, { align: 'center' });
  doc.setFontSize(12); doc.setTextColor(80, 80, 80);
  doc.text(`has scored ${score}/${total} (${Math.round(score/total*100)}%) in "${test.title}"`, w / 2, 82, { align: 'center' });
  doc.text(`${test.subject}${test.chapter ? ' — ' + test.chapter : ''}`, w / 2, 92, { align: 'center' });
  doc.setFontSize(10); doc.text(when.toLocaleDateString(), w / 2, h - 20, { align: 'center' });
  doc.setFontSize(14); doc.setTextColor(118, 102, 230); doc.text('AIStudyWala', w / 2, h - 30, { align: 'center' });
  doc.save(`AIStudyWala_Certificate.pdf`);
});

(async function init() {
  const { data } = await sb.auth.getSession();
  if (data.session) { session = data.session; await enterApp(); }
})();
