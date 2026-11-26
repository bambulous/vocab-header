/* Simple WebAudio sound effects. */
(function (root) {
  let ctx = null;
  let muted = false;
  try { muted = localStorage.getItem('vh-muted') === '1'; } catch (e) { /* storage blocked */ }

  function tone(freq, start, dur, type, vol) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.2, ctx.currentTime + start);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
    o.connect(g).connect(ctx.destination);
    o.start(ctx.currentTime + start);
    o.stop(ctx.currentTime + start + dur + 0.02);
  }

  function play(kind) {
    if (muted) return;
    try {
      ctx = ctx || new (root.AudioContext || root.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      if (kind === 'correct') { tone(660, 0, 0.12, 'triangle'); tone(990, 0.1, 0.2, 'triangle'); }
      else if (kind === 'wrong') { tone(220, 0, 0.25, 'sawtooth', 0.12); tone(160, 0.15, 0.3, 'sawtooth', 0.12); }
      else if (kind === 'end') { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.3, 'triangle')); }
      else if (kind === 'click') { tone(880, 0, 0.06, 'square', 0.08); }
    } catch (e) { /* audio not available */ }
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('vh-muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
  }

  root.VH = root.VH || {};
  root.VH.sound = { play, setMuted, isMuted: () => muted };
})(window);
