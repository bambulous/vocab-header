const test = require('node:test');
const assert = require('node:assert');
const { QUESTIONS, TOPICS } = require('../src/questions.js');
const { pickRound, shuffle } = require('../src/select.js');

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

test('8 topics, each with 12 to 15 questions', () => {
  assert.strictEqual(TOPICS.length, 8);
  for (const t of TOPICS) {
    const n = QUESTIONS.filter(q => q.topic === t).length;
    assert.ok(n >= 12 && n <= 15, `${t} has ${n}`);
  }
});

test('every question is complete and valid', () => {
  for (const q of QUESTIONS) {
    for (const k of ['id', 'topic', 'type', 'prompt', 'answer', 'meaning', 'example', 'context']) {
      assert.ok(typeof q[k] === 'string' && q[k].trim(), `${q.id} missing ${k}`);
    }
    assert.ok(['gap', 'category', 'meaning'].includes(q.type), q.id);
    assert.strictEqual(q.wrong.length, 2, q.id);
    assert.ok(!q.wrong.includes(q.answer), q.id);
    assert.notStrictEqual(q.wrong[0], q.wrong[1], q.id);
    assert.ok(TOPICS.includes(q.topic), q.id);
  }
});

test('ids are unique', () => {
  const ids = QUESTIONS.map(q => q.id);
  assert.strictEqual(new Set(ids).size, ids.length);
});

test('spec examples are present', () => {
  assert.ok(QUESTIONS.some(q => q.prompt === 'I have played in a ........ team.' && q.answer === 'football'));
  assert.ok(QUESTIONS.some(q => q.prompt === 'Select the action that can be done alone.' && q.answer === 'read'));
});

test('pickRound for one topic', () => {
  const r = pickRound('Sports', 10, seeded(1));
  assert.strictEqual(r.length, 10);
  assert.strictEqual(new Set(r.map(q => q.id)).size, 10);
  assert.ok(r.every(q => q.topic === 'Sports'));
});

test('pickRound Mixed draws from several topics', () => {
  const r = pickRound('Mixed', 10, seeded(7));
  assert.strictEqual(r.length, 10);
  assert.ok(new Set(r.map(q => q.topic)).size >= 2);
});

test('pickRound caps at topic size', () => {
  const n = QUESTIONS.filter(q => q.topic === 'Sports').length;
  const r = pickRound('Sports', 50, seeded(3));
  assert.strictEqual(r.length, n);
  assert.strictEqual(new Set(r.map(q => q.id)).size, n);
});

test('different seeds give different orders', () => {
  const a = pickRound('Food', 10, seeded(1)).map(q => q.id).join();
  const b = pickRound('Food', 10, seeded(2)).map(q => q.id).join();
  assert.notStrictEqual(a, b);
});

test('shuffle returns a copy with same items', () => {
  const src = [1, 2, 3, 4, 5];
  const out = shuffle(src, seeded(5));
  assert.deepStrictEqual([...out].sort(), src);
  assert.deepStrictEqual(src, [1, 2, 3, 4, 5]);
});

test('each example sentence contains the answer or its stem', () => {
  for (const q of QUESTIONS) {
    const stem = q.answer.split(' ')[0].toLowerCase().slice(0, 4);
    assert.ok(q.example.toLowerCase().includes(stem), `${q.id}: "${q.answer}" not in "${q.example}"`);
  }
});

test('answers are unique within a topic', () => {
  for (const t of TOPICS) {
    const a = QUESTIONS.filter(q => q.topic === t).map(q => q.answer);
    assert.strictEqual(new Set(a).size, a.length, t);
  }
});
