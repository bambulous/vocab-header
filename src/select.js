/* Random selection helpers. */
(function (root) {
  function shuffle(arr, rng) {
    const r = rng || Math.random;
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function pickRound(topic, n, rng) {
    const bank = (typeof module !== 'undefined' && module.exports)
      ? require('./questions.js').QUESTIONS
      : root.VH.QUESTIONS;
    const pool = topic === 'Mixed' ? bank : bank.filter(q => q.topic === topic);
    return shuffle(pool, rng).slice(0, Math.min(n, pool.length));
  }

  const api = { shuffle, pickRound };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root.VH = root.VH || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);
