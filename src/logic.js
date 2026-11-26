/* Pure game logic. Coordinates are normalised to a team's half: x, y in 0..1. */
(function (root) {
  const shuffle = (typeof module !== 'undefined' && module.exports)
    ? require('./select.js').shuffle
    : (a, r) => root.VH.shuffle(a, r);

  const LANES = [0.2, 0.5, 0.8];
  const BALL_R = 0.13;       // radius in half-width units
  const BASE_VY = 0.08;      // half-heights per second
  const VY_STEP = 0.01;
  const HEAD_R = 0.05;       // head marker radius in half-width units

  function createGame(questions, rng) {
    const game = {
      questions,
      aspect: 1.125,         // half height / half width, set by the renderer
      over: false,
      rng: rng || Math.random,
      teams: [0, 1].map(() => ({ score: 0, hearts: 3, qIndex: 0, done: false, balls: [], mistakes: new Set() })),
    };
    if (!questions.length) { game.teams.forEach(t => { t.done = true; }); game.over = true; return game; }
    spawnBalls(game, 0); spawnBalls(game, 1);
    return game;
  }

  function spawnBalls(game, teamIdx, rng) {
    const t = game.teams[teamIdx];
    const q = game.questions[t.qIndex];
    if (!q) { t.balls = []; return; }
    const r = rng || game.rng;
    const words = shuffle([{ word: q.answer, correct: true }, { word: q.wrong[0], correct: false }, { word: q.wrong[1], correct: false }], r);
    const lanes = shuffle(LANES, r);
    const vy = BASE_VY + VY_STEP * t.qIndex;
    t.balls = words.map((w, i) => ({
      word: w.word, correct: w.correct, x: lanes[i],
      y: -0.1 - i * 0.12,     // small stagger so balls do not arrive together
      r: BALL_R, vy, burst: false,
    }));
  }

  function step(game, dt, paused) {
    game.teams.forEach((t, i) => {
      if (t.done || (paused && paused[i])) return;
      const live = t.balls.filter(b => !b.burst);
      live.forEach(b => { b.y += b.vy * dt; });
      if (live.every(b => b.y > 1.1)) spawnBalls(game, i);
    });
  }

  function hit(game, teamIdx, hx, hy) {
    const t = game.teams[teamIdx];
    if (t.done || game.over) return null;
    const ball = t.balls.find(b => {
      if (b.burst || b.y < 0) return false;   // not yet visible below the header
      const dx = b.x - hx, dy = (b.y - hy) * game.aspect;
      return Math.hypot(dx, dy) < b.r + HEAD_R;
    });
    if (!ball) return null;
    const q = game.questions[t.qIndex];
    if (ball.correct) {
      t.score += 10;
      t.qIndex += 1;
      if (t.qIndex >= game.questions.length) { t.done = true; t.balls = []; }
      else spawnBalls(game, teamIdx);
      updateOver(game);
      return 'correct';
    }
    ball.burst = true;
    t.hearts -= 1;
    t.mistakes.add(q.id);
    if (t.hearts <= 0) { t.done = true; t.balls = []; }
    updateOver(game);
    return 'wrong';
  }

  function updateOver(game) {
    game.over = game.teams.every(t => t.done);
  }

  /* Pick one face per half. Prefer the largest face (s = face size, nearest to the camera);
     with equal sizes prefer the outermost face. */
  function assignFaces(points) {
    let left = null, right = null;
    const size = p => p.s || 0;
    for (const p of points) {
      if (p.x < 0.5) {
        if (!left || size(p) > size(left) || (size(p) === size(left) && p.x < left.x)) left = p;
      } else if (!right || size(p) > size(right) || (size(p) === size(right) && p.x > right.x)) right = p;
    }
    return [left, right];
  }

  function winner(game) {
    const [a, b] = game.teams.map(t => t.score);
    return a === b ? 'tie' : (a > b ? 0 : 1);
  }

  /* Questions shown to either team, in round order. */
  function seenQuestions(game) {
    const n = Math.max(...game.teams.map(t => Math.min(t.qIndex + (t.done && t.hearts > 0 ? 0 : 1), game.questions.length)));
    return game.questions.slice(0, n);
  }

  const api = { createGame, spawnBalls, step, hit, assignFaces, winner, seenQuestions, BALL_R, HEAD_R };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root.VH = root.VH || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);
