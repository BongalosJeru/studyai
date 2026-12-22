// ── CONFIG ────────────────────────────────────────────────────────────────────
const OPENAI_MODEL = 'gpt-5.4-nano';
const GROQ_MODEL   = 'llama-3.1-8b-instant';
const HF_MODEL     = 'sentence-transformers/all-MiniLM-L6-v2';

// ── SOUND SYSTEM ─────────────────────────────────────────────────────────────
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function getAudio() {
  if (!audioCtx) audioCtx = new AudioCtx();
  return audioCtx;
}

function playSound(type) {
  if (localStorage.getItem('soundEnabled') === 'false') return;
  try {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;

    if (type === 'correct') {
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.1);
      osc.frequency.setValueAtTime(784, now + 0.2);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.start(now); osc.stop(now + 0.5);
    } else if (type === 'wrong') {
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.setValueAtTime(250, now + 0.15);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now); osc.stop(now + 0.35);
    } else if (type === 'perfect') {
      const freqs = [523, 659, 784, 1047];
      freqs.forEach((f, i) => {
        const o2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        o2.connect(g2); g2.connect(ctx.destination);
        o2.frequency.value = f;
        g2.gain.setValueAtTime(0.12, now + i*0.12);
        g2.gain.exponentialRampToValueAtTime(0.001, now + i*0.12 + 0.4);
        o2.start(now + i*0.12); o2.stop(now + i*0.12 + 0.4);
      });
    } else if (type === 'flip') {
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now); osc.stop(now + 0.15);
    } else if (type === 'send') {
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.setValueAtTime(800, now + 0.05);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now); osc.stop(now + 0.15);
    }
  } catch(e) {}
}

// ── FIREBASE CONFIG ───────────────────────────────────────────────────────────
const FIREBASE_CONFIG = window.studyFirebaseConfig || { apiKey: 'YOUR_API_KEY' };

// ── FIREBASE INIT ─────────────────────────────────────────────────────────────
let db = null, auth = null, currentUser = null;

async function initFirebase() {
  try {
    const fb = window.__firebase;
    if (!fb || FIREBASE_CONFIG.apiKey === 'YOUR_API_KEY') return;
    const app = fb.initializeApp(FIREBASE_CONFIG);
    auth = fb.getAuth(app);
    db   = fb.getFirestore(app);
    fb.onAuthStateChanged(auth, (user) => {
      currentUser = user;
      updateAccountUI();
      if (user) {
        // Auto login if already authenticated
        const authScreen = document.getElementById('authScreen');
        if (authScreen && authScreen.style.display !== 'none') {
          showApp();
        }
        syncFromCloud();
      }
    });
  } catch (e) { console.warn('Firebase init failed:', e); }
}

function updateAccountUI() {
  const loggedIn  = document.getElementById('accountLoggedIn');
  const loggedOut = document.getElementById('accountLoggedOut');
  const emailEl   = document.getElementById('accountEmail');
  const userEl    = document.getElementById('sidebarUser');
  if (currentUser) {
    if (loggedIn)  loggedIn.style.display  = 'block';
    if (loggedOut) loggedOut.style.display = 'none';
    if (emailEl)   emailEl.textContent     = currentUser.email;
    const avatarEl = document.getElementById('accountAvatar');
    if (avatarEl) avatarEl.textContent = currentUser.email[0].toUpperCase();
    if (userEl)    userEl.innerHTML = `<div style="padding:6px 10px;font-size:0.75rem;color:var(--t3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${currentUser.email}</div>`;
  } else {
    if (loggedIn)  loggedIn.style.display  = 'none';
    if (loggedOut) loggedOut.style.display = 'block';
    if (userEl)    userEl.innerHTML = '';
  }
}

// ── CLOUD SYNC ────────────────────────────────────────────────────────────────
async function syncToCloud(collection, id, data) {
  if (!db || !currentUser) return;
  try {
    const fb = window.__firebase;
    await fb.setDoc(fb.doc(db, 'users', currentUser.uid, collection, id), data);
  } catch (e) { console.warn('Sync failed:', e); }
}

async function deleteFromCloud(collection, id) {
  if (!db || !currentUser) return;
  try {
    const fb = window.__firebase;
    await fb.deleteDoc(fb.doc(db, 'users', currentUser.uid, collection, id));
  } catch (e) { console.warn('Delete sync failed:', e); }
}

async function syncFromCloud() {
  if (!db || !currentUser) return;
  try {
    const fb = window.__firebase;
    // Sync notes
    const notesSnap = await fb.getDocs(fb.collection(db, 'users', currentUser.uid, 'notes'));
    if (!notesSnap.empty) {
      const cloudNotes = notesSnap.docs.map(d => d.data());
      localStorage.setItem('studyNotes', JSON.stringify(cloudNotes));
      renderNotesList(); refreshSelects();
    }
    // Sync chat sessions
    const chatSnap = await fb.getDocs(fb.collection(db, 'users', currentUser.uid, 'sessions'));
    if (!chatSnap.empty) {
      chatSessions = chatSnap.docs.map(d => d.data());
      localStorage.setItem('chatSessions', JSON.stringify(chatSessions));
      renderChatTabs(); renderMessages();
    }
    // Restore AI cache from cloud
    await restoreCacheFromCloud();
    showToast('Synced from cloud');
  } catch (e) { console.warn('Sync from cloud failed:', e); }
}

// ── THEME ─────────────────────────────────────────────────────────────────────
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
  const toggle = document.getElementById('themeToggle');
  if (toggle) toggle.classList.toggle('on', theme === 'light');
}

document.getElementById('themeToggle').addEventListener('click', () => {
  const current = localStorage.getItem('theme') || 'dark';
  applyTheme(current === 'dark' ? 'light' : 'dark');
});

// ── TOAST ─────────────────────────────────────────────────────────────────────
function showToast(msg, duration = 2500) {
  const t = document.getElementById('importToast');
  t.textContent = msg;
  t.style.display = 'block';
  setTimeout(() => { t.style.display = 'none'; }, duration);
}

