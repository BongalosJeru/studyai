const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

test('local mode, navigation and note storage without external services', async () => {
  const read = name => fs.readFileSync(path.join(__dirname, '../src/renderer', name), 'utf8');
  const dom = new JSDOM(read('index.html'), { url: 'https://studyai.test/', runScripts: 'outside-only' });
  const w = dom.window;
  const byId = id => w.document.getElementById(id);
  try {
    w.matchMedia=()=>({matches:false,addEventListener(){}});
    w.ResizeObserver=class {observe(){} disconnect(){}};
    w.requestAnimationFrame=f=>w.setTimeout(f,1);
    w.cancelAnimationFrame=w.clearTimeout;
    w.HTMLCanvasElement.prototype.getContext=()=>({});
    w.HTMLElement.prototype.scrollIntoView=()=>{};
    Object.defineProperty(w.HTMLElement.prototype,'innerText',{get(){return this.textContent},set(v){this.textContent=v}});
    Object.defineProperty(w.document,'fonts',{value:{ready:Promise.resolve()}});
    w.eval(read('app.js').replaceAll('import.meta.url','document.baseURI'));
    byId('authSkip').click();
    assert.equal(byId('authScreen').style.display, 'none');
    for (const page of ['chat', 'summary', 'quiz', 'flashcards', 'notes']) {
      w.document.querySelector('[data-page="' + page + '"]').click();
      assert.ok(byId('page-' + page).classList.contains('active'));
    }
    byId('noteTitleInput').value = 'Biology';
    byId('notesInput').value = 'Plants use sunlight.';
    await byId('saveNotes').onclick();
    assert.equal(JSON.parse(w.localStorage.getItem('studyNotes'))[0].title, 'Biology');
    w.loadNote(0);
    assert.equal(byId('notesInput').value, 'Plants use sunlight.');
    byId('plus6').click();
    byId('notesInput').value='Review questions';
    await byId('saveNotes').onclick();
    const saved=JSON.parse(w.localStorage.getItem('studyNotes'));
    assert.equal(saved.length,1);
    assert.equal(saved[0].pages.length,2);
    assert.equal(saved[0].pages[0].bodyText,'Plants use sunlight.');
    assert.equal(saved[0].pages[1].bodyText,'Review questions');
  } finally {
    w.close();
  }
});
