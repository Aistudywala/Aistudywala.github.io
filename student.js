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
let activeTest = null;
let quizQuestions = [];
let answers = {};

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

async function enterApp() {
  $('authView').hidden = true; $('appView').hidden = false; $('logoutBtn').hidden = false;
  $('whoami').textContent = session.user.email;
  await loadTests();
  await loadAttempts();
}

async function loadTests() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/tests`);
    const data = await res.json();
    tests = res.ok && Array.isArray(data.tests) ? data.tests : [];
  } catch { tests = []; }
  $('testCards').innerHTML = tests.length ? tests.map((t, i) => `
    <div class="test-card">
      <div><b>${escapeHtml(t.title)}</b><small>Class ${escapeHtml(String(t.grade))} · ${escapeHtml(t.subject)} · ${t.duration} min</small></div>
      <button class="primary" data-i="${i}">Start →</button>
    </div>`).join('') : '<div class="empty-state compact"><span>◷</span><b>No tests available yet</b><small>Ask your teacher to publish one from the admin dashboard.</small></div>';
  $('testCards').querySelectorAll('button[data-i]').forEach(b => b.addEventListener('click', () => startTest(tests[Number(b.dataset.i)])));
}

async function loadAttempts() {
  const box = $('attemptRows');
  try {
    const res = await fetch(`${BACKEND_URL}/api/attempts/me`, { headers: { Authorization: `Bearer ${session.access_token}` } });
    const data = await res.json();
    const attempts = res.ok && Array.isArray(data.attempts) ? data.attempts : [];
    box.innerHTML = attempts.length ? attempts.map(a => `
      <div class="activity-row"><span class="activity-dot">✓</span><div><b>${escapeHtml(a.subject)} · Class ${escapeHtml(String(a.grade))}</b><small>${escapeHtml(new Date(a.created_at).toLocaleString())} · Score ${a.score}/${a.total}</small></div></div>`).join('')
      : '<div class="empty-state compact"><span>◷</span><b>No attempts yet</b></div>';
  } catch { box.innerHTML = '<div class="empty-state compact"><span>◷</span><b>Could not load attempts</b></div>'; }
}

async function startTest(test) {
  activeTest = test;
  try {
    const url = `${BACKEND_URL}/api/questions/public?grade=${encodeURIComponent(test.grade)}&subject=${encodeURIComponent(test.subject)}`;
    const res = await fetch(url);
    const data = await res.json();
    quizQuestions = (res.ok && Array.isArray(data.questions) ? data.questions : []).slice(0, 20);
  } catch { quizQuestions = []; }
  if (!quizQuestions.length) { toast('No published questions for this class/subject yet.'); return; }
  answers = {};
  $('listView').hidden = true; $('quizView').hidden = false;
  $('quizTitle').textContent = test.title;
  $('quizMeta').textContent = `${quizQuestions.length} questions · Class ${test.grade} · ${test.subject}`;
  $('quizQuestions').innerHTML = quizQuestions.map((q, i) => `
    <div class="quiz-q" data-qi="${i}">
      <b>${i + 1}. ${escapeHtml(q.question)}</b>
      ${q.options.map((o, j) => `<button type="button" class="quiz-opt" data-qi="${i}" data-oi="${j}">${'ABCD'[j]}. ${escapeHtml(o)}</button>`).join('')}
    </div>`).join('');
  $('quizQuestions').querySelectorAll('.quiz-opt').forEach(b => b.addEventListener('click', () => {
    const qi = Number(b.dataset.qi), oi = Number(b.dataset.oi);
    answers[qi] = oi;
    document.querySelectorAll(`.quiz-opt[data-qi="${qi}"]`).forEach(x => x.classList.toggle('picked', Number(x.dataset.oi) === oi));
  }));
}

$('quitQuiz').addEventListener('click', () => { $('quizView').hidden = true; $('listView').hidden = false; });

$('submitQuiz').addEventListener('click', async () => {
  let score = 0;
  quizQuestions.forEach((q, i) => {
    const picked = answers[i];
    const opts = document.querySelectorAll(`.quiz-opt[data-qi="${i}"]`);
    opts.forEach(o => {
      const oi = Number(o.dataset.oi);
      if (oi === q.correctIndex || oi === q.correct_index) o.classList.add('correct');
      else if (oi === picked) o.classList.add('wrong');
      o.disabled = true;
    });
    if (picked === (q.correctIndex ?? q.correct_index)) score++;
  });
  const total = quizQuestions.length;
  try {
    await fetch(`${BACKEND_URL}/api/attempts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ testId: activeTest.id, grade: activeTest.grade, subject: activeTest.subject, score, total, answers })
    });
  } catch {}
  setTimeout(() => {
    $('quizView').hidden = true; $('resultView').hidden = false;
    $('resultScore').textContent = `${score}/${total}`;
    $('resultNote').textContent = score === total ? 'Perfect score!' : score / total >= 0.6 ? 'Good job — keep practicing.' : 'Review the explanations and try again.';
  }, 600);
});

$('resultBack').addEventListener('click', async () => {
  $('resultView').hidden = true; $('listView').hidden = false;
  await loadAttempts();
});

(async function init() {
  const { data } = await sb.auth.getSession();
  if (data.session) { session = data.session; await enterApp(); }
})();
