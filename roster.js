// Roster with trading-card details
// Expected roster-mens.json shape (every field except name is optional):
// {
//   "players": [
//     { "number": "4", "name": "CJ Happy", "position": "F",
//       "photo": "assets/CJ-Happy.webp",   // portrait headshot, ideally 600×900 or larger
//       "class": "Junior", "height": "6-8", "weight": "215 lbs",
//       "stats": { "PPG": "12.4", "RPG": "6.1" },      // label -> value, shown as chips
//       "strengths": ["Pick-and-pop shooting"],
//       "weaknesses": ["Foul trouble"],
//       "highlights": ["24 points vs. Hofstra"] }
//   ],
//   "coaches": [
//     { "name": "...", "title": "Head Coach", "photo": "...", "bio": "...", "highlights": [] }
//   ]
// }
// position must be one of the keys in POSITION_GROUPS. number is a string so "0" and "00" differ.

(function () {
  const ROSTER_FILE = 'roster-mens.json';

  // Order of the groups on the page, and where the dot sits on the little court (0–100 box).
  const POSITION_GROUPS = [
    { key: 'F', label: 'Forwards', single: 'Forward', marker: { x: 64, y: 20 } },
    { key: 'G', label: 'Guards', single: 'Guard', marker: { x: 42, y: 50 } },
    { key: 'G/F', label: 'Guards/ Forwards', single: 'Guard/Forward', marker: { x: 54, y: 78 } },
    { key: 'C', label: 'Centers', single: 'Center', marker: { x: 80, y: 60 } },
  ];

  const OPEN_MS = 750;
  const CLOSE_MS = 550;
  const EASE = 'cubic-bezier(.2, .8, .2, 1)';

  const section = document.getElementById('roster');
  if (!section) return;
  const groupsEl = section.querySelector('.roster__groups');
  const dialog = section.querySelector('.tcard-dialog');
  const card = dialog.querySelector('.tcard');
  const tilt = dialog.querySelector('.tcard__tilt');
  const inner = dialog.querySelector('.tcard__inner');
  const front = dialog.querySelector('.tcard__face--front');
  const back = dialog.querySelector('.tcard__face--back');
  const flipBtn = dialog.querySelector('.tcard-dialog__flip');

  let openTile = null;
  let busy = false;

  loadRoster().then(render);
  setUpFilters();
  setUpDialog();

  async function loadRoster() {
    try {
      const res = await fetch(ROSTER_FILE);
      const data = await res.json();
      return { players: data.players || [], coaches: data.coaches || [] };
    } catch (err) {
      console.warn(`roster: could not read ${ROSTER_FILE}`);
      return { players: [], coaches: [] };
    }
  }

  // ---------- roster grid ----------

  function render({ players, coaches }) {
    if (!players.length && !coaches.length) {
      groupsEl.replaceChildren(el('p', 'roster__empty', 'The roster will appear here soon.'));
      return;
    }
    const people = [...players.map((p) => ({ ...p, kind: 'player' })), ...coaches.map((c) => ({ ...c, kind: 'coach' }))];

    const groups = POSITION_GROUPS
      .map((group) => buildGroup(group.label, people.filter((p) => p.kind === 'player' && p.position === group.key), 'players', group))
      .filter(Boolean);
    const staff = buildGroup('Coaching Staff', people.filter((p) => p.kind === 'coach'), 'coaches');
    if (staff) {
      staff.hidden = true;
      groups.push(staff);
    }
    groupsEl.replaceChildren(...groups);
  }

  function buildGroup(label, members, kind, position) {
    if (!members.length) return null;
    const group = el('section', 'roster__group');
    group.dataset.kind = kind;
    const headingId = `roster-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`;
    group.setAttribute('aria-labelledby', headingId);

    const head = el('header', 'roster__group-head');
    const heading = el('h3', 'roster__group-title', label);
    heading.id = headingId;
    head.append(heading);
    if (position) head.append(courtDiagram(position));

    const list = el('ul', 'roster__grid');
    for (const person of members) list.append(buildTile(person));
    group.append(head, list);
    return group;
  }

  function buildTile(person) {
    const item = el('li', 'roster__item');
    const btn = el('button', 'roster-tile');
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-label', `${person.name}, ${subtitle(person)}. Open ${person.kind} card`);

    const photo = el('span', 'roster-tile__photo');
    photo.append(avatar(person));
    if (person.kind === 'player') photo.append(el('span', 'roster-tile__num', person.number));

    btn.append(photo, el('span', 'roster-tile__name', person.name));
    btn.addEventListener('click', () => openCard(person, btn));
    item.append(btn);
    return item;
  }

  function subtitle(person) {
    if (person.kind === 'coach') return person.title || 'Coach';
    return `number ${person.number}, ${positionName(person.position)}`;
  }

  function positionName(key) {
    const group = POSITION_GROUPS.find((g) => g.key === key);
    return group ? group.single : key;
  }

  // Half court with the group's spot marked. Decorative: the heading already says the position.
  function courtDiagram(group) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('class', 'roster__court');
    svg.setAttribute('aria-hidden', 'true');
    const { x, y } = group.marker;
    const r = group.key.length > 1 ? 9 : 7;
    svg.innerHTML = `
      <rect x="2" y="2" width="96" height="96" class="court-line court-floor"/>
      <path d="M2 38 A12 12 0 0 1 2 62" class="court-line"/>
      <path d="M98 10 H88 A40 40 0 0 0 88 90 H98" class="court-line"/>
      <rect x="72" y="38" width="26" height="24" class="court-line court-key"/>
      <path d="M72 42 A8 8 0 0 0 72 58" class="court-line"/>
      <line x1="94" y1="45" x2="94" y2="55" class="court-line"/>
      <circle cx="91" cy="50" r="2.5" class="court-hoop"/>
      <circle cx="${x}" cy="${y}" r="${r}" class="court-marker"/>
      <text x="${x}" y="${y}" class="court-marker-label">${group.key}</text>`;
    return svg;
  }

  function avatar(person) {
    if (person.photo) {
      const img = el('img', 'avatar');
      img.src = person.photo;
      img.alt = '';
      img.loading = 'lazy';
      return img;
    }
    const initials = person.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('');
    const span = el('span', 'avatar avatar--initials', initials);
    span.setAttribute('aria-hidden', 'true');
    return span;
  }

  // ---------- filters (Players / Coaches) ----------

  function setUpFilters() {
    const buttons = section.querySelectorAll('.roster__filter');
    for (const btn of buttons) {
      btn.addEventListener('click', () => {
        for (const other of buttons) other.setAttribute('aria-pressed', String(other === btn));
        for (const group of groupsEl.querySelectorAll('.roster__group')) {
          group.hidden = group.dataset.kind !== btn.dataset.filter;
        }
      });
    }
  }

  // ---------- trading card ----------

  function fillCard(person) {
    const isCoach = person.kind === 'coach';
    const panel = el('div', 'tcard__panel');

    const head = el('header', 'tcard__head');
    head.append(el('p', 'tcard__stage', isCoach ? 'Coaching Staff' : positionName(person.position)));
    const name = el('h3', 'tcard__name', person.name);
    name.id = 'tcard-name';
    head.append(name);
    if (!isCoach) {
      const hp = el('p', 'tcard__hp');
      hp.append(el('span', 'tcard__hp-label', 'No.'), document.createTextNode(person.number));
      head.append(hp);
    }

    const photo = el('figure', 'tcard__photo');
    photo.append(avatar(person));

    const strip = isCoach
      ? el('p', 'tcard__strip', person.title || 'Coach')
      : vitals([['Class', person.class], ['Ht', person.height], ['Wt', person.weight]]);

    const body = el('div', 'tcard__body');
    body.tabIndex = 0; // scrollable region must be reachable by keyboard
    body.setAttribute('aria-label', `${person.name} details`);
    if (person.stats && Object.keys(person.stats).length) body.append(statChips(person.stats));
    if (isCoach) {
      body.append(cardSection('Bio', person.bio ? [person.bio] : [], 'tcard__moves', 'p'));
    } else {
      body.append(cardSection('Strengths', person.strengths, 'tcard__moves'));
      body.append(cardSection('Weaknesses', person.weaknesses, 'tcard__weak'));
    }
    body.append(cardSection('Highlights', person.highlights, 'tcard__flavor'));

    panel.append(head, photo, strip, body);
    const shine = el('span', 'tcard__shine');
    shine.setAttribute('aria-hidden', 'true');
    front.replaceChildren(panel, shine);
    body.addEventListener('scroll', () => markOverflow(body));
  }

  // Adds the bottom fade while the details still have more to scroll.
  function markOverflow(body) {
    body.classList.toggle('has-more', body.scrollTop + body.clientHeight < body.scrollHeight - 2);
  }

  // Class / Ht / Wt strip under the photo. A missing value shows a dash so the strip keeps its shape.
  function vitals(rows) {
    const list = el('dl', 'tcard__strip tcard__strip--vitals');
    for (const [label, value] of rows) {
      const cell = el('div', 'tcard__vital');
      cell.append(el('dt', null, label), el('dd', null, value || '—'));
      list.append(cell);
    }
    return list;
  }

  function statChips(stats) {
    const list = el('dl', 'tcard__stats');
    for (const [label, value] of Object.entries(stats)) {
      const chip = el('div', 'tcard__stat');
      chip.append(el('dt', null, label), el('dd', null, value));
      list.append(chip);
    }
    return list;
  }

  function cardSection(title, items, className, tag = 'ul') {
    const wrap = el('section', `tcard__section ${className}`);
    wrap.append(el('h4', 'tcard__section-title', title));
    if (!items || !items.length) {
      wrap.append(el('p', 'tcard__soon', 'Coming soon'));
      return wrap;
    }
    if (tag === 'p') {
      for (const text of items) wrap.append(el('p', 'tcard__text', text));
      return wrap;
    }
    const list = el('ul', 'tcard__list');
    for (const text of items) list.append(el('li', null, text));
    wrap.append(list);
    return wrap;
  }

  // ---------- open / close animation ----------

  function setUpDialog() {
    // Escape: run the animated close instead of the instant one.
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeCard();
    });
    // Clicking the card flips it; clicking the backdrop or the close button closes it.
    dialog.addEventListener('click', (event) => {
      if (event.target.closest('.tcard-dialog__flip')) return;
      if (event.target.closest('.tcard')) {
        if (!window.getSelection().toString()) setFlipped(!isFlipped()); // not while selecting text
        return;
      }
      closeCard();
    });
    flipBtn.addEventListener('click', () => setFlipped(!isFlipped()));
    dialog.addEventListener('close', () => {
      dialog.classList.remove('is-closing');
      if (openTile) {
        openTile.classList.remove('is-lifted');
        openTile.focus();
      }
      openTile = null;
    });
    tilt.addEventListener('pointermove', onTilt);
    tilt.addEventListener('pointerleave', resetTilt);
  }

  function openCard(person, tile) {
    if (busy || dialog.open) return;
    fillCard(person);
    setFlipped(false);
    resetTilt();
    dialog.showModal();
    markOverflow(front.querySelector('.tcard__body'));
    openTile = tile;
    if (reducedMotion()) return;

    busy = true;
    tile.classList.add('is-lifted');
    const fromTile = tileTransform(tile);
    const cardAnim = card.animate(
      [
        { transform: fromTile },
        { transform: 'translateY(-14px) scale(1.04)', offset: 0.7 },
        { transform: 'none' },
      ],
      { duration: OPEN_MS, easing: EASE }
    );
    inner.animate(
      [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }],
      { duration: OPEN_MS, easing: EASE }
    );
    cardAnim.finished.finally(() => { busy = false; });
  }

  function closeCard() {
    if (busy || !dialog.open) return;
    if (reducedMotion() || !openTile) {
      dialog.close();
      return;
    }
    busy = true;
    dialog.classList.add('is-closing');
    resetTilt();
    const toTile = tileTransform(openTile);
    const opts = { duration: CLOSE_MS, easing: 'cubic-bezier(.5, 0, .75, 0)', fill: 'forwards' };
    const cardAnim = card.animate([{ transform: 'none' }, { transform: toTile }], opts);
    // Already showing the back? Then it flies home as is; otherwise it turns over on the way.
    const innerFrames = isFlipped()
      ? [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(180deg)' }]
      : [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }];
    const innerAnim = inner.animate(innerFrames, opts);
    cardAnim.finished.finally(() => {
      dialog.close();
      cardAnim.cancel();
      innerAnim.cancel();
      busy = false;
    });
  }

  // ---------- flip while open ----------

  function isFlipped() {
    return inner.classList.contains('is-flipped');
  }

  // Turns the open card over. The hidden side is made inert so Tab and screen readers skip it.
  function setFlipped(flipped) {
    if (busy) return;
    inner.classList.toggle('is-flipped', flipped);
    flipBtn.setAttribute('aria-pressed', String(flipped));
    front.inert = flipped;
    front.setAttribute('aria-hidden', String(flipped));
    back.setAttribute('aria-hidden', String(!flipped));
  }

  // Transform that puts the centered card over the tile's photo, same width.
  function tileTransform(tile) {
    const from = tile.querySelector('.roster-tile__photo').getBoundingClientRect();
    card.style.transform = 'none';
    const to = card.getBoundingClientRect();
    card.style.transform = '';
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const scale = from.width / to.width;
    return `translate(${dx}px, ${dy}px) scale(${scale})`;
  }

  // ---------- holo tilt ----------

  function onTilt(event) {
    if (busy || reducedMotion() || event.pointerType === 'touch') return;
    const rect = tilt.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    tilt.style.setProperty('--rx', `${(0.5 - py) * 14}deg`);
    tilt.style.setProperty('--ry', `${(px - 0.5) * 14}deg`);
    tilt.style.setProperty('--mx', `${px * 100}%`);
    tilt.style.setProperty('--my', `${py * 100}%`);
  }

  function resetTilt() {
    for (const prop of ['--rx', '--ry', '--mx', '--my']) tilt.style.removeProperty(prop);
  }

  // ---------- helpers ----------

  function reducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text; // textContent, never innerHTML, for data
    return node;
  }
})();
