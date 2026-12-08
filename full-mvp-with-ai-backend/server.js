const http = require('http');
const fs = require('fs');
const path = require('path');

// Tiny .env loader; no external packages required.
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
const PORT = Number(process.env.PORT || 3000);
const ROOT = path.join(__dirname, 'public');
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml' };

function send(res, status, data, type='application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof data === 'string' ? data : JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body=''; req.on('data', c => { body += c; if (body.length > 1_000_000) reject(new Error('Request too large')); });
    req.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch { reject(new Error('Invalid JSON body')); } });
    req.on('error', reject);
  });
}
function extractJson(text) {
  const cleaned = String(text).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try { return JSON.parse(cleaned); } catch {}
  const start = cleaned.indexOf('{'), end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
  throw new Error('AI response did not contain valid JSON');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (req.method === 'GET' && url.pathname === '/api/health') {
    return send(res, 200, { ok:true, aiConfigured:!!process.env.AI_API_KEY, app:'AIStudyPoint MVP' });
  }
  if (req.method === 'POST' && url.pathname === '/api/generate') {
    try {
      const input = await readBody(req);
      const { board='CBSE', grade='9', subject='Science', chapter='Matter in Our Surroundings', language='Hindi + English', count=5, difficulty='Mixed' } = input;
      const n = Math.max(1, Math.min(30, Number(count) || 5));
      if (!process.env.AI_API_KEY) return send(res, 503, { error:'AI provider is not configured. Add AI_API_KEY to .env, restart the server, or use Demo Generate.' });
      const prompt = `Create ${n} original school-level multiple-choice questions for Board: ${board}; Class: ${grade}; Subject: ${subject}; Chapter: ${chapter}; Language: ${language}; Difficulty: ${difficulty}. Stay within the supplied chapter topic. If curriculum facts are uncertain, do not invent them; phrase questions only around well-established concepts and include a reviewNote. Return ONLY valid JSON in this exact shape: {"questions":[{"question":"...","questionHi":"...","options":["A...","B...","C...","D..."],"optionsHi":["...","...","...","..."],"correctIndex":0,"explanation":"...","explanationHi":"...","difficulty":"Easy|Medium|Hard","topic":"...","reviewNote":""}]}. correctIndex is zero-based. Exactly four options, exactly one defensible correct answer. Do not include markdown.`;
      const response = await fetch(process.env.AI_BASE_URL || 'https://api.openai.com/v1/chat/completions', {
        method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':`Bearer ${process.env.AI_API_KEY}` },
        body:JSON.stringify({ model:process.env.AI_MODEL || 'gpt-4.1-mini', temperature:0.4, messages:[{role:'system',content:'You are a careful school assessment writer. Accuracy and syllabus alignment matter more than quantity.'},{role:'user',content:prompt}] })
      });
      const raw = await response.json();
      if (!response.ok) return send(res, response.status, { error:raw.error?.message || 'AI provider request failed' });
      const content = raw.choices?.[0]?.message?.content;
      if (!content) return send(res, 502, { error:'AI provider returned an empty response' });
      const parsed = extractJson(content);
      if (!Array.isArray(parsed.questions)) return send(res, 502, { error:'AI response is missing questions array' });
      const valid = parsed.questions.filter(q => typeof q.question === 'string' && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4 && typeof q.explanation === 'string');
      return send(res, 200, { questions:valid, generated:valid.length, source:'AI', warning:'AI-generated content is a draft. Validate against the official current syllabus before publication.' });
    } catch (e) { return send(res, 400, { error:e.message || 'Generation failed' }); }
  }
  if (req.method === 'GET') {
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const file = path.normalize(path.join(ROOT, pathname));
    if (!file.startsWith(ROOT)) return send(res, 403, 'Forbidden', 'text/plain');
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
      res.writeHead(200, { 'Content-Type':MIME[path.extname(file)] || 'application/octet-stream' }); res.end(data);
    });
    return;
  }
  send(res, 404, { error:'Not found' });
});
server.listen(PORT, () => console.log(`AIStudyPoint running at http://localhost:${PORT}`));
