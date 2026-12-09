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
let allAttempts = [];
let aiBusy = false;

function toast(message) { const el=$('toast'); el.textContent=message; el.classList.add('show'); clearTimeout(window.__t); window.__t=setTimeout(()=>el.classList.remove('show'),3200); }
function escapeHtml(s='') { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function showError(msg) { const el = $('authError'); el.textContent = msg; el.style.display = msg ? 'block' : 'none'; }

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

// ---- Google / Facebook sign-in (Supabase Auth OAuth) ----
// Requires the provider to be enabled in the Supabase dashboard (Authentication
// → Providers) with a Client ID/Secret from that provider's own developer
// console — see README for the one-time setup steps; this code works as soon
// as that's done, no further changes needed here.
async function oauthSignIn(provider) {
  showError('');
  try {
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin + window.location.pathname } });
    if (error) throw error;
    // Browser now navigates to the provider; session is picked up by init() on return.
  } catch (err) {
    showError(err.message || `Could not start ${provider} sign-in.`);
  }
}
$('googleLoginBtn')?.addEventListener('click', () => oauthSignIn('google'));
$('facebookLoginBtn')?.addEventListener('click', () => oauthSignIn('facebook'));

// ---- Landing screen (home page shows this first, not the login form) ----
function openLogin(presetClass) {
  $('landingShell').hidden = true; $('authShell').hidden = false;
  if (presetClass) { try { sessionStorage.setItem('asw_signup_class', presetClass); } catch {} }
}
$('goStudentLogin').addEventListener('click', () => openLogin());
$('heroStartBtn').addEventListener('click', () => openLogin());
$('promoStartBtn')?.addEventListener('click', () => openLogin());
$('footerLoginLink')?.addEventListener('click', (e) => { e.preventDefault(); openLogin(); });
document.querySelectorAll('.class-chip').forEach(btn => {
  btn.addEventListener('click', () => { toast(`Sign in to start Class ${btn.dataset.class} practice`); openLogin(btn.dataset.class); });
});
['resNotesBtn', 'resQuestionsBtn', 'resPapersBtn'].forEach(id => {
  $(id)?.addEventListener('click', () => openLogin());
});
const homeSearch = $('homeSearchInput');
if (homeSearch) {
  homeSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); toast('Sign in to search and start practicing'); openLogin(); }
  });
}
// ---- Landing-page guest previews: AI questions + AI tutor, no login ----
// (The two clickable "trust-stat" badges in the hero.) Each preview is
// hard-capped — the question quiz naturally stops at however many
// /api/questions/public returns (max 10 requested); the AI tutor is capped
// server-side at 5/day/IP by /api/ask/guest. Both end with a "create a free
// account" call to action — openLogin() from above.
let guestQuizList = [], guestQuizIndex = 0;
$('trustQuizBtn')?.addEventListener('click', () => {
  $('guestQuizModal').hidden = false;
  $('guestQuizSetup').hidden = false; $('guestQuizPlay').hidden = true; $('guestQuizDone').hidden = true;
});
$('guestQuizCloseBtn')?.addEventListener('click', () => { $('guestQuizModal').hidden = true; });
$('guestQuizStartBtn')?.addEventListener('click', async () => {
  const btn = $('guestQuizStartBtn'); const original = btn.textContent; btn.disabled = true; btn.textContent = 'Loading…';
  try {
    const grade = $('guestQuizGrade').value;
    const subject = $('guestQuizSubject').value;
    const qs = new URLSearchParams({ grade, limit: '10' });
    if (subject) qs.set('subject', subject);
    const res = await fetch(`${BACKEND_URL}/api/questions/public?${qs.toString()}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not load questions');
    guestQuizList = (data.questions || []).sort(() => Math.random() - 0.5).slice(0, 10);
    if (!guestQuizList.length) { toast('No published questions for that class/subject yet — try another one.'); return; }
    guestQuizIndex = 0;
    $('guestQuizSetup').hidden = true; $('guestQuizPlay').hidden = false;
    renderGuestQuizQuestion();
  } catch (err) {
    toast(err.message || 'Could not load questions right now.');
  } finally {
    btn.disabled = false; btn.textContent = original;
  }
});
function renderGuestQuizQuestion() {
  const q = guestQuizList[guestQuizIndex];
  $('guestQuizProgress').textContent = `Question ${guestQuizIndex + 1} of ${guestQuizList.length}`;
  $('guestQuizQText').textContent = q.question;
  $('guestQuizExplain').hidden = true;
  $('guestQuizNextBtn').disabled = true;
  $('guestQuizNextBtn').textContent = guestQuizIndex === guestQuizList.length - 1 ? 'Finish →' : 'Next question →';
  $('guestQuizOptions').innerHTML = (q.options || []).map((opt, i) =>
    `<button type="button" class="secondary guest-quiz-opt" data-i="${i}" style="text-align:left;width:100%">${escapeHtml(opt)}</button>`
  ).join('');
  $('guestQuizOptions').querySelectorAll('.guest-quiz-opt').forEach(b => b.addEventListener('click', () => {
    if ($('guestQuizNextBtn').disabled === false) return; // already answered
    const picked = Number(b.dataset.i);
    $('guestQuizOptions').querySelectorAll('.guest-quiz-opt').forEach((el, i) => {
      if (i === q.correct_index) el.style.borderColor = '#b9e6d1', el.style.background = '#f1fbf6', el.style.color = '#25845d';
      else if (i === picked) el.style.borderColor = '#f5d8d4', el.style.background = '#fff4f2', el.style.color = '#bd594d';
    });
    $('guestQuizExplain').hidden = false;
    $('guestQuizExplain').innerHTML = `<b>${picked === q.correct_index ? 'Correct!' : 'Not quite.'}</b><p>${escapeHtml(q.explanation || '')}</p>`;
    $('guestQuizNextBtn').disabled = false;
  }));
}
$('guestQuizNextBtn')?.addEventListener('click', () => {
  guestQuizIndex += 1;
  if (guestQuizIndex >= guestQuizList.length) { $('guestQuizPlay').hidden = true; $('guestQuizDone').hidden = false; return; }
  renderGuestQuizQuestion();
});
$('guestQuizLoginBtn')?.addEventListener('click', () => { $('guestQuizModal').hidden = true; openLogin(); });

let guestAskUsed = 0;
const GUEST_ASK_LIMIT = 5;
$('trustAskBtn')?.addEventListener('click', () => { $('guestAskModal').hidden = false; });
$('guestAskCloseBtn')?.addEventListener('click', () => { $('guestAskModal').hidden = true; });
function guestAskAppend(role, text) {
  const row = document.createElement('div');
  row.style.cssText = role === 'me' ? 'align-self:flex-end;background:#f0edff;color:#342e76;padding:9px 12px;border-radius:10px;font-size:11px;max-width:85%' : 'align-self:flex-start;background:#f7f9fc;color:#39465d;padding:9px 12px;border-radius:10px;font-size:11px;max-width:85%;line-height:1.6';
  row.textContent = text;
  $('guestAskThread').appendChild(row);
  $('guestAskThread').scrollTop = $('guestAskThread').scrollHeight;
}
$('guestAskSendBtn')?.addEventListener('click', async () => {
  const input = $('guestAskInput');
  const question = input.value.trim();
  if (!question) { toast('Type a question first.'); return; }
  if (guestAskUsed >= GUEST_ASK_LIMIT) return;
  const btn = $('guestAskSendBtn'); const original = btn.textContent; btn.disabled = true; btn.textContent = 'Thinking…';
  guestAskAppend('me', question);
  input.value = '';
  try {
    const res = await fetch(`${BACKEND_URL}/api/ask/guest`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, board: 'CBSE', grade: '9', language: 'Hindi + English' })
    });
    const data = await res.json();
    if (res.status === 429 || data.limitReached) {
      guestAskUsed = GUEST_ASK_LIMIT;
      $('guestAskCounter').textContent = `${GUEST_ASK_LIMIT} of ${GUEST_ASK_LIMIT} free questions used.`;
      $('guestAskComposer').hidden = true; $('guestAskLimitBox').hidden = false;
      return;
    }
    if (!res.ok) throw new Error(data.error || 'Could not get an answer right now.');
    guestAskAppend('ai', data.answer);
    if (data.answerHi) guestAskAppend('ai', data.answerHi);
    guestAskUsed = typeof data.remaining === 'number' ? (GUEST_ASK_LIMIT - data.remaining) : guestAskUsed + 1;
    $('guestAskCounter').textContent = `${Math.min(guestAskUsed, GUEST_ASK_LIMIT)} of ${GUEST_ASK_LIMIT} free questions used.`;
    if (guestAskUsed >= GUEST_ASK_LIMIT) { $('guestAskComposer').hidden = true; $('guestAskLimitBox').hidden = false; }
  } catch (err) {
    toast(err.message || 'Could not get an answer right now.');
  } finally {
    btn.disabled = false; btn.textContent = original;
  }
});
$('guestAskLoginBtn')?.addEventListener('click', () => { $('guestAskModal').hidden = true; openLogin(); });

$('backToLanding').addEventListener('click', () => {
  $('authShell').hidden = true; $('landingShell').hidden = false; showError('');
});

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
  $('appShell').hidden = true; $('authShell').hidden = true; $('landingShell').hidden = false;
});

// ---- Page navigation (mirrors the admin dashboard's sidebar pattern) ----
function go(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + page));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  const titles = { dashboard: 'Dashboard', courses: 'My Courses', daily: 'Daily Practice', tests: 'Practice Tests', history: 'Test History', performance: 'Performance', profile: 'My Profile' };
  if (titles[page]) { $('crumbPage').textContent = titles[page]; }
  if (page === 'dashboard') renderDashboard();
  if (page === 'courses') renderCourses();
  if (page === 'daily') renderDailyPanel();
  if (page === 'tests') loadTests();
  if (page === 'history') loadAttempts();
  if (page === 'performance') renderPerformance();
  if (page === 'profile') loadProfileForm();
}
document.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); go(b.dataset.page); }));

async function enterApp() {
  $('landingShell').hidden = true; $('authShell').hidden = true; $('appShell').hidden = false;
  const email = session.user.email || 'Student';
  const initial = email[0].toUpperCase();
  $('whoami').textContent = email;
  $('sideAvatar').textContent = initial;
  $('topAvatar').textContent = initial;
  const h = new Date().getHours();
  const timeGreeting = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  $('pageTitle').innerHTML = `${timeGreeting}, ${escapeHtml(email.split('@')[0])} <span>✦</span>`;
  $('todayLabel').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  await Promise.all([loadTests(), loadAttempts()]);
  loadProfileForm();
  go('dashboard');
  loadNotifications();
}

// ---- Exam notifications side panel (auto-updated from official RSS feeds) ----
let notificationsLoaded = false;
async function loadNotifications() {
  const el = $('notifList');
  if (!el) return;
  try {
    const res = await fetch(`${BACKEND_URL}/api/notifications`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not load notifications');
    const items = Array.isArray(data.items) ? data.items : [];
    if (!items.length) { el.innerHTML = '<div class="notif-empty">No new notifications right now. Check back soon.</div>'; return; }
    el.innerHTML = items.slice(0, 15).map(it => {
      const when = it.pubDate ? new Date(it.pubDate) : null;
      const whenStr = when && !isNaN(when) ? when.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
      return `<a class="notif-item" href="${escapeHtml(it.link)}" target="_blank" rel="noopener noreferrer">
        <span class="notif-tag">${escapeHtml(it.category || 'सूचना')}</span>
        <span class="notif-title">${escapeHtml(it.title)}</span>
        <span class="notif-meta">${escapeHtml(it.source || '')}${whenStr ? ' · ' + whenStr : ''}</span>
      </a>`;
    }).join('');
    notificationsLoaded = true;
  } catch (err) {
    el.innerHTML = '<div class="notif-empty">Notifications are temporarily unavailable.</div>';
  }
}

// ---- Profile (board + class, stored in Supabase Auth user metadata) ----
function studentProfile() {
  const md = (session && session.user && session.user.user_metadata) || {};
  return { board: md.board || 'CBSE', grade: md.grade || '9', plan: md.plan === 'premium' ? 'premium' : 'free' };
}
function isPremium() { return studentProfile().plan === 'premium'; }
function renderPlanCard() {
  const premium = isPremium();
  const card = document.querySelector('.plan-card');
  if (!card) return;
  if (premium) {
    card.innerHTML = '<span class="plan-pill">PREMIUM</span><strong id="streakLine">0-day streak</strong><p>Unlimited tests, PDF reports and certificates.</p>';
  } else {
    card.innerHTML = '<span class="plan-pill">FREE PLAN</span><strong id="streakLine">0-day streak</strong><p>1 test/day · PDF reports &amp; certificates need Premium. <button type="button" class="text-button" id="upgradeNudge" style="padding:0">Ask your admin to upgrade →</button></p>';
  }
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
    renderDashboard();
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
    const res = await fetch(`${BACKEND_URL}/api/tests/public`);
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
function testsSubmittedToday() {
  const today = new Date().toDateString();
  return allAttempts.filter(a => a.test_id && new Date(a.created_at).toDateString() === today).length;
}
async function openTestInstructions(test) {
  if (!isPremium() && testsSubmittedToday() >= 1) {
    toast("You've used today's free test. Daily Practice is still unlimited, or ask your admin to upgrade you to Premium for unlimited tests.");
    return;
  }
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
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-instructions'));
}
$('instrBack').addEventListener('click', () => go('tests'));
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
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-quiz'));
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
  go('tests');
});
$('submitQuiz').addEventListener('click', () => {
  const unanswered = quizQuestions.length - Object.keys(answers).length;
  if (unanswered > 0 && !confirm(`${unanswered} question(s) are unanswered. Submit anyway?`)) return;
  submitTest(false);
});

async function submitTest(auto) {
  clearInterval(timerId);
  let score, total, breakdown;
  if (activeTest.id) {
    // Locked test (a real assessment, not Daily Practice): the browser never
    // held the correct answers for this paper (see /api/tests/:id/questions),
    // and the score below comes from the server's own grading, not from
    // anything computed here — the backend recalculates and saves it,
    // closing the "student's browser decides its own exam score" gap.
    try {
      const res = await fetch(`${BACKEND_URL}/api/tests/${activeTest.id}/submit`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ answers })
      });
      const data = await res.json();
      if (res.status === 403 && data.upgradeRequired) {
        toast(data.error || 'Daily free test limit reached — ask your admin to upgrade your plan for unlimited tests.');
        clearInterval(timerId);
        go('tests');
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Could not submit the test');
      score = data.score; total = data.total;
      breakdown = (data.results || []).map(r => ({
        q: { question: r.question, question_hi: r.questionHi, options: r.options, options_hi: r.optionsHi, explanation: r.explanation, explanation_hi: r.explanationHi },
        picked: r.picked, correctIdx: r.correctIndex, ok: r.ok
      }));
    } catch (err) {
      toast('Could not submit the test: ' + (err.message || 'unknown error') + '. Your answers are still saved — try submitting again.');
      return;
    }
  } else {
    // Daily Practice: ungraded, informal self-check — not a locked assessment,
    // so client-side scoring here is fine.
    score = 0;
    breakdown = quizQuestions.map((q, i) => {
      const correctIdx = q.correctIndex ?? q.correct_index;
      const picked = answers[i];
      const ok = picked === correctIdx;
      if (ok) score++;
      return { q, picked, correctIdx, ok };
    });
    total = quizQuestions.length;
    try {
      await fetch(`${BACKEND_URL}/api/attempts`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ grade: activeTest.grade, subject: activeTest.subject, chapter: activeTest.chapter, score, total, answers })
      });
    } catch {}
  }
  try { localStorage.removeItem(autosaveKey()); } catch {}
  lastResult = { test: activeTest, breakdown, score, total, when: new Date() };
  await loadAttempts();
  showResult();
}

function showResult() {
  const { test, breakdown, score, total } = lastResult;
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-result'));
  $('resultScore').textContent = `${score}/${total}`;
  const pct = total ? Math.round(score / total * 100) : 0;
  $('resultNote').textContent = pct === 100 ? 'Perfect score!' : pct >= 60 ? `Good job — ${pct}%. Keep practicing.` : `${pct}%. Review the explanations below and try again.`;
  $('downloadCertificate').hidden = pct < 80;
  const premium = isPremium();
  $('downloadReport').textContent = premium ? '⬇ Download PDF report' : '🔒 PDF report (Premium)';
  $('downloadCertificate').textContent = premium ? '🏆 Download certificate' : '🔒 Certificate (Premium)';
  $('resultExplain').innerHTML = breakdown.map(({ q, picked, correctIdx, ok }, i) => `
    <div class="explain-card">
      <b>${i + 1}. ${escapeHtml(q.question)}${q.question_hi?`<br><span class="hindi">${escapeHtml(q.question_hi)}</span>`:''}</b>
      <div class="ans-row ${ok ? 'ok' : 'bad'}">Your answer: ${picked != null ? 'ABCD'[picked] + '. ' + escapeHtml(q.options[picked]) : 'Not answered'} ${ok ? '✓' : '✗'}</div>
      ${!ok ? `<div class="ans-row ok">Correct answer: ${'ABCD'[correctIdx]}. ${escapeHtml(q.options[correctIdx])}</div>` : ''}
      ${q.explanation ? `<div class="explanation" style="margin-top:8px"><b>Explanation</b><p>${escapeHtml(q.explanation)}</p>${q.explanation_hi?`<p class="hindi">${escapeHtml(q.explanation_hi)}</p>`:''}</div>` : ''}
    </div>`).join('');
}
$('resultBack').addEventListener('click', () => go('tests'));

// ---- Test history ----
async function loadAttempts() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/attempts/me`, { headers: { Authorization: `Bearer ${session.access_token}` } });
    const data = await res.json();
    allAttempts = res.ok && Array.isArray(data.attempts) ? data.attempts : [];
  } catch { allAttempts = []; }
  const box = $('attemptRows');
  box.innerHTML = allAttempts.length ? allAttempts.map(a => {
    const pct = a.total ? Math.round(a.score / a.total * 100) : 0;
    return `<div class="activity-row"><span class="activity-dot">✓</span><div><b>${escapeHtml(a.subject)}${a.chapter?' · '+escapeHtml(a.chapter):''} · Class ${escapeHtml(String(a.grade))}</b><small>${escapeHtml(new Date(a.created_at).toLocaleString())} · Score ${a.score}/${a.total} (${pct}%)</small></div></div>`;
  }).join('') : '<div class="empty-state compact"><span>◷</span><b>No attempts yet</b></div>';
}

// ---- Performance chart + weak chapter analysis (shared by Dashboard and Performance page) ----
function perfBarsHtml(recent) {
  if (!recent.length) return '<div class="empty-state compact"><span>📈</span><b>No attempts yet</b><small>Take a test to see your progress here.</small></div>';
  return recent.map(a => {
    const pct = a.total ? Math.round(a.score / a.total * 100) : 0;
    const d = new Date(a.created_at);
    return `<div class="bar-col"><span class="pct">${pct}%</span><div class="bar" style="height:${Math.max(3, pct)}%"></div><span class="date">${d.getDate()}/${d.getMonth()+1}</span></div>`;
  }).join('');
}
function weakChapterRows() {
  const byChapter = {};
  allAttempts.forEach(a => {
    const key = a.chapter || a.subject;
    if (!key || !a.total) return;
    if (!byChapter[key]) byChapter[key] = { score: 0, total: 0 };
    byChapter[key].score += a.score; byChapter[key].total += a.total;
  });
  return Object.entries(byChapter).map(([chapter, v]) => ({ chapter, pct: Math.round(v.score / v.total * 100) })).sort((a, b) => a.pct - b.pct).slice(0, 5);
}
function weakChaptersHtml(rows) {
  return rows.length ? rows.map(r => `<div class="weak-row"><b>${escapeHtml(r.chapter)}</b><span>${r.pct}%</span></div>`).join('')
    : '<div class="empty-state compact"><span>◷</span><b>Not enough data yet</b><small>Attempt a few tests across chapters to see weak areas here.</small></div>';
}
function renderPerformance() {
  const recent = allAttempts.slice().reverse().slice(-10);
  $('perfChart').innerHTML = perfBarsHtml(recent);
  $('weakChapters').innerHTML = weakChaptersHtml(weakChapterRows());
}

// ---- Dashboard (stats, subject grid, mini-charts, recent activity) ----
function computeStreak() {
  const days = new Set(allAttempts.map(a => new Date(a.created_at).toDateString()));
  let streak = 0;
  let cursor = new Date();
  // A streak counts back from today (or yesterday, if nothing logged yet today).
  if (!days.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1);
  while (days.has(cursor.toDateString())) { streak++; cursor.setDate(cursor.getDate() - 1); }
  return streak;
}
const WEEKLY_GOAL_DAYS = 5;
function renderStudyPlan() {
  const today = new Date();
  const weekDays = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    weekDays.push(d.toDateString());
  }
  const practisedDays = new Set(allAttempts.map(a => new Date(a.created_at).toDateString()));
  const daysThisWeek = weekDays.filter(d => practisedDays.has(d)).length;
  const pct = Math.min(100, Math.round((daysThisWeek / WEEKLY_GOAL_DAYS) * 100));
  $('studyRing').style.setProperty('--pct', pct);
  $('studyRingPct').textContent = pct + '%';
  $('studyRingLabel').textContent = `${daysThisWeek} / ${WEEKLY_GOAL_DAYS} days`;
  $('studyRingSteps').innerHTML = weekDays.map(d => `<span class="${practisedDays.has(d) ? 'on' : ''}"></span>`).join('');
}
function renderDashboard() {
  const p = studentProfile();
  renderPlanCard();
  const totalAttempts = allAttempts.length;
  $('statTestsTaken').textContent = String(totalAttempts);

  const sumScore = allAttempts.reduce((s, a) => s + (a.total ? a.score / a.total : 0), 0);
  const avgPct = totalAttempts ? Math.round((sumScore / totalAttempts) * 100) : null;
  $('statAvgScore').textContent = avgPct == null ? '—' : avgPct + '%';

  const bySubject = {};
  allAttempts.forEach(a => {
    if (!a.subject || !a.total) return;
    if (!bySubject[a.subject]) bySubject[a.subject] = { score: 0, total: 0 };
    bySubject[a.subject].score += a.score; bySubject[a.subject].total += a.total;
  });
  const subjectRows = Object.entries(bySubject).map(([subject, v]) => ({ subject, pct: Math.round(v.score / v.total * 100) })).sort((a, b) => b.pct - a.pct);
  if (subjectRows.length) {
    $('statBestSubjectLabel').textContent = 'Best subject';
    $('statBestSubject').textContent = subjectRows[0].subject;
    $('statBestSubjectPct').textContent = subjectRows[0].pct + '% average';
  } else {
    $('statBestSubjectLabel').textContent = 'Best subject';
    $('statBestSubject').textContent = '—';
    $('statBestSubjectPct').textContent = 'Take a test to see this';
  }

  const streak = computeStreak();
  $('statStreak').textContent = String(streak);
  $('streakLine').textContent = streak > 0 ? `${streak}-day streak 🔥` : 'Start your streak today';

  $('dashSubjectsSub').textContent = `Subjects for Class ${p.grade} (${p.board}).`;
  const subjects = subjectsForGrade(p.grade);
  $('dashSubjectGrid').innerHTML = subjects.map(s => {
    const row = bySubject[s];
    const pct = row && row.total ? Math.round(row.score / row.total * 100) : null;
    return `<button type="button" class="subject-card" data-subject="${escapeHtml(s)}">
      <b>${escapeHtml(s)}</b>
      <span class="subj-pct ${pct == null ? 'na' : ''}">${pct == null ? 'Not attempted' : pct + '% avg'}</span>
    </button>`;
  }).join('');
  $('dashSubjectGrid').querySelectorAll('button[data-subject]').forEach(b => b.addEventListener('click', () => {
    const subject = b.dataset.subject;
    const chapters = CURRICULUM.getChapters(Number(p.grade), subject) || [];
    const chapter = chapters.length ? chapters[dayOfYear() % chapters.length].chapter : null;
    startDailyPractice(subject, chapter);
  }));

  const recent = allAttempts.slice().reverse().slice(-10);
  $('dashPerfChart').innerHTML = perfBarsHtml(recent);
  $('dashWeakChapters').innerHTML = weakChaptersHtml(weakChapterRows());

  const last5 = allAttempts.slice(0, 5);
  $('dashRecentAttempts').innerHTML = last5.length ? last5.map(a => {
    const pct = a.total ? Math.round(a.score / a.total * 100) : 0;
    return `<div class="activity-row"><span class="activity-dot">✓</span><div><b>${escapeHtml(a.subject)}${a.chapter?' · '+escapeHtml(a.chapter):''} · Class ${escapeHtml(String(a.grade))}</b><small>${escapeHtml(new Date(a.created_at).toLocaleString())} · Score ${a.score}/${a.total} (${pct}%)</small></div></div>`;
  }).join('') : '<div class="empty-state compact"><span>◷</span><b>No attempts yet</b></div>';

  renderStudyPlan();
}

