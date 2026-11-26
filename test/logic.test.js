const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/logic.js');

const Q = (id) => ({ id, topic: 'T', type: 'gap', prompt: 'p', answer: 'yes', wrong: ['no1', 'no2'], meaning: 'm', example: 'e', context: 'c' });
const rng = () => 0.3;
const newGame = (n = 3) => L.createGame([Q('a'), Q('b'), Q('c')].slice(0, n), rng);
const ballOf = (g, t, correct) => { const b = g.teams[t].balls.find(x => x.correct === correct && !x.burst); if (b) b.y = 0.5; return b; };

test('createGame starts both teams with 3 balls, 3 hearts, 0 score', () => {
  const g = newGame();
  for (const t of g.teams) {
    assert.strictEqual(t.hearts, 3);
    assert.strictEqual(t.score, 0);
    assert.strictEqual(t.balls.length, 3);
    assert.strictEqual(t.balls.filter(b => b.correct).length, 1);
    assert.deepStrictEqual(t.balls.map(b => b.x).sort(), [0.2, 0.5, 0.8]);
  }
  assert.strictEqual(g.over, false);
});

test('correct hit scores +10 and advances', () => {
  const g = newGame();
  const b = ballOf(g, 0, true);
  assert.strictEqual(L.hit(g, 0, b.x, b.y), 'correct');
  assert.strictEqual(g.teams[0].score, 10);
  assert.strictEqual(g.teams[0].qIndex, 1);
  assert.strictEqual(g.teams[0].balls.length, 3);
  assert.ok(g.teams[0].balls.every(x => !x.burst));
  assert.strictEqual(g.teams[1].score, 0);
});

test('wrong hit costs 1 heart and bursts only that ball', () => {
  const g = newGame();
  const b = ballOf(g, 1, false);
  assert.strictEqual(L.hit(g, 1, b.x, b.y), 'wrong');
  assert.strictEqual(g.teams[1].hearts, 2);
  assert.strictEqual(g.teams[1].balls.filter(x => x.burst).length, 1);
  assert.ok(g.teams[1].mistakes.has('a'));
  assert.strictEqual(L.hit(g, 1, b.x, b.y), null, 'burst ball cannot be hit again');
});

test('three wrong hits make a team done', () => {
  const g = newGame();
  for (let i = 0; i < 3; i++) {
    let b = ballOf(g, 0, false);
    if (!b) { L.spawnBalls(g, 0, rng); b = ballOf(g, 0, false); }
    L.hit(g, 0, b.x, b.y);
  }
  assert.strictEqual(g.teams[0].hearts, 0);
  assert.strictEqual(g.teams[0].done, true);
  assert.strictEqual(L.hit(g, 0, 0.5, 0.5), null);
});

test('balls falling off the bottom respawn without heart loss', () => {
  const g = newGame();
  L.step(g, 100);
  assert.strictEqual(g.teams[0].hearts, 3);
  assert.ok(g.teams[0].balls.every(b => b.y < 0));
});

test('overlapping balls give one result', () => {
  const g = newGame();
  const t = g.teams[0];
  t.balls.forEach(b => { b.x = 0.5; b.y = 0.5; });
  const r = L.hit(g, 0, 0.5, 0.5);
  assert.ok(r === 'correct' || r === 'wrong');
  if (r === 'wrong') assert.strictEqual(t.hearts, 2);
  else assert.strictEqual(t.score, 10);
});

test('finishing all questions sets done, over only when both done', () => {
  const g = newGame(1);
  let b = ballOf(g, 0, true);
  L.hit(g, 0, b.x, b.y);
  assert.strictEqual(g.teams[0].done, true);
  assert.strictEqual(g.over, false);
  b = ballOf(g, 1, true);
  L.hit(g, 1, b.x, b.y);
  assert.strictEqual(g.over, true);
});

test('ball speed rises with question index', () => {
  const g = newGame();
  const v0 = g.teams[0].balls[0].vy;
  const b = ballOf(g, 0, true);
  L.hit(g, 0, b.x, b.y);
  assert.ok(g.teams[0].balls[0].vy > v0);
});

test('assignFaces', () => {
  assert.deepStrictEqual(L.assignFaces([{ x: 0.3, y: 0.5 }]), [{ x: 0.3, y: 0.5 }, null]);
  assert.deepStrictEqual(L.assignFaces([{ x: 0.7, y: 0.5 }]), [null, { x: 0.7, y: 0.5 }]);
  assert.deepStrictEqual(L.assignFaces([{ x: 0.4, y: 0.5 }, { x: 0.1, y: 0.2 }]), [{ x: 0.1, y: 0.2 }, null]);
  assert.deepStrictEqual(L.assignFaces([{ x: 0.8, y: 0.1 }, { x: 0.2, y: 0.9 }]), [{ x: 0.2, y: 0.9 }, { x: 0.8, y: 0.1 }]);
  assert.deepStrictEqual(L.assignFaces([]), [null, null]);
});

test('winner', () => {
  const g = newGame();
  assert.strictEqual(L.winner(g), 'tie');
  g.teams[1].score = 20;
  assert.strictEqual(L.winner(g), 1);
  g.teams[0].score = 30;
  assert.strictEqual(L.winner(g), 0);
});

test('seenQuestions lists questions shown to either team', () => {
  const g = newGame();
  const b = ballOf(g, 0, true);
  L.hit(g, 0, b.x, b.y);
  assert.deepStrictEqual(L.seenQuestions(g).map(q => q.id), ['a', 'b']);
});

test('step skips paused teams', () => {
  const g = newGame();
  const y0 = g.teams[1].balls[0].y;
  L.step(g, 0.5, [false, true]);
  assert.strictEqual(g.teams[1].balls[0].y, y0);
  assert.ok(g.teams[0].balls[0].y > y0);
});

test('balls above the play area cannot be hit', () => {
  const g = newGame();
  const b = g.teams[0].balls[0];
  b.y = -0.05;
  assert.strictEqual(L.hit(g, 0, b.x, b.y), null);
});

test('marker touching the ball edge counts as a hit', () => {
  const g = newGame();
  g.teams[0].balls.forEach(b => { b.y = 0.5; });
  const b = g.teams[0].balls[0];
  assert.ok(L.hit(g, 0, b.x + b.r + L.HEAD_R - 0.01, b.y) !== null);
});

test('assignFaces prefers the largest (nearest) face in each half', () => {
  const near = { x: 0.3, y: 0.5, s: 0.2 }, far = { x: 0.1, y: 0.4, s: 0.05 };
  const right = { x: 0.7, y: 0.5, s: 0.18 };
  assert.deepStrictEqual(L.assignFaces([far, near, right]), [near, right]);
});
