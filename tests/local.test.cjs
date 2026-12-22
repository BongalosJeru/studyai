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
    w.eval(read('app.js'));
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
    w.confirm = () => true;
    await w.deleteNote(0);
    assert.equal(JSON.parse(w.localStorage.getItem('studyNotes')).length, 0);
  } finally {
    w.close();
  }
});
