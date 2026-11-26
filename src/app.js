/* Screen flow and wiring. */
(function (root) {
  const VH = root.VH;
  const $ = id => document.getElementById(id);
  const TOPIC_STYLE = {
    'Sports': ['⚽', '#2f7de1'], 'Hobbies': ['🎨', '#a05ee0'], 'Food': ['🍎', '#e5484d'],
    'Family': ['👨‍👩‍👧', '#f28c28'], 'School': ['📚', '#23a55a'], 'Daily Routines': ['⏰', '#0fa3b1'],
    'Animals': ['🐘', '#8a6a3f'], 'Weather': ['🌦️', '#4a90c2'], 'Mixed': ['🎲', '#1f2a44'],
  };

  let checkRaf = 0;

  VH.show = function (id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    document.body.classList.toggle('in-game', id === 'screen-game');
    if (id !== 'screen-check') { cancelAnimationFrame(checkRaf); VH.checkRunning = false; }
  };

  function buildTopics() {
    const grid = $('topic-grid');
    [...VH.TOPICS, 'Mixed'].forEach(t => {
      const [emoji, color] = TOPIC_STYLE[t] || ['❓', '#555'];
      const n = t === 'Mixed' ? VH.QUESTIONS.length : VH.QUESTIONS.filter(q => q.topic === t).length;
      const b = document.createElement('button');
      b.className = 'topic-card';
      b.style.background = color;
      b.innerHTML = `<span class="emoji">${emoji}</span><span>${t}</span><span class="count">${n} questions</span>`;
      b.addEventListener('click', () => { VH.sound.play('click'); VH.topic = t; openCheck(); });
      grid.appendChild(b);
    });
  }

  function openCheck() {
    $('check-topic').textContent = VH.topic;
    VH.show('screen-check');
    const msg = $('check-msg');
    const video = $('video');
    if (VH.tracking.isReady()) { runCheck(); return; }
    msg.className = 'check-msg';
    msg.textContent = 'Starting camera and face tracking… (allow camera access if Chrome asks)';
    const onCheck = () => $('screen-check').classList.contains('active');
    VH.tracking.start(video).then(() => {
      if (!onCheck()) return;   // the teacher already left this screen
      msg.textContent = 'Stand about 2 metres from the camera. Team A on the left, Team B on the right.';
      runCheck();
    }).catch(err => {
      if (!onCheck()) return;
      msg.className = 'check-msg error';
      msg.textContent = err.message;
      $('btn-play-cam').disabled = true;
    });
  }

  function runCheck() {
    const canvas = $('check-canvas');
    const ctx = canvas.getContext('2d');
    const tick = (now) => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== w) { canvas.width = w; canvas.height = h; }
      ctx.clearRect(0, 0, w, h);
      const sides = VH.tracking.read(now);
      ['check-a', 'check-b'].forEach((id, i) => {
        const el = $(id), name = i ? 'Team B' : 'Team A';
        el.classList.toggle('ok', !!sides[i]);
        el.textContent = sides[i] ? `${name}: ready ✔` : `${name}: step into view`;
        if (sides[i]) {
          ctx.fillStyle = i ? '#f28c28' : '#2f7de1';
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(sides[i].x * w, sides[i].y * h, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      });
      $('btn-play-cam').disabled = !(sides[0] && sides[1]);
      checkRaf = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(checkRaf);
    VH.checkRunning = true;
    checkRaf = requestAnimationFrame(tick);
  }

  function updateMute() { $('mute').textContent = VH.sound.isMuted() ? '🔇' : '🔊'; }

  buildTopics();
  updateMute();
  $('btn-start').addEventListener('click', () => { VH.sound.play('click'); VH.show('screen-topic'); });
  $('btn-back-topic').addEventListener('click', () => VH.show('screen-topic'));
  $('btn-play-cam').addEventListener('click', () => VH.startRound('camera'));
  $('btn-play-keys').addEventListener('click', () => VH.startRound('keyboard'));
  $('btn-quit').addEventListener('click', () => VH.endRound());
  $('btn-again').addEventListener('click', () => VH.startRound(VH.lastMode || 'keyboard'));
  $('btn-topics').addEventListener('click', () => VH.show('screen-topic'));
  $('mute').addEventListener('click', () => { VH.sound.setMuted(!VH.sound.isMuted()); updateMute(); });

  const start = VH.startRound;
  VH.startRound = (m) => { VH.lastMode = m; start(m); };
})(window);
