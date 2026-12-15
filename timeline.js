// Season timeline
// Expected schedule.json shape: one list of games per team.
// {
//   "womens": [
//     { "date": "2026-11-02", "opponent": "Carnegie Mellon", "location": "home",
//       "time": "4:00 pm", "venue": "Jadwin Gymnasium" }
//   ],
//   "mens": [ ... ]
// }
// location is "home", "away" or "neutral"; time and venue are optional.

(function () {
  // Which team's schedule to show: 'womens' or 'mens'. Must match a key in schedule.json.
  const TEAM = document.body.dataset.team || 'mens'; // from <body data-team="...">

  const PX_PER_DAY = 14; //one day is 14px
  const EDGE_PAD = 40;   // space before the first month and after the last
  const CARD_GAP = 6;    // minimum space between two cards in the same lane

  // rows for the cards to sit in
  const LANES = [
    { side: 'above', level: 0 },
    { side: 'below', level: 0 },
    { side: 'above', level: 1 },
    { side: 'below', level: 1 },
  ];

  const section = document.getElementById('timeline');

  if (!section) return;
  const scroller = section.querySelector('.timeline__scroller');
  const track = section.querySelector('.timeline__track');

  loadGames().then((games) => (games.length ? render(games) : showEmpty()));

  async function loadGames() {
    try {
      const res = await fetch('../schedule.json');
      const schedule = await res.json();
      const games = schedule[TEAM]; // pick this team's list out of the file
      if (Array.isArray(games) && games.length) return games;
    } catch (err) {
    }
    console.warn(`timeline: no "${TEAM}" games found in schedule.json`);
    return [];
  }

  // No usable data, replace the empty timeline with a short message.
  function showEmpty() {
    scroller.replaceWith(el('p', 'timeline__empty', 'The schedule will appear here soon.'));
  }

  function render(rawGames) {
    const games = rawGames
      .map((g) => ({ ...g, day: parseDate(g.date) }))
      .sort((a, b) => a.day - b.day);

    const first = games[0].day; //first game
    const last = games[games.length - 1].day; //last game
    const start = new Date(first.getFullYear(), first.getMonth(), 1);
    const end = new Date(last.getFullYear(), last.getMonth() + 1, 0);
    const xOf = (date) => EDGE_PAD + daysBetween(start, date) * PX_PER_DAY;

    track.style.width = xOf(end) + EDGE_PAD + 'px';
    // The line and month labels are visual only: every card already says its date,
    // so aria-hidden keeps screen readers from reading "November December January…".
    const axis = el('div', 'timeline__axis');
    axis.setAttribute('aria-hidden', 'true');
    track.replaceChildren(axis);

    // Month labels, starting at the 1st of each month.
    for (let m = start; m <= end; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
      const label = el('div', 'timeline__month', m.toLocaleDateString('en-US', { month: 'long' }));
      label.style.setProperty('--x', xOf(m) + 'px');
      label.setAttribute('aria-hidden', 'true');
      track.append(label);
    }

    // The games are a real ordered list, so screen readers announce "list, 29 items"
    // and let users move through it game by game.
    const list = el('ol', 'timeline__games');
    track.append(list);

    // Card width  in timeline.css
    const css = getComputedStyle(section);
    const cardW = parseFloat(css.getPropertyValue('--tl-card-w'));
    const nudge = parseFloat(css.getPropertyValue('--tl-card-nudge'));

    const laneEnds = LANES.map(() => -Infinity); // right edge of the last card in each lane
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let nextGameX = null;

    for (const game of games) {
      const x = xOf(game.day);
      const cardLeft = x - nudge;

      // Put the card in the first lane it fits in. If none has room (a busy
      // stretch of the schedule), show only the dot until it is hovered.
      let laneIndex = laneEnds.findIndex((laneEnd) => laneEnd + CARD_GAP <= cardLeft);
      const dotOnly = laneIndex === -1;
      if (dotOnly) laneIndex = 0;
      else laneEnds[laneIndex] = cardLeft + cardW;
      const lane = LANES[laneIndex];

      const item = el('li', `game game--${lane.side}`);
      item.style.setProperty('--x', x + 'px');
      item.style.setProperty('--level', lane.level);
      if (dotOnly) item.classList.add('game--dot-only');
      if (game.day >= today && nextGameX === null) nextGameX = x; // first upcoming game

      item.append(el('span', 'game__stem'), el('span', 'game__dot'), buildCard(game));
      // Hovering or focusing a game again undoes an earlier Escape.
      item.addEventListener('mouseenter', () => item.classList.remove('game--dismissed'));
      item.addEventListener('focusin', () => item.classList.remove('game--dismissed'));
      list.append(item);
    }

    // Escape closes whichever card is open (hover content must be dismissible, WCAG 1.4.13).
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      for (const open of list.querySelectorAll('.game:hover, .game:focus-within')) {
        open.classList.add('game--dismissed');
      }
    });

    if (nextGameX !== null) scroller.scrollLeft = nextGameX - scroller.clientWidth / 4;
  }

  function buildCard(game) {
    const card = el('div', 'game__card');
    card.tabIndex = 0;
    card.append(
      el('span', 'game__date', game.day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
      el('span', 'game__opponent', `vs ${game.opponent}`)
    );

    const details = el('span', 'game__details');
    const where = { home: 'Home', away: 'Away', neutral: 'Neutral site' }[game.location];
    for (const line of [game.time, game.venue, where]) {
      if (line) details.append(el('span', null, line));
    }
    card.append(details);
    return card;
  }

  // --- helpers ---

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text; // textContent, never innerHTML, for data
    return node;
  }

  // "2026-11-02" -> local midnight. new Date("2026-11-02")
  function parseDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function daysBetween(a, b) {
    return Math.round((b - a) / 86400000);
  }
})();