// ── MARKDOWN RENDERER ─────────────────────────────────────────────────────────
function renderMarkdown(text) {
  return text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/^### (.+)$/gm, '<h4 style="font-size:0.88rem;font-weight:600;color:var(--t1);margin:10px 0 3px">$1</h4>')
    .replace(/^## (.+)$/gm,  '<h3 style="font-size:0.95rem;font-weight:600;color:var(--t1);margin:12px 0 4px">$1</h3>')
    .replace(/^# (.+)$/gm,   '<h2 style="font-size:1.05rem;font-weight:700;color:var(--t1);margin:14px 0 5px">$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong style="font-weight:600;color:var(--t1)">$1</strong>')
    .replace(/\*(.+?)\*/g,     '<em style="color:var(--t2)">$1</em>')
    .replace(/`(.+?)`/g, '<code style="font-family:var(--mono);font-size:0.8rem;background:var(--glass-2);border:1px solid var(--glass-border);padding:1px 6px;border-radius:5px">$1</code>')
    .replace(/^\d+\. (.+)$/gm, '<li style="margin:3px 0 3px 18px;list-style-type:decimal">$1</li>')
    .replace(/^[-•] (.+)$/gm,  '<li style="margin:3px 0 3px 18px;list-style-type:disc">$1</li>')
    .replace(/(<li[^>]*>.*<\/li>\n?)+/g, '<ul style="padding:4px 0;margin:0">$&</ul>')
    .replace(/\n\n/g, '<br><br>')
    .replace(/\n/g, '<br>');
}

// ── SMART CACHE ───────────────────────────────────────────────────────────────
function hashContent(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = Math.imul(31, h) + str.charCodeAt(i) | 0;
  return Math.abs(h).toString(36);
}
function getCacheKey(feature, note, extra = '') {
  const uid = currentUser ? currentUser.uid : 'local';
  return `cache_${uid}_${feature}_${note.id}_${hashContent(note.content)}${extra ? '_' + extra : ''}`;
}
function getCache(feature, note) {
  try { const r = localStorage.getItem(getCacheKey(feature, note)); return r ? JSON.parse(r) : null; }
  catch { return null; }
}
function setCache(feature, note, data) {
  try {
    const key = getCacheKey(feature, note);
    const val = JSON.stringify({ data, ts: Date.now() });
    localStorage.setItem(key, val);
    // Also persist to Firestore so cache survives across devices/reinstalls
    if (db && currentUser) {
      const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_');
      syncToCloud('cache', safeKey, { key, val, ts: Date.now() });
    }
  } catch {}
}

async function restoreCacheFromCloud() {
  if (!db || !currentUser) return;
  try {
    const fb = window.__firebase;
    const snap = await fb.getDocs(fb.collection(db, 'users', currentUser.uid, 'cache'));
    snap.docs.forEach(d => {
      const { key, val } = d.data();
      if (key && val && !localStorage.getItem(key)) {
        localStorage.setItem(key, val);
      }
    });
  } catch (e) { console.warn('Cache restore failed:', e); }
}

// ── VECTOR CACHE (Hugging Face) ───────────────────────────────────────────────
async function getEmbedding(text) {
  const hfKey = localStorage.getItem('hfApiKey');
  if (!hfKey) return null;
  try {
    const res = await fetch(`https://api-inference.huggingface.co/pipeline/feature-extraction/${HF_MODEL}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${hfKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ inputs: text, options: { wait_for_model: true } })
    });
    const data = await res.json();
    if (data.error) { console.warn('HF error:', data.error); return null; }
    // Handle different response shapes from HF
    // Shape 1: [[0.1, 0.2, ...]] — nested array, take first
    // Shape 2: [0.1, 0.2, ...] — flat array, use directly
    if (Array.isArray(data)) {
      if (Array.isArray(data[0])) return data[0]; // nested
      return data; // flat
    }
    return null;
  } catch (e) { console.warn('HF embedding failed:', e); return null; }
}

function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot   += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// ── RAG SYSTEM ───────────────────────────────────────────────────────────────
// Chunks text into overlapping pieces for better retrieval
function chunkText(text, chunkSize = 300, overlap = 50) {
  const words = text.split(/\s+/);
  const chunks = [];
  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    const chunk = words.slice(i, i + chunkSize).join(' ');
    if (chunk.trim().length > 20) chunks.push(chunk);
  }
  return chunks;
}

// Store document/note chunks as embeddings in Firebase
async function indexDocument(id, title, text, type = 'note') {
  const hfKey = localStorage.getItem('hfApiKey');
  if (!hfKey || !db || !currentUser) return;
  const chunks = chunkText(text);
  const fb = window.__firebase;
  for (let i = 0; i < chunks.length; i++) {
    const vec = await getEmbedding(chunks[i]);
    if (!vec) continue;
    const docId = `${id}_chunk_${i}`;
    await fb.setDoc(fb.doc(db, 'users', currentUser.uid, 'rag', docId), {
      id: docId, sourceId: id, title, type,
      text: chunks[i], vec, ts: Date.now()
    });
  }
  console.log(`Indexed ${chunks.length} chunks for: ${title}`);
}

// Store AI Q&A as embedding in Firebase
async function indexQA(question, answer) {
  const hfKey = localStorage.getItem('hfApiKey');
  if (!hfKey || !db || !currentUser) return;
  const combined = `Q: ${question}
A: ${answer}`;
  const vec = await getEmbedding(combined);
  if (!vec) return;
  const fb = window.__firebase;
  const docId = `qa_${Date.now().toString(36)}`;
  await fb.setDoc(fb.doc(db, 'users', currentUser.uid, 'rag', docId), {
    id: docId, type: 'qa', title: question.slice(0, 60),
    text: combined, question, answer, vec, ts: Date.now()
  });
}

// Search RAG index for relevant chunks
async function searchRAG(query, topK = 3) {
  const hfKey = localStorage.getItem('hfApiKey');
  if (!hfKey || !db || !currentUser) return [];
  try {
    const qVec = await getEmbedding(query);
    if (!qVec) return [];
    const fb = window.__firebase;
    const snap = await fb.getDocs(fb.collection(db, 'users', currentUser.uid, 'rag'));
    const results = [];
    snap.docs.forEach(d => {
      const data = d.data();
      if (!data.vec) return;
      const sim = cosineSimilarity(qVec, data.vec);
      results.push({ ...data, sim });
    });
    results.sort((a, b) => b.sim - a.sim);
    return results.slice(0, topK).filter(r => r.sim > 0.65);
  } catch (e) { console.warn('RAG search failed:', e); return []; }
}

// ── CHAT CACHE ────────────────────────────────────────────────────────────────
const STOP_WORDS = new Set(['give','me','the','about','what','is','are','how','does','do','can',
  'overview','explain','tell','show','describe','list','define','meaning','please','some',
  'this','that','with','from','have','been','will','would','just','get','a','an']);

function getTopicWords(text) {
  return new Set(text.toLowerCase().trim().split(/\s+/).filter(w => w.length > 2 && !STOP_WORDS.has(w)));
}

function getChatCache() { return JSON.parse(localStorage.getItem('chatCache') || '[]'); }
function saveChatCache(c) { localStorage.setItem('chatCache', JSON.stringify(c.slice(0, 300))); }

async function findChatCacheMatch(question) {
  const cache = getChatCache();
  const qNorm = question.toLowerCase().trim();
  // Exact match
  const exact = cache.find(e => e.q.toLowerCase().trim() === qNorm);
  if (exact) return exact;

  // Vector match (if HF key available)
  const hfKey = localStorage.getItem('hfApiKey');
  if (hfKey && cache.some(e => e.vec)) {
    const qVec = await getEmbedding(question);
    if (qVec) {
      for (const entry of cache) {
        if (!entry.vec) continue;
        const sim = cosineSimilarity(qVec, entry.vec);
        if (sim >= 0.88) return entry;
      }
    }
  }

  // Word similarity fallback
  const qTopics = getTopicWords(qNorm);
  if (qTopics.size < 2) return null;
  for (const entry of cache) {
    const eTopics = getTopicWords(entry.q);
    if (eTopics.size < 1) continue;
    let overlap = 0;
    for (const w of qTopics) if (eTopics.has(w)) overlap++;
    if (overlap / Math.max(qTopics.size, eTopics.size) >= 0.90) return entry;
  }
  return null;
}

async function addChatCache(question, answer) {
  if (question.trim().split(/\s+/).length < 3) return;
  const cache = getChatCache();
  const vec = await getEmbedding(question);
  cache.unshift({ q: question.trim(), a: answer, ts: Date.now(), ...(vec ? { vec } : {}) });
  saveChatCache(cache);
}

// ── AI API (supports OpenAI + Groq) ──────────────────────────────────────────
async function callAI(messages, systemPrompt = '') {
  const provider = localStorage.getItem('aiProvider') || 'openai';
  if (provider === 'openai') {
    return callOpenAI(messages, systemPrompt);
  } else {
    return callGroq(messages, systemPrompt);
  }
}

async function callOpenAI(messages, systemPrompt = '') {
  const apiKey = localStorage.getItem('openaiApiKey');
  if (!apiKey) { alert('Set your OpenAI API key in Settings.'); return null; }
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        max_completion_tokens: 2000,
        messages: [
          ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
          ...messages,
        ],
      }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    if (data.usage) updateUsageDisplay(data.usage, 'openai');
    return data.choices[0].message.content;
  } catch (err) { alert('OpenAI error: ' + err.message); return null; }
}

async function callGroq(messages, systemPrompt = '') {
  const apiKey = localStorage.getItem('groqApiKey');
  if (!apiKey) { alert('Set your Groq API key in Settings.'); return null; }
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: GROQ_MODEL,
        max_tokens: 2000,
        messages: [
          ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
          ...messages,
        ],
      }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    if (data.usage) updateUsageDisplay(data.usage, 'groq');
    return data.choices[0].message.content;
  } catch (err) { alert('Groq error: ' + err.message); return null; }
}

// ── USAGE DISPLAY ─────────────────────────────────────────────────────────────
function updateUsageDisplay(usage, provider) {
  const today = new Date().toDateString();
  let stored = JSON.parse(localStorage.getItem('aiUsage') || '{"date":"","tokens":0,"calls":0,"provider":""}');
  if (stored.date !== today) stored = { date: today, tokens: 0, calls: 0, provider };
  stored.tokens += (usage.total_tokens || 0);
  stored.calls  += 1;
  stored.provider = provider;
  localStorage.setItem('aiUsage', JSON.stringify(stored));
  renderUsageBadge(stored);
}

function renderUsageBadge(stored) {
  const el = document.getElementById('usageBadge');
  if (!el) return;
  if (stored.provider === 'openai') {
    const cost = ((stored.tokens / 1000000) * 0.75).toFixed(4);
    el.textContent = `${stored.tokens.toLocaleString()} tokens · $${cost} est.`;
  } else {
    const pct = Math.min(100, Math.round((stored.tokens / 14400) * 100));
    el.textContent = `${stored.tokens.toLocaleString()} / ~14,400 tokens`;
    el.style.color = pct > 80 ? 'var(--red)' : pct > 50 ? '#f59e0b' : 'var(--t3)';
  }
}

function loadUsageDisplay() {
  const stored = JSON.parse(localStorage.getItem('aiUsage') || '{}');
  if (stored.date === new Date().toDateString()) renderUsageBadge(stored);
}

// ── SOURCE BADGE ──────────────────────────────────────────────────────────────
function sourceBadge(fromCache, inline = false) {
  const mt   = inline ? '0' : '10px';
  const base = `display:inline-flex;align-items:center;gap:3px;font-size:0.65rem;padding:2px 7px;border-radius:20px;margin-top:${mt};vertical-align:middle;`;
  return fromCache
    ? `<span style="${base}color:var(--t3);background:rgba(255,255,255,0.04);border:1px solid var(--glass-border)"><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> cached</span>`
    : `<span style="${base}color:var(--accent);background:var(--accent-dim);border:1px solid rgba(79,142,247,0.18)"><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> AI</span>`;
}

// ── FILE READING (PDF, DOCX, TXT) ─────────────────────────────────────────────
async function readFileAsText(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (['txt', 'md'].includes(ext)) {
    return new Promise(resolve => {
      const r = new FileReader();
      r.onload = e => resolve(e.target.result);
      r.readAsText(file);
    });
  }
  if (ext === 'pdf') {
    return new Promise(async resolve => {
      try {
        if (typeof pdfjsLib === 'undefined') { resolve(`[PDF: ${file.name}]`); return; }
        pdfjsLib.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const ab  = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: ab }).promise;
        let text  = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page    = await pdf.getPage(i);
          const content = await page.getTextContent();
          text += content.items.map(s => s.str).join(' ') + '\n';
        }
        resolve(text.trim() || `[Empty PDF: ${file.name}]`);
      } catch { resolve(`[Could not read PDF: ${file.name}]`); }
    });
  }
  if (['doc','docx'].includes(ext)) {
    return new Promise(async resolve => {
      try {
        if (typeof mammoth === 'undefined') { resolve(`[DOCX: ${file.name}]`); return; }
        const ab     = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer: ab });
        resolve(result.value.trim() || `[Empty DOCX: ${file.name}]`);
      } catch { resolve(`[Could not read DOCX: ${file.name}]`); }
    });
  }
  return `[Attached file: ${file.name} — content not extractable]`;
}

// ── NOTES FILE IMPORT ─────────────────────────────────────────────────────────
document.getElementById('noteFileImport').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  showToast(`Reading ${file.name}…`);
  const text = await readFileAsText(file);
  document.getElementById('noteTitleInput').value = file.name.replace(/\.[^.]+$/, '');
  document.getElementById('notesInput').value     = text;
  updateCharCount();
  showToast(`Loaded — review and click Save note`);
  e.target.value = '';
  // Pre-index uploaded file content for RAG
  const fileId = `file_${Date.now().toString(36)}`;
  indexDocument(fileId, file.name, text, 'file');
};

// ── NOTES ─────────────────────────────────────────────────────────────────────
function getNotes() { return JSON.parse(localStorage.getItem('studyNotes') || '[]'); }
function saveNotesToStorage(notes) {
  localStorage.setItem('studyNotes', JSON.stringify(notes));
}

function renderNotesList() {
  const notes = getNotes();
  const container = document.getElementById('savedNotesList');
  if (!notes.length) {
    container.innerHTML = '<p style="color:var(--t3);font-size:0.8rem;padding:6px 0">No notes saved yet.</p>';
    return;
  }
  container.innerHTML = '';
  notes.forEach((note, i) => {
    const item = document.createElement('div');
    item.className = 'note-item';
    item.innerHTML = `
      <div class="note-item-dot"></div>
      <div class="note-item-info">
        <div class="note-item-title">${note.title}</div>
        <div class="note-item-meta">${note.content.length.toLocaleString()} characters · ${new Date(note.date).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</div>
      </div>
      <div class="note-item-actions">
        <button class="note-action-btn" onclick="loadNote(${i})">Load</button>
        <button class="note-action-btn destructive" onclick="deleteNote(${i})">Delete</button>
      </div>`;
    container.appendChild(item);
  });
}

window.loadNote = (i) => {
  const note = getNotes()[i];
  document.getElementById('noteTitleInput').value = note.title;
  document.getElementById('notesInput').value     = note.content;
  updateCharCount();
};

window.deleteNote = async (i) => {
  if (!confirm('Delete this note?')) return;
  const notes = getNotes();
  const note  = notes[i];
  notes.splice(i, 1);
  saveNotesToStorage(notes);
  renderNotesList(); refreshSelects();
  if (note.id) await deleteFromCloud('notes', note.id);
};

document.getElementById('saveNotes').onclick = async () => {
  const content = document.getElementById('notesInput').value.trim();
  if (!content) { showToast('Write something before saving'); return; }
  const rawTitle = document.getElementById('noteTitleInput').value.trim();
  const title    = rawTitle || `Note · ${new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'})}`;
  const note     = { id: Date.now().toString(36), title, content, date: Date.now() };
  const notes    = getNotes();
  notes.unshift(note);
  saveNotesToStorage(notes);
  renderNotesList(); refreshSelects();
  document.getElementById('notesInput').value     = '';
  document.getElementById('noteTitleInput').value = '';
  updateCharCount();
  await syncToCloud('notes', note.id, note);
  // Index note for RAG search
  indexDocument(note.id, note.title, note.content, 'note');
  showToast('Note saved');
};

document.getElementById('clearNotes').onclick = () => {
  document.getElementById('notesInput').value     = '';
  document.getElementById('noteTitleInput').value = '';
  updateCharCount();
};

function updateCharCount() {
  const len = document.getElementById('notesInput').value.length;
  document.getElementById('charCount').textContent = len.toLocaleString() + ' characters';
}
document.getElementById('notesInput').addEventListener('input', updateCharCount);

// ── SELECT SYNC ───────────────────────────────────────────────────────────────
function refreshSelects() {
  const notes = getNotes();
  [['summaryNoteSelect','Select a note to summarize'],
   ['quizNoteSelect',   'Select a note to generate a quiz'],
   ['flashNoteSelect',  'Select a note to generate flashcards'],
   ['chatNoteSelect',   'No note selected']].forEach(([id, ph]) => {
    const el  = document.getElementById(id);
    const val = el.value;
    el.innerHTML = `<option value="">${ph}</option>`;
    notes.forEach((n, i) => {
      const o = document.createElement('option');
      o.value = i; o.textContent = n.title; el.appendChild(o);
    });
    el.value = val;
  });
}

// ── SUMMARY ───────────────────────────────────────────────────────────────────
document.getElementById('generateSummary').onclick = async () => {
  const idx = document.getElementById('summaryNoteSelect').value;
  if (idx === '') { showToast('Please select a note first'); return; }
  const note = getNotes()[idx];
  const out  = document.getElementById('summaryOutput');
  out.className = 'ai-output visible';
  const cached = getCache('summary', note);
  if (cached) {
    const renderedCached = renderMarkdown(cached.data);
    out.innerHTML = renderedCached;
    buildSummaryTOC(renderedCached);
    document.getElementById('summaryBadge').innerHTML = sourceBadge(true);
    return;
  }
  out.innerHTML = '<span style="color:var(--t3)">Generating summary…</span>';
  const result = await callAI(
    [{ role: 'user', content: `Analyze these study notes and structure your response with these sections:\n\n## Key Concepts\nBullet points of the most important ideas (compressed, not restated)\n\n## Quick Reference\n3-5 most important facts or definitions to remember\n\n## Study Tips\n2-3 specific tips on how to best study THIS material\n\n## Likely Exam Topics\nWhat topics from this material are most likely to be tested\n\nNotes:\n${note.content}` }],
    'You are an expert study assistant. Analyze notes deeply and add real value — do not just restate content. Be concise but insightful. Use markdown headers and bullet points.'
  );
  if (!result) { out.innerHTML = '<span style="color:var(--red)">Failed. Try again.</span>'; return; }
  setCache('summary', note, result);
  const renderedSummary = renderMarkdown(result);
  out.innerHTML = renderedSummary;
  buildSummaryTOC(renderedSummary);
  document.getElementById('summaryBadge').innerHTML = sourceBadge(false);
};

// ── QUIZ ──────────────────────────────────────────────────────────────────────
let currentQuiz = [], quizAnswered = {};

document.getElementById('generateQuiz').onclick = async () => {
  const countEl = document.getElementById('quizCount');
  const questionCount = countEl ? parseInt(countEl.value) || 5 : 5;
  const idx = document.getElementById('quizNoteSelect').value;
  if (idx === '') { showToast('Please select a note first'); return; }
  const note      = getNotes()[idx];
  const container = document.getElementById('quizContainer');
  container.innerHTML = '<p style="color:var(--t3);font-size:0.8rem;padding:12px 0">Generating quiz…</p>';
  quizAnswered = {};
  // Cache key includes question count so different counts get their own cache
  const cacheExtra = `q${questionCount}`;
  const cached = localStorage.getItem(getCacheKey('quiz', note, cacheExtra));
  if (cached) {
    const parsedCache = JSON.parse(cached);
    currentQuiz = parsedCache.data;
    renderQuiz(true); return;
  }

  const result = await callAI(
    [{ role: 'user', content: `Create ${questionCount} multiple choice questions from these notes. Return ONLY a valid JSON array:\n[{"question":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A","explanation":"..."}]\n\nNotes:\n${note.content}` }],
    'Return only a JSON array of multiple choice questions. Each must have: question, options (4 strings A-D), answer (A/B/C/D), explanation. No markdown, no extra text.'
  );
  if (!result) { container.innerHTML = '<p style="color:var(--red);font-size:0.8rem">Failed.</p>'; return; }
  try {
    let clean = result.replace(/```json|```/g, '').trim();
    const m   = clean.match(/\[[\s\S]*\]/);
    if (m) clean = m[0];
    currentQuiz = JSON.parse(clean);
    if (!Array.isArray(currentQuiz) || !currentQuiz[0]?.question) throw new Error('bad');
    localStorage.setItem(getCacheKey('quiz', note, cacheExtra), JSON.stringify({ data: currentQuiz, ts: Date.now() }));
    renderQuiz(false);
  } catch {
    container.innerHTML = '<p style="color:var(--t3);font-size:0.8rem">Retrying…</p>';
    const retry = await callAI(
      [{ role: 'user', content: `Output ONLY a raw JSON array. No intro, no markdown.\n[{"question":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A","explanation":"..."}]\n${questionCount} questions from:\n${note.content}` }],
      'You are a JSON generator. Output only a valid JSON array. Nothing else.'
    );
    if (!retry) { container.innerHTML = '<p style="color:var(--red);font-size:0.8rem">Failed. Try again.</p>'; return; }
    try {
      let c2 = retry.replace(/```json|```/g,'').trim();
      const m2 = c2.match(/\[[\s\S]*\]/); if (m2) c2 = m2[0];
      currentQuiz = JSON.parse(c2);
      localStorage.setItem(getCacheKey('quiz', note, cacheExtra), JSON.stringify({ data: currentQuiz, ts: Date.now() }));
      renderQuiz(false);
    } catch { container.innerHTML = '<p style="color:var(--red);font-size:0.8rem">Could not parse quiz. Try again.</p>'; }
  }
};

function renderQuiz(fromCache) {
  const container = document.getElementById('quizContainer');
  container.innerHTML = '';
  const scoreBar = document.createElement('div');
  scoreBar.id = 'quizScoreBar';
  scoreBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;padding:10px 14px;background:var(--glass-1);border:1px solid var(--glass-border);border-radius:var(--radius)';
  scoreBar.innerHTML = `<span style="font-size:0.8rem;color:var(--t2)">Answer all questions to see your score</span>${sourceBadge(fromCache)}`;
  container.appendChild(scoreBar);
  currentQuiz.forEach((q, qi) => {
    const card = document.createElement('div');
    card.id = `qcard-${qi}`;
    card.style.cssText = 'background:var(--glass-1);border:1px solid var(--glass-border);border-radius:var(--radius-lg);padding:20px;margin-bottom:12px';
    const optHtml = q.options.map((opt, oi) => {
      const letter = ['A','B','C','D'][oi];
      return `<button class="quiz-opt" data-qi="${qi}" data-letter="${letter}" style="display:flex;align-items:center;gap:10px;width:100%;background:var(--glass-1);border:1px solid var(--glass-border);border-radius:var(--radius);padding:10px 14px;margin-top:8px;color:var(--t1);font-family:var(--font);font-size:0.875rem;cursor:pointer;text-align:left;transition:all 0.15s">
        <span style="width:22px;height:22px;border-radius:6px;background:var(--glass-2);border:1px solid var(--glass-border2);display:flex;align-items:center;justify-content:center;font-size:0.75rem;font-weight:600;flex-shrink:0;color:var(--t2)">${letter}</span>
        ${opt.replace(/^[A-D]\.\s*/,'')}
      </button>`;
    }).join('');
    card.innerHTML = `
      <div style="font-size:0.88rem;font-weight:500;color:var(--t1);margin-bottom:4px">
        <span style="color:var(--t3);font-size:0.78rem">Question ${qi+1} of ${currentQuiz.length}</span><br>${q.question}
      </div>${optHtml}
      <div id="qfb-${qi}" style="display:none;margin-top:12px;padding:10px 14px;border-radius:var(--radius);font-size:0.84rem;line-height:1.5"></div>`;
    container.appendChild(card);
  });
  container.querySelectorAll('.quiz-opt').forEach(b => b.addEventListener('click', handleQuizAnswer));
}

function handleQuizAnswer(e) {
  const btn = e.currentTarget, qi = parseInt(btn.dataset.qi), chosen = btn.dataset.letter;
  if (quizAnswered[qi]) return;
  quizAnswered[qi] = chosen;
  const q = currentQuiz[qi], correct = chosen === q.answer;
  const card = document.getElementById(`qcard-${qi}`), fb = document.getElementById(`qfb-${qi}`);
  card.querySelectorAll('.quiz-opt').forEach(b => {
    b.style.cursor = 'default';
    const l = b.dataset.letter;
    if (l === q.answer) {
      b.style.cssText += ';border-color:rgba(52,211,153,0.5);background:rgba(52,211,153,0.08)';
      b.querySelector('span').style.cssText += ';background:rgba(52,211,153,0.2);color:var(--green);border-color:rgba(52,211,153,0.4)';
    } else if (l === chosen && !correct) {
      b.style.cssText += ';border-color:rgba(248,113,113,0.5);background:rgba(248,113,113,0.08)';
      b.querySelector('span').style.cssText += ';background:rgba(248,113,113,0.2);color:var(--red);border-color:rgba(248,113,113,0.4)';
    }
  });
  fb.style.display = 'block';
  fb.classList.add('quiz-feedback-show');
  fb.style.background = correct ? 'rgba(52,211,153,0.07)' : 'rgba(248,113,113,0.07)';
  fb.style.border = `1px solid ${correct ? 'rgba(52,211,153,0.25)' : 'rgba(248,113,113,0.25)'}`;
  fb.style.color  = correct ? 'var(--green)' : 'var(--red)';
  fb.innerHTML    = `<strong>${correct ? 'Correct' : 'Incorrect'}</strong> — ${q.explanation}`;
  playSound(correct ? 'correct' : 'wrong');
  updateQuizScore();
}

function updateQuizScore() {
  const total = currentQuiz.length, answered = Object.keys(quizAnswered).length;
  const correct = Object.entries(quizAnswered).filter(([qi,ans]) => currentQuiz[qi].answer === ans).length;
  const bar = document.getElementById('quizScoreBar'); if (!bar) return;
  if (answered === total) {
    const pct = Math.round((correct/total)*100);
    const color = pct>=80?'var(--green)':pct>=50?'#f59e0b':'var(--red)';
    bar.innerHTML = `<span style="font-size:0.88rem;font-weight:600;color:${color}">${correct}/${total} correct · ${pct}%</span><span style="font-size:0.78rem;color:var(--t3)">${pct>=80?'Great job!':pct>=50?'Keep studying!':'Review your notes.'}</span>`;
    if (pct === 100) { playSound('perfect'); bar.classList.add('perfect'); } else if (pct >= 80) playSound('correct');
    const rqb = document.getElementById('resetQuizBtn');
    if (rqb) {
      rqb.style.display = 'inline-flex';
      rqb.classList.add('glow-pulse');
      // Scroll to top of quiz section smoothly
      setTimeout(() => {
        document.getElementById('page-quiz').scrollTo({ top: 0, behavior: 'smooth' });
      }, 600);
    }
  } else {
    bar.querySelector('span').textContent = `${answered}/${total} answered · ${correct} correct so far`;
  }
}

// ── FLASHCARDS (with progress + shuffle) ─────────────────────────────────────
let currentCards = [], cardProgress = {};

document.getElementById('generateFlash').onclick = async () => {
  const idx = document.getElementById('flashNoteSelect').value;
  if (idx === '') { showToast('Please select a note first'); return; }
  const note      = getNotes()[idx];
  const container = document.getElementById('flashcardsContainer');
  container.innerHTML = '<p style="color:var(--t3);font-size:0.8rem;padding:12px 0">Generating flashcards…</p>';
  cardProgress = {};
  const cached = getCache('flash', note);
  if (cached) { currentCards = cached.data; renderFlashcards(true); return; }
  const result = await callAI(
    [{ role: 'user', content: `Create 6 flashcards from these notes. Return ONLY a valid JSON array:\n[{"question":"...","answer":"..."}]\n\nNotes:\n${note.content}` }],
    'Return only a JSON array of {question, answer} objects. No markdown, no extra text.'
  );
  if (!result) { container.innerHTML = '<p style="color:var(--red);font-size:0.8rem">Failed.</p>'; return; }
  try {
    currentCards = JSON.parse(result.replace(/```json|```/g,'').trim());
    setCache('flash', note, currentCards);
    renderFlashcards(false);
  } catch { container.innerHTML = '<p style="color:var(--red);font-size:0.8rem">Could not parse. Try again.</p>'; }
};

function renderFlashcards(fromCache) {
  const container = document.getElementById('flashcardsContainer');
  const controls  = document.getElementById('flashControls');
  container.innerHTML = '';
  controls.style.display = 'flex';
  const badgeRow = document.createElement('div');
  badgeRow.className = 'flashcard-meta-row';
  badgeRow.innerHTML = `
    <div class="flashcard-meta-left">
      <span style="font-size:0.78rem;color:var(--t2);font-weight:500">${currentCards.length} cards</span>
      ${sourceBadge(fromCache)}
    </div>`;
  container.appendChild(badgeRow);
  currentCards.forEach((card, i) => {
    const el = document.createElement('div');
    el.className = 'flashcard';
    el.id = `fc-${i}`;
    const prog = cardProgress[i] || { seen:0, correct:0 };
    const progHtml = prog.seen > 0
      ? `<div style="font-size:0.68rem;color:${prog.correct/prog.seen>=0.5?'var(--green)':'var(--red)'};margin-bottom:8px">${prog.correct}/${prog.seen} correct</div>`
      : '';
    el.innerHTML = `
      ${progHtml}
      <div class="fc-tag">Question</div>
      <div class="fc-q">${card.question}</div>
      <div class="fc-sep"></div>
      <div class="fc-a">${card.answer}</div>
      <div class="fc-actions" style="display:none;gap:8px;margin-top:10px">
        <button class="fc-btn" data-idx="${i}" data-result="correct" style="flex:1;padding:6px;border-radius:8px;border:1px solid rgba(52,211,153,0.4);background:rgba(52,211,153,0.08);color:var(--green);font-size:0.78rem;cursor:pointer;font-family:var(--font)">Got it</button>
        <button class="fc-btn" data-idx="${i}" data-result="wrong" style="flex:1;padding:6px;border-radius:8px;border:1px solid rgba(248,113,113,0.4);background:rgba(248,113,113,0.08);color:var(--red);font-size:0.78rem;cursor:pointer;font-family:var(--font)">Still learning</button>
      </div>
      <div class="fc-hint">Click to reveal</div>`;
    // Entire card is clickable except the Got it/Still learning buttons
    el.addEventListener('click', (e) => {
      if (!e.target.classList.contains('fc-btn')) toggleCard(el);
    });
    el.querySelectorAll('.fc-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.dataset.idx);
        const res = btn.dataset.result;
        if (!cardProgress[idx]) cardProgress[idx] = { seen:0, correct:0 };
        cardProgress[idx].seen++;
        if (res === 'correct') cardProgress[idx].correct++;
        el.classList.remove('revealed');
        renderFlashcards(fromCache);
      });
    });
    container.appendChild(el);
  });
}

function toggleCard(el) {
  el.classList.toggle('revealed');
  playSound('flip');
  const actions = el.querySelector('.fc-actions');
  const hint    = el.querySelector('.fc-hint');
  if (actions) actions.style.display = el.classList.contains('revealed') ? 'flex' : 'none';
  if (hint)    hint.style.display    = el.classList.contains('revealed') ? 'none' : 'block';
}

document.getElementById('shuffleFlash').onclick = () => {
  currentCards = [...currentCards].sort(() => Math.random() - 0.5);
  cardProgress = {};
  renderFlashcards(true);
};

document.getElementById('resetFlash').onclick = () => {
  cardProgress = {};
  renderFlashcards(true);
};

// ── CHAT ──────────────────────────────────────────────────────────────────────
let chatSessions = JSON.parse(localStorage.getItem('chatSessions') || '[]');
let activeChatIdx = 0, pendingFiles = [];

function saveSessions() {
  localStorage.setItem('chatSessions', JSON.stringify(chatSessions));
}

function renderChatTabs() {
  const bar = document.getElementById('chatTabs');
  bar.innerHTML = '';
  chatSessions.forEach((s, i) => {
    const tab = document.createElement('button');
    tab.className = 'chat-tab' + (i === activeChatIdx ? ' active' : '');
    tab.innerHTML = `<span>${s.title}</span><button class="tab-x" data-idx="${i}">✕</button>`;
    tab.addEventListener('click', (e) => {
      if (e.target.classList.contains('tab-x')) { e.stopPropagation(); deleteSession(parseInt(e.target.dataset.idx)); }
      else { activeChatIdx = i; renderChatTabs(); renderMessages(); }
    });
    bar.appendChild(tab);
  });
}

function deleteSession(i) {
  chatSessions.splice(i, 1);
  activeChatIdx = Math.max(0, activeChatIdx >= chatSessions.length ? chatSessions.length-1 : activeChatIdx);
  saveSessions(); renderChatTabs(); renderMessages();
}

function renderMessages() {
  const win = document.getElementById('chatMessages');
  win.innerHTML = '';
  if (!chatSessions.length) {
    win.innerHTML = `<div class="chat-empty"><div class="empty-orb"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="rgba(79,142,247,0.8)" stroke-width="1.75"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></div><h3>Start a conversation</h3><p>Type a question below or select a note for context.</p></div>`;
    return;
  }
  chatSessions[activeChatIdx].messages.forEach(msg => {
    if (msg.role === 'system') return;
    const content = msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content;
    addBubble(msg.role === 'assistant' ? 'ai' : 'user', content, false, msg.fromCache ?? null);
  });
  scrollToBottom();
}

function addBubble(role, text, loading=false, fromCache=null) {
  const win = document.getElementById('chatMessages');
  win.querySelector('.chat-empty')?.remove();
  const wrap = document.createElement('div');
  wrap.className = `msg-wrap ${role}`;
  const av = role==='ai'
    ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
    : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
  const badge = (role==='ai' && fromCache!==null && !loading) ? ` ${sourceBadge(fromCache, true)}` : '';
  wrap.innerHTML = `<div class="msg-avatar">${av}</div><div class="msg-bubble${loading?' thinking':''}">${text}${badge}</div>`;
  win.appendChild(wrap);
  scrollToBottom();
  return wrap.querySelector('.msg-bubble');
}

function scrollToBottom() { const w = document.getElementById('chatMessages'); w.scrollTop = w.scrollHeight; }

function newChat() {
  const now = new Date();
  const title = `Chat · ${now.toLocaleDateString('en-US',{month:'short',day:'numeric'})} ${now.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})}`;
  chatSessions.unshift({ id: Date.now().toString(36), title, messages: [] });
  activeChatIdx = 0; saveSessions(); renderChatTabs(); renderMessages();
}

document.getElementById('newChatBtn').onclick = newChat;

document.getElementById('refreshSyncBtn').onclick = async () => {
  startSyncAnimation();
  if (currentUser) {
    await syncFromCloud();
  } else {
    // Local mode — just re-render
    renderNotesList(); refreshSelects();
    renderChatTabs(); renderMessages();
    showToast('Refreshed');
  }
  stopSyncAnimation();
};

document.getElementById('fileUpload').onchange = async (e) => {
  for (const file of e.target.files) {
    showToast(`Reading ${file.name}…`);
    const content = await readFileAsText(file);
    pendingFiles.push({ name: file.name, content });
    showToast(`${file.name} ready`);
  }
  renderFilePreviews(); e.target.value = '';
};

function renderFilePreviews() {
  const container = document.getElementById('composerAttachments');
  container.innerHTML = '';
  pendingFiles.forEach((f, i) => {
    const chip = document.createElement('div');
    chip.className = 'file-chip';
    chip.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>${f.name}<button onclick="removeFile(${i})">✕</button>`;
    container.appendChild(chip);
  });
}
window.removeFile = (i) => { pendingFiles.splice(i,1); renderFilePreviews(); };

document.getElementById('sendChat').onclick = sendMessage;
document.getElementById('chatInput').addEventListener('keydown', e => { if (e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage();} });
document.getElementById('chatInput').addEventListener('input', function() { this.style.height='auto'; this.style.height=Math.min(this.scrollHeight,130)+'px'; });

async function sendMessage() {
  const input = document.getElementById('chatInput');
  const text  = input.value.trim();
  if (!text && !pendingFiles.length) return;
  if (!chatSessions.length) newChat();

  const session = chatSessions[activeChatIdx];
  const noteIdx = document.getElementById('chatNoteSelect').value;

  let userContent = text;
  if (pendingFiles.length) {
    const fileText = pendingFiles.map(f => `--- ${f.name} ---\n${f.content}`).join('\n\n');
    userContent = (text ? text+'\n\n' : '') + fileText;
  }

  const displayText = text + (pendingFiles.length ? '\n'+pendingFiles.map(f=>f.name).join(', ') : '');
  addBubble('user', displayText);
  playSound('send');
  input.value=''; input.style.height='auto';
  pendingFiles=[]; renderFilePreviews();
  session.messages.push({ role:'user', content:userContent });

  // Cache check (skip if files attached)
  if (!pendingFiles.length && text.trim().split(/\s+/).length>=3) {
    const match = await findChatCacheMatch(text);
    if (match) {
      const rendered = renderMarkdown(match.a);
      addBubble('ai', rendered, false, true);
      session.messages.push({ role:'assistant', content:match.a, fromCache:true });
      saveSessions();
      return;
    }
  }

  // RAG: search knowledge base for relevant context
  const ragResults = await searchRAG(text);
  let ragContext = '';
  let usedRAGCache = false;

  if (ragResults.length > 0) {
    // Check if top result is a QA match with high similarity
    const topQA = ragResults.find(r => r.type === 'qa' && r.sim >= 0.88);
    if (topQA) {
      // Return cached answer directly
      addBubble('ai', renderMarkdown(topQA.answer), false, true);
      session.messages.push({ role:'assistant', content:topQA.answer, fromCache:true });
      saveSessions(); scrollToBottom(); return;
    }
    // Use note/file chunks as context
    ragContext = ragResults.map(r => `[From: ${r.title}]\n${r.text}`).join('\n\n');
  }

  let system = `You are a friendly study assistant. Follow these rules:
- Keep responses SHORT and conversational — 3 to 5 sentences max unless the user explicitly asks for more
- Use markdown: **bold** for key terms, bullet points for lists, ## for section headers when needed
- Do not overwhelm — give a brief answer first, offer to expand if needed
- Write like you are talking to a student, not writing a textbook`;

  if (ragContext) {
    system += `

Relevant knowledge from the student's notes and history:
---
${ragContext}
---
Prioritize this context when answering.`;
  } else if (noteIdx!=='' && getNotes()[noteIdx]) {
    system += `

The student is studying this material:
---
${getNotes()[noteIdx].content}
---`;
  }

  const loadingBubble = addBubble('ai','<span class="typing-dots"><span></span><span></span><span></span></span>',true);
  const apiMessages   = session.messages.filter(m=>m.role!=='system').map(m=>({role:m.role,content:m.content}));
  const result        = await callAI(apiMessages, system);
  const reply         = result || 'Sorry, I could not respond.';
  loadingBubble.innerHTML = renderMarkdown(reply) + ' ' + sourceBadge(false, true);
  loadingBubble.classList.remove('thinking');
  // Only cache successful, meaningful responses
  if (result && result.length > 20 && !result.includes('Sorry, I could not')) {
    await addChatCache(text, result);
    // Also index in RAG for future semantic retrieval
    await indexQA(text, result);
  }
  session.messages.push({ role:'assistant', content:reply, fromCache:false });

  // Sync session to cloud
  await syncToCloud('sessions', session.title.replace(/\s/g,'_'), session);
  saveSessions(); scrollToBottom();
}

// ── SETTINGS ──────────────────────────────────────────────────────────────────
document.getElementById('aiProvider').onchange = function() {
  document.getElementById('openaiKeyWrap').style.display = this.value==='openai' ? 'block' : 'none';
  document.getElementById('groqKeyWrap').style.display   = this.value==='groq'   ? 'block' : 'none';
};

document.getElementById('openSettings').onclick = () => {
  initSoundToggle();
  const provider = localStorage.getItem('aiProvider') || 'openai';
  document.getElementById('aiProvider').value        = provider;
  document.getElementById('openaiKeyInput').value    = localStorage.getItem('openaiApiKey') || '';
  document.getElementById('apiKeyInput').value       = localStorage.getItem('groqApiKey')   || '';
  document.getElementById('hfKeyInput').value        = localStorage.getItem('hfApiKey')     || '';
  document.getElementById('openaiKeyWrap').style.display = provider==='openai' ? 'block' : 'none';
  document.getElementById('groqKeyWrap').style.display   = provider==='groq'   ? 'block' : 'none';
  document.getElementById('settingsModal').classList.remove('hidden');
};
document.getElementById('closeSettings').onclick = () => document.getElementById('settingsModal').classList.add('hidden');
document.getElementById('saveApiKey').onclick = () => {
  localStorage.setItem('aiProvider',   document.getElementById('aiProvider').value);
  localStorage.setItem('openaiApiKey', document.getElementById('openaiKeyInput').value.trim());
  localStorage.setItem('groqApiKey',   document.getElementById('apiKeyInput').value.trim());
  localStorage.setItem('hfApiKey',     document.getElementById('hfKeyInput').value.trim());
  document.getElementById('settingsModal').classList.add('hidden');
  showToast('Settings saved');
};

// Zoom controls — Ctrl+/- keyboard shortcuts
function applyZoom(level) {
  document.body.style.zoom = level;
  localStorage.setItem('zoomLevel', level);
  updateZoomDisplay();
}

function updateZoomDisplay() {
  const cur = parseFloat(localStorage.getItem('zoomLevel') || '1');
  const el = document.getElementById('zoomDisplay');
  if (el) el.textContent = Math.round(cur * 100) + '%';
}

document.addEventListener('keydown', (e) => {
  if (!e.ctrlKey) return;
  if (e.key === '=' || e.key === '+') {
    e.preventDefault();
    const cur = parseFloat(localStorage.getItem('zoomLevel') || '1');
    applyZoom(Math.min(1.5, cur + 0.1).toFixed(1));
  } else if (e.key === '-') {
    e.preventDefault();
    const cur = parseFloat(localStorage.getItem('zoomLevel') || '1');
    applyZoom(Math.max(0.6, cur - 0.1).toFixed(1));
  } else if (e.key === '0') {
    e.preventDefault();
    applyZoom('1');
  }
});

// ── AUTH ──────────────────────────────────────────────────────────────────────
let authMode = 'signin';

document.getElementById('tabSignin').onclick = () => {
  authMode = 'signin';
  document.getElementById('tabSignin').classList.add('active');
  document.getElementById('tabSignup').classList.remove('active');
  document.getElementById('authSubmit').textContent = 'Sign in';
};
document.getElementById('tabSignup').onclick = () => {
  authMode = 'signup';
  document.getElementById('tabSignup').classList.add('active');
  document.getElementById('tabSignin').classList.remove('active');
  document.getElementById('authSubmit').textContent = 'Create account';
};

document.getElementById('authSubmit').onclick = async () => {
  const email = document.getElementById('authEmail').value.trim();
  const pass  = document.getElementById('authPassword').value;
  const errEl = document.getElementById('authError');
  if (!email || !pass) { errEl.textContent='Enter email and password'; errEl.style.display='block'; return; }
  errEl.style.display = 'none';
  document.getElementById('authSubmit').textContent = 'Please wait…';
  try {
    const fb = window.__firebase;
    if (!fb || !auth) { throw new Error('Cloud sign-in is unavailable. Choose Continue without account for local mode.'); }
    if (authMode==='signup') {
      await fb.createUserWithEmailAndPassword(auth, email, pass);
    } else {
      await fb.signInWithEmailAndPassword(auth, email, pass);
    }
    showApp(true);
  } catch (e) {
    errEl.textContent = e.message.replace('Firebase: ','').replace(/\(auth\/.*\)/,'').trim();
    errEl.style.display = 'block';
    document.getElementById('authSubmit').textContent = authMode==='signup' ? 'Create account' : 'Sign in';
  }
};

document.getElementById('authSkip').onclick = () => {
  currentUser = null;
  showApp();
};

document.getElementById('signOutBtn').onclick = async () => {
  if (auth) await window.__firebase.signOut(auth);
  currentUser = null;
  updateAccountUI();
  document.getElementById('settingsModal').classList.add('hidden');
  // Show auth screen again without restarting
  document.getElementById('authScreen').style.display = 'flex';
  document.getElementById('mainApp').style.display = 'none';
  document.getElementById('mainContent').style.display = 'none';
  showToast('Signed out');
};

function showApp() {
  document.getElementById('authScreen').style.display  = 'none';
  document.getElementById('mainApp').style.display     = '';
  document.getElementById('mainContent').style.display = '';

  if (currentUser) {
    const prevUser = localStorage.getItem('activeUser');
    if (prevUser && prevUser !== currentUser.uid) {
      // Switching accounts — save current local data under prev user key first
      const keysToSwap = ['studyNotes', 'chatSessions', 'chatCache', 'aiUsage'];
      keysToSwap.forEach(k => {
        const val = localStorage.getItem(k);
        if (val) localStorage.setItem(`${k}_${prevUser}`, val);
      });
      // Load new user's saved data if exists
      keysToSwap.forEach(k => {
        const saved = localStorage.getItem(`${k}_${currentUser.uid}`);
        if (saved) localStorage.setItem(k, saved);
        else localStorage.removeItem(k);
      });
      chatSessions = JSON.parse(localStorage.getItem('chatSessions') || '[]');
    }
    localStorage.setItem('activeUser', currentUser.uid);
  } else {
    // Local only — restore local data
    const prevUser = localStorage.getItem('activeUser');
    if (prevUser) {
      // Save logged-in user data under their key
      ['studyNotes','chatSessions','chatCache','aiUsage'].forEach(k => {
        const val = localStorage.getItem(k);
        if (val) localStorage.setItem(`${k}_${prevUser}`, val);
      });
      // Restore local-only data (stored under 'local' key)
      ['studyNotes','chatSessions','chatCache','aiUsage'].forEach(k => {
        const saved = localStorage.getItem(`${k}_local`);
        if (saved) localStorage.setItem(k, saved);
        else localStorage.removeItem(k);
      });
      chatSessions = JSON.parse(localStorage.getItem('chatSessions') || '[]');
      localStorage.removeItem('activeUser');
    }
  }

  // Force chat page active on load
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-chat').classList.add('active');
  document.querySelector('[data-page="chat"]').classList.add('active');

  renderNotesList(); refreshSelects();
  renderChatTabs();

  // Double render — immediate + after short delay to catch any timing issues
  renderMessages();
  setTimeout(() => { renderMessages(); }, 150);
  loadUsageDisplay();
}

// ── SIGN IN FROM SETTINGS ────────────────────────────────────────────────────
document.addEventListener('click', (e) => {
  if (e.target.id === 'goToSignIn') {
    document.getElementById('settingsModal').classList.add('hidden');
    document.getElementById('authScreen').style.display = 'flex';
    document.getElementById('mainApp').style.display = 'none';
    document.getElementById('mainContent').style.display = 'none';
  }
});

// ── SOUND TOGGLE ─────────────────────────────────────────────────────────────
function initSoundToggle() {
  const btn = document.getElementById('soundToggle');
  if (!btn) return;
  const enabled = localStorage.getItem('soundEnabled') !== 'false';
  btn.classList.toggle('on', enabled);
  btn.onclick = () => {
    const now = localStorage.getItem('soundEnabled') !== 'false';
    localStorage.setItem('soundEnabled', now ? 'false' : 'true');
    btn.classList.toggle('on', !now);
  };
}

// ── SUMMARY TOC ───────────────────────────────────────────────────────────────
function buildSummaryTOC(html) {
  const toc = document.getElementById('summaryTOC');
  if (!toc) return;
  const headers = [];
  const matches = html.matchAll(/<h[23][^>]*>(.*?)<\/h[23]>/g);
  for (const m of matches) {
    headers.push(m[1].replace(/<[^>]+>/g,''));
  }
  if (headers.length < 2) { toc.style.display = 'none'; return; }
  toc.style.display = 'flex';
  toc.innerHTML = `
    <span class="toc-label">Contents</span>
    ${headers.map((h,i) => `<button class="toc-item" onclick="document.querySelectorAll('.ai-output h3,.ai-output h4')[${i}]?.scrollIntoView({behavior:'smooth'})">${h}</button>`).join('')}`;
}

// ── RGB SYNC BUTTON ───────────────────────────────────────────────────────────
function startSyncAnimation() {
  const btn = document.getElementById('refreshSyncBtn');
  if (!btn) return;
  btn.classList.add('syncing');
  btn.disabled = true;
}
function stopSyncAnimation() {
  const btn = document.getElementById('refreshSyncBtn');
  if (!btn) return;
  btn.classList.remove('syncing');
  btn.disabled = false;
}

// ── QUIZ RESET ────────────────────────────────────────────────────────────────
const resetQuizBtn = document.getElementById('resetQuizBtn');
if (resetQuizBtn) {
  resetQuizBtn.onclick = () => {
    quizAnswered = {};
    resetQuizBtn.classList.remove('glow-pulse');
    resetQuizBtn.style.display = 'none';
    if (currentQuiz.length) {
      renderQuiz(true);
      document.getElementById('page-quiz').scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
}

// ── NAVIGATION ────────────────────────────────────────────────────────────────
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('page-'+btn.dataset.page).classList.add('active');
  });
});

// ── INIT ──────────────────────────────────────────────────────────────────────
applyTheme(localStorage.getItem('theme') || 'dark');
const savedZoom = localStorage.getItem('zoomLevel');
if (savedZoom) document.body.style.zoom = savedZoom;
setTimeout(updateZoomDisplay, 100);
initFirebase();