/* End-of-round summary: winner, scores and word cards. */
(function (root) {
  const VH = root.VH;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* Bold the first occurrence of the word (or its first word) in the example. */
  function highlight(example, word) {
    const safe = esc(example);
    const tries = [word, word.split(' ')[0]];
    for (const w of tries) {
      const re = new RegExp('\\b(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-z]*)', 'i');
      if (re.test(example)) return safe.replace(re, '<b>$1</b>');
    }
    return safe;
  }

  function showSummary(game) {
    const w = VH.winner(game);
    const head = document.getElementById('sum-winner');
    if (w === 'tie') { head.textContent = "It's a tie! 🤝"; head.style.color = '#1f2a44'; }
    else { head.textContent = `Team ${w ? 'B' : 'A'} wins! 🏆`; head.style.color = w ? '#f28c28' : '#2f7de1'; }
    document.getElementById('sum-a').textContent = game.teams[0].score;
    document.getElementById('sum-b').textContent = game.teams[1].score;

    const cards = VH.seenQuestions(game).map(q => {
      const tags = [];
      if (game.teams[0].mistakes.has(q.id)) tags.push('<span class="tag">Team A missed</span>');
      if (game.teams[1].mistakes.has(q.id)) tags.push('<span class="tag">Team B missed</span>');
      return `<article class="word-card">
        <p class="word">${esc(q.answer)}</p>
        <p class="meaning">${esc(q.meaning)}</p>
        <span class="ctx">📍 ${esc(q.context)}</span>
        <p class="example">“${highlight(q.example, q.answer)}”</p>
        ${tags.length ? `<div class="tags">${tags.join('')}</div>` : ''}
      </article>`;
    });
    document.getElementById('word-cards').innerHTML = cards.join('') || '<p>No words in this round.</p>';
    VH.show('screen-summary');
  }

  VH.showSummary = showSummary;
})(window);
