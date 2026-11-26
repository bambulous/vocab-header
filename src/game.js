/* Game screen: drawing, input and the main loop. */
(function (root) {
  const VH = root.VH;
  const TEAM = [
    { name: 'Team A', color: '#2f7de1', dark: '#1d5bb0' },
    { name: 'Team B', color: '#f28c28', dark: '#c4660f' },
  ];
  const BALL_COLORS = ['#ffc83d', '#ff7aa8', '#5ed68f', '#8ec5ff', '#c59bff'];
  const X_GAIN = 1.4;           // amplifies head movement inside each half
  const KEY_SPEED = 1.2;        // half-widths per second
  const HEAD_R = 0.05;          // marker radius in half-width units

  let canvas, ctx, W = 0, H = 0, dpr = 1;
  let game = null, mode = 'keyboard', raf = 0, lastT = 0, endAt = 0;
  let heads = [null, null];
  let keyX = [0.5, 0.5];
  const keys = new Set();
  let fx = [];                   // floating texts and particles
  let flash = [null, null];      // {color, until}
  let shake = [0, 0];

  function layout() {
    dpr = root.devicePixelRatio || 1;
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (game) game.aspect = playH() / halfW();
  }
  const halfW = () => W / 2;
  const headerH = () => Math.max(150, H * 0.2);
  const playH = () => H - headerH();
  const toPx = (team, x, y) => [team * halfW() + x * halfW(), headerH() + y * playH()];

  function videoCover(v) {
    const vw = v.videoWidth || 1280, vh = v.videoHeight || 720;
    const s = Math.max(W / vw, H / vh);
    const dw = vw * s, dh = vh * s;
    return { dx: (W - dw) / 2, dy: (H - dh) / 2, dw, dh };
  }

  /* Convert a tracked head (mirrored video coords) to team-local coords. */
  function headToLocal(team, p) {
    const v = VH.tracking.video();
    const c = videoCover(v);
    const px = c.dx + p.x * c.dw, py = c.dy + p.y * c.dh;
    let lx = (px - team * halfW()) / halfW();
    lx = Math.min(1, Math.max(0, 0.5 + (lx - 0.5) * X_GAIN));
    const ly = Math.min(1.2, Math.max(-0.2, (py - headerH()) / playH()));
    return { x: lx, y: ly };
  }

  function readInput(dt, now) {
    if (mode === 'camera') {
      const raw = VH.tracking.read(now);
      heads = raw.map((p, i) => (p ? headToLocal(i, p) : null));
    } else {
      const dirs = [
        (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0),
        (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0),
      ];
      keyX = keyX.map((x, i) => Math.min(0.97, Math.max(0.03, x + dirs[i] * KEY_SPEED * dt)));
      heads = keyX.map(x => ({ x, y: 0.85 }));
    }
  }

  function onResult(team, res) {
    const h = heads[team];
    const [px, py] = h ? toPx(team, h.x, h.y) : toPx(team, 0.5, 0.5);
    if (res === 'correct') {
      VH.sound.play('correct');
      flash[team] = { color: 'rgba(35,165,90,.28)', until: performance.now() + 350 };
      fx.push({ kind: 'text', text: '+10', color: '#23a55a', x: px, y: py, t: 0, life: 1 });
      for (let i = 0; i < 18; i++) fx.push(particle(px, py, BALL_COLORS[i % BALL_COLORS.length]));
    } else {
      VH.sound.play('wrong');
      flash[team] = { color: 'rgba(229,72,77,.3)', until: performance.now() + 450 };
      shake[team] = 0.4;
      fx.push({ kind: 'text', text: '−1 ♥', color: '#e5484d', x: px, y: py, t: 0, life: 1 });
      for (let i = 0; i < 10; i++) fx.push(particle(px, py, '#9aa3b5'));
    }
  }

  function particle(x, y, color) {
    const a = Math.random() * Math.PI * 2, s = 150 + Math.random() * 250;
    return { kind: 'p', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 100, color, t: 0, life: 0.7 };
  }

  function update(dt, now) {
    readInput(dt, now);
    const paused = mode === 'camera' ? heads.map(h => !h) : [false, false];
    VH.step(game, dt, paused);
    for (let i = 0; i < 2; i++) {
      if (paused[i] || !heads[i]) continue;
      const res = VH.hit(game, i, heads[i].x, heads[i].y);
      if (res) onResult(i, res);
    }
    fx.forEach(f => {
      f.t += dt;
      if (f.kind === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 600 * dt; }
      else f.y -= 60 * dt;
    });
    fx = fx.filter(f => f.t < f.life);
    shake = shake.map(s => Math.max(0, s - dt));
    if (game.over && !endAt) { endAt = now + 1500; VH.sound.play('end'); }
  }

  /* ---------- drawing ---------- */

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrap(text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  function fitText(text, maxW, maxLines, startSize, minSize, weight) {
    for (let s = startSize; s >= minSize; s -= 2) {
      ctx.font = `${weight} ${s}px Fredoka, 'Trebuchet MS', sans-serif`;
      const lines = wrap(text, maxW);
      if (lines.length <= maxLines && lines.every(l => ctx.measureText(l).width <= maxW)) return { size: s, lines };
    }
    ctx.font = `${weight} ${minSize}px Fredoka, 'Trebuchet MS', sans-serif`;
    return { size: minSize, lines: wrap(text, maxW) };
  }

  function drawBackground(now) {
    ctx.fillStyle = '#fff8ec';
    ctx.fillRect(0, 0, W, H);
    const v = VH.tracking.video();
    if (mode === 'camera' && v && v.readyState >= 2) {
      const c = videoCover(v);
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.translate(W, 0); ctx.scale(-1, 1);
      ctx.drawImage(v, W - c.dx - c.dw, c.dy, c.dw, c.dh);
      ctx.restore();
    }
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i ? 'rgba(242,140,40,.07)' : 'rgba(47,125,225,.07)';
      ctx.fillRect(i * halfW(), 0, halfW(), H);
      if (flash[i] && flash[i].until > now) {
        ctx.fillStyle = flash[i].color;
        ctx.fillRect(i * halfW(), 0, halfW(), H);
      }
    }
    ctx.fillStyle = '#1f2a44';
    ctx.fillRect(W / 2 - 3, 0, 6, H);
  }

  function drawHeader(i) {
    const t = game.teams[i], team = TEAM[i];
    const x0 = i * halfW() + 16, w = halfW() - 32, hh = headerH() - 16;
    ctx.fillStyle = team.color;
    roundRect(x0, 10, w, hh, 22); ctx.fill();

    const topRow = 10 + Math.min(52, hh * 0.32);
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(hh * 0.2)}px Fredoka, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`${team.name}  ${t.score}`, x0 + 20, topRow - 6);
    ctx.textAlign = 'right';
    const hearts = '♥'.repeat(Math.max(0, t.hearts)) + '♡'.repeat(3 - Math.max(0, t.hearts));
    ctx.fillText(hearts, x0 + w - 20, topRow - 6);
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(hh * 0.13)}px Fredoka, sans-serif`;
    const qn = Math.min(t.qIndex + 1, game.questions.length);
    ctx.fillText(`Question ${qn} of ${game.questions.length}`, x0 + w / 2, topRow - 6);

    const q = game.questions[t.qIndex];
    const boxY = topRow + 14, boxH = hh - (boxY - 10) - 10;
    ctx.fillStyle = '#fff';
    roundRect(x0 + 12, boxY, w - 24, boxH, 16); ctx.fill();
    if (q && !t.done) {
      const f = fitText(q.prompt, w - 60, 2, 44, 24, 600);
      ctx.fillStyle = '#1f2a44';
      const lh = f.size * 1.15, start = boxY + boxH / 2 - (f.lines.length - 1) * lh / 2;
      f.lines.forEach((l, k) => ctx.fillText(l, x0 + w / 2, start + k * lh));
    }
  }

  function drawBall(i, b, idx) {
    if (b.burst) return;
    const [x, y] = toPx(i, b.x, b.y);
    const r = b.r * halfW();
    ctx.save();
    ctx.fillStyle = 'rgba(31,42,68,.18)';
    ctx.beginPath(); ctx.arc(x + 5, y + 7, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = BALL_COLORS[(idx + i * 2) % BALL_COLORS.length];
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.45, r * 0.3, r * 0.16, -0.6, 0, Math.PI * 2); ctx.fill();
    const f = fitText(b.word, r * 1.6, 3, 40, 28, 700);
    ctx.fillStyle = '#1f2a44';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lh = f.size * 1.05, start = y - (f.lines.length - 1) * lh / 2;
    f.lines.forEach((l, k) => ctx.fillText(l, x, start + k * lh));
    ctx.restore();
  }

  function drawHead(i) {
    const h = heads[i];
    const cx = i * halfW() + halfW() / 2;
    if (!h) {
      if (mode === 'camera' && !game.teams[i].done) {
        ctx.fillStyle = 'rgba(31,42,68,.75)';
        roundRect(cx - 230, headerH() + playH() / 2 - 45, 460, 90, 45); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '700 40px Fredoka, sans-serif';
        ctx.fillText('Step into view', cx, headerH() + playH() / 2);
      }
      return;
    }
    const [x, y] = toPx(i, h.x, h.y);
    const r = HEAD_R * halfW();
    ctx.lineWidth = 10; ctx.strokeStyle = TEAM[i].color;
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = TEAM[i].dark; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(r)}px Fredoka, sans-serif`;
    ctx.fillText(i ? 'B' : 'A', x, y + 2);
  }

  function drawDone(i) {
    const t = game.teams[i];
    if (!t.done) return;
    const cx = i * halfW() + halfW() / 2, cy = headerH() + playH() / 2;
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    roundRect(cx - 260, cy - 80, 520, 160, 30); ctx.fill();
    ctx.fillStyle = t.hearts > 0 ? '#23a55a' : '#e5484d';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 52px Fredoka, sans-serif';
    ctx.fillText(t.hearts > 0 ? 'Finished! 🎉' : 'Out of hearts', cx, cy - 18);
    ctx.fillStyle = '#5b6580'; ctx.font = '600 28px Fredoka, sans-serif';
    ctx.fillText(game.over ? 'Round over' : 'Wait for the other team', cx, cy + 36);
  }

  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    drawBackground(now);
    for (let i = 0; i < 2; i++) {
      ctx.save();
      if (shake[i] > 0) ctx.translate(Math.sin(now / 20) * 12 * shake[i] / 0.4, 0);
      ctx.save();
      ctx.beginPath(); ctx.rect(i * halfW(), 0, halfW(), H); ctx.clip();
      game.teams[i].balls.forEach((b, k) => drawBall(i, b, k));
      drawHead(i);
      ctx.restore();
      drawHeader(i);
      drawDone(i);
      ctx.restore();
    }
    fx.forEach(f => {
      const a = 1 - f.t / f.life;
      ctx.globalAlpha = Math.max(0, a);
      if (f.kind === 'p') {
        ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(f.x, f.y, 7, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = f.color; ctx.font = '700 64px Fredoka, sans-serif';
        ctx.textAlign = 'center'; ctx.fillText(f.text, f.x, f.y - 60);
      }
      ctx.globalAlpha = 1;
    });
  }

  function loop(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0);
    lastT = t;
    update(dt, t);
    draw(t);
    if (endAt && t >= endAt) { stop(); VH.showSummary(game); return; }
    raf = requestAnimationFrame(loop);
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function startRound(m) {
    mode = m;
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    game = VH.createGame(VH.pickRound(VH.topic, 10));
    VH.game = game;
    fx = []; flash = [null, null]; shake = [0, 0]; endAt = 0;
    keyX = [0.5, 0.5]; heads = [null, null];
    VH.show('screen-game');
    layout();
    lastT = performance.now();
    stop();
    raf = requestAnimationFrame(loop);
  }

  function endRound() {
    if (!game) return;
    stop();
    VH.showSummary(game);
  }

  root.addEventListener('resize', () => { if (canvas) layout(); });
  root.addEventListener('keydown', e => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['a', 'd', 'ArrowLeft', 'ArrowRight'].includes(k)) { keys.add(k); e.preventDefault(); }
  });
  root.addEventListener('keyup', e => {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });

  VH.startRound = startRound;
  VH.endRound = endRound;
  VH.stopGame = stop;
})(window);