// ---- AI Study Assistant (Ask AI box on the dashboard) ----
function addAiMessage(role, text, textHi) {
  const box = $('aiMessages');
  const div = document.createElement('div');
  div.className = 'ai-msg ' + (role === 'user' ? 'user' : 'bot');
  div.innerHTML = escapeHtml(text).replace(/\n/g, '<br>') + (textHi ? `<span class="hindi">${escapeHtml(textHi).replace(/\n/g, '<br>')}</span>` : '');
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}
$('aiForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (aiBusy) return;
  const question = $('aiInput').value.trim();
  if (!question) return;
  addAiMessage('user', question);
  $('aiInput').value = '';
  aiBusy = true; $('aiSendBtn').disabled = true; $('aiSendBtn').textContent = '…';
  try {
    const p = studentProfile();
    const res = await fetch(`${BACKEND_URL}/api/ask`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ question, board: p.board, grade: p.grade, language: 'Hindi + English' })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not get an answer right now.');
    addAiMessage('bot', data.answer, data.answerHi);
  } catch (err) {
    addAiMessage('bot', "Sorry, I couldn't answer that right now (" + (err.message || 'unknown error') + "). Please try again in a moment.");
  } finally {
    aiBusy = false; $('aiSendBtn').disabled = false; $('aiSendBtn').textContent = '➤';
  }
});
document.querySelectorAll('.ai-chip').forEach(chip => chip.addEventListener('click', () => {
  $('aiInput').value = chip.dataset.q;
  $('aiInput').focus();
}));

// ---- PDF report + certificate (jsPDF) ----
function getJsPDF() { return window.jspdf && window.jspdf.jsPDF; }
$('downloadReport').addEventListener('click', () => {
  if (!isPremium()) { toast('PDF reports are a Premium feature — ask your admin to upgrade your plan.'); return; }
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
  if (!isPremium()) { toast('Certificates are a Premium feature — ask your admin to upgrade your plan.'); return; }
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
