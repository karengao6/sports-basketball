// Roster with trading-card details
// Expected roster-mens.json shape (every field except name is optional):
// {
//   "players": [
//     { "number": "4", "name": "CJ Happy", "position": "F",
//       "photo": "assets/cj-happy.webp",   // portrait headshot, ideally 600×900 or larger
//       "class": "Junior", "height": "6-8", "weight": "215 lbs",
//       "stats": { "PPG": "12.4", "RPG": "6.1" },      // label -> value, shown as chips
//       "strengths": ["Pick-and-pop shooting"],
//       "weaknesses": ["Foul trouble"],
//       "highlights": ["24 points vs. Hofstra"],
//       "note": "Listed at center. Grouped with the forwards." }  // listed in a notes block below the binder
//   ],
//   "coaches": [
//     { "name": "...", "title": "Head Coach", "photo": "...", "bio": "...", "highlights": [] }
//   ]
// }
// position must be one of the keys in POSITION_GROUPS. number is a string so "0" and "00" differ.

(function () {
  const ROSTER_FILE = 'roster.json'; // the roster in the same folder as the page

  // Order of the groups on the page, and where the dot sits on the little court (0–100 box).
  const POSITION_GROUPS = [
    { key: 'F', label: 'Forwards', tab: 'Forwards', single: 'Forward', marker: { x: 64, y: 20 } },
    { key: 'G', label: 'Guards', tab: 'Guards', single: 'Guard', marker: { x: 42, y: 50 } },
    { key: 'G/F', label: 'Guards / Forwards', tab: 'G / F', single: 'Guard/Forward', marker: { x: 54, y: 78 } },
    { key: 'C', label: 'Centers', tab: 'Centers', single: 'Center', marker: { x: 80, y: 60 } },
  ];

  const POCKETS_PER_PAGE = 9; // 3 × 3, like a standard binder sheet

  const OPEN_MS = 750;
  const CLOSE_MS = 550;
  const EASE = 'cubic-bezier(.2, .8, .2, 1)';

  const section = document.getElementById('roster');
  if (!section) return;
  const pagesEl = section.querySelector('.binder__pages');
  const tabsEl = section.querySelector('.binder__tabs');
  const statusEl = section.querySelector('.binder__status');
  const turnButtons = [...section.querySelectorAll('.binder__turn')];
  const narrow = window.matchMedia('(max-width: 760px)');
  const dialog = section.querySelector('.tcard-dialog');
  const card = dialog.querySelector('.tcard');
  const tilt = dialog.querySelector('.tcard__tilt');
  const inner = dialog.querySelector('.tcard__inner');
  const front = dialog.querySelector('.tcard__face--front');
  const back = dialog.querySelector('.tcard__face--back');
  const flipBtn = dialog.querySelector('.tcard-dialog__flip');

  let openTile = null;
  let busy = false;
  let sections = []; // [{ label, tab, group, people, firstPage }]
  let pages = [];    // [{ section, people, part, parts }]
  let spreadStart = 0;

  loadRoster().then(render);
  setUpBinder();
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

  // ---------- binder ----------
  // Every section (a position, or the coaching staff) starts on a fresh page, nine pockets a
  // page like a real card binder. Wide screens show two pages side by side, phones show one.

  function render({ players, coaches }) {
    const people = [
      ...players.map((p) => ({ ...p, kind: 'player' })),
      ...coaches.map((c) => ({ ...c, kind: 'coach' })),
    ];
    if (!people.length) {
      pagesEl.replaceChildren(el('p', 'roster__empty', 'The roster will appear here soon.'));
      return;
    }

    sections = [
      ...POSITION_GROUPS.map((group) => ({
        label: group.label,
        tab: group.tab,
        group,
        people: people.filter((p) => p.kind === 'player' && p.position === group.key),
      })),
      { label: 'Coaching Staff', tab: 'Coaches', people: people.filter((p) => p.kind === 'coach') },
    ].filter((s) => s.people.length);

    pages = [];
    for (const s of sections) {
      s.firstPage = pages.length;
      const parts = Math.ceil(s.people.length / POCKETS_PER_PAGE);
      for (let part = 0; part < parts; part++) {
        const start = part * POCKETS_PER_PAGE;
        pages.push({ section: s, people: s.people.slice(start, start + POCKETS_PER_PAGE), part: part + 1, parts });
      }
    }

    buildTabs();
    showSpread(0);
    renderNotes(players);
    narrow.addEventListener('change', () => showSpread(spreadStart));
  }

  // Roster notes (e.g. a player grouped outside their listed position) sit under the binder.
  function renderNotes(players) {
    const noted = players.filter((p) => p.note);
    if (!noted.length) return;
    const notes = el('aside', 'roster__notes');
    notes.setAttribute('aria-label', 'Roster notes');
    notes.append(el('h3', 'roster__notes-title', 'Notes'));
    const list = el('ul', 'roster__notes-list');
    for (const p of noted) {
      const item = el('li', 'roster__note');
      const who = p.number ? `No. ${p.number} ${p.name}` : p.name;
      item.append(el('strong', 'roster__note-name', `${who}: `), p.note);
      list.append(item);
    }
    notes.append(list);
    section.querySelector('.binder').after(notes);
  }

  function pagesPerSpread() {
    return narrow.matches ? 1 : 2;
  }

  function setUpBinder() {
    for (const btn of turnButtons) {
      btn.addEventListener('click', () => {
        showSpread(spreadStart + Number(btn.dataset.dir) * pagesPerSpread(), Number(btn.dataset.dir));
        // A button that just became disabled drops focus; hand it to the other one.
        if (btn.disabled) turnButtons.find((b) => b !== btn).focus();
      });
    }
  }

  function buildTabs() {
    const tabs = sections.map((s, i) => {
      const tab = el('button', `binder__tab binder__tab--${i % 4}`, s.tab);
      tab.type = 'button';
      tab.addEventListener('click', () => {
        const dir = Math.sign(s.firstPage - spreadStart) || null;
        showSpread(s.firstPage, dir);
      });
      return tab;
    });
    tabsEl.replaceChildren(...tabs);
  }

  function showSpread(start, direction = null) {
    const per = pagesPerSpread();
    spreadStart = Math.max(0, Math.min(start, pages.length - 1));
    const shown = [];
    for (let i = spreadStart; i < spreadStart + per; i++) {
      shown.push(pages[i] ? buildPage(pages[i], i) : blankPage());
    }
    pagesEl.replaceChildren(...shown);

    const current = pages[spreadStart].section;
    tabsEl.querySelectorAll('.binder__tab').forEach((tab, i) => {
      if (sections[i] === current) tab.setAttribute('aria-current', 'true');
      else tab.removeAttribute('aria-current');
    });

    const last = Math.min(spreadStart + per, pages.length);
    turnButtons[0].disabled = spreadStart === 0;
    turnButtons[1].disabled = last >= pages.length;
    statusEl.textContent = last - spreadStart > 1
      ? `Pages ${spreadStart + 1}–${last} of ${pages.length}`
      : `Page ${spreadStart + 1} of ${pages.length}`;

    if (direction && !reducedMotion()) {
      pagesEl.animate(
        [{ opacity: 0, transform: `translateX(${direction * 18}px)` }, { opacity: 1, transform: 'none' }],
        { duration: 260, easing: 'ease-out' }
      );
    }
  }

  function buildPage(page, index) {
    const pageEl = el('section', 'binder__page');
    const title = page.parts > 1 ? `${page.section.label}, page ${page.part} of ${page.parts}` : page.section.label;
    pageEl.setAttribute('aria-label', title);

    const head = el('header', 'binder__page-head');
    if (page.section.group) head.append(courtDiagram(page.section.group));
    head.append(el('h3', 'binder__page-title', page.section.label));
    if (page.parts > 1) head.append(el('span', 'binder__page-part', `${page.part} of ${page.parts}`));

    const list = el('ul', 'binder__pockets');
    for (let i = 0; i < POCKETS_PER_PAGE; i++) {
      const pocket = el('li', 'binder__pocket');
      const person = page.people[i];
      if (person) {
        pocket.append(buildPocketCard(person));
      } else {
        pocket.classList.add('binder__pocket--empty');
        pocket.setAttribute('aria-hidden', 'true');
      }
      list.append(pocket);
    }

    const folio = el('span', 'binder__folio', String(index + 1));
    folio.setAttribute('aria-hidden', 'true');
    pageEl.append(head, list, folio);
    return pageEl;
  }

  // The right-hand page after the last one: an empty sheet, so the spread keeps its shape.
  function blankPage() {
    const pageEl = el('div', 'binder__page binder__page--blank');
    pageEl.setAttribute('aria-hidden', 'true');
    const list = el('ul', 'binder__pockets');
    for (let i = 0; i < POCKETS_PER_PAGE; i++) list.append(el('li', 'binder__pocket binder__pocket--empty'));
    pageEl.append(list);
    return pageEl;
  }

  // Small card in a sleeve: same frame as the big card, so pulling it out reads as one object.
  function buildPocketCard(person) {
    const btn = el('button', 'pocket-card');
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-label', `${person.name}, ${subtitle(person)}. Open ${person.kind} card`);

    const frame = el('span', 'pocket-card__frame');
    const photo = el('span', 'pocket-card__photo');
    photo.append(avatar(person));
    frame.append(photo);
    if (person.kind === 'player') frame.append(el('span', 'pocket-card__num', person.number));
    frame.append(el('span', 'pocket-card__name', person.name));

    btn.append(frame);
    btn.addEventListener('click', () => openCard(person, btn));
    return btn;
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
    if (!person.photo) {
      const blank = el('span', 'avatar');
      blank.setAttribute('aria-hidden', 'true');
      return blank;
    }
    const img = el('img', 'avatar');
    img.src = person.photo;
    img.alt = '';
    img.loading = 'lazy';
    return img;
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
      wrap.append(el('p', 'tcard__soon', 'none'));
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
      [{ transform: 'rotateY(360deg)' }, { transform: 'rotateY(0deg)' }],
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
    // It goes back into its sleeve face-up, like the pocket card: a back-side card turns over on the way.
    const innerFrames = isFlipped()
      ? [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(360deg)' }]
      : [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-360deg)' }];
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

  // Transform that puts the centered card exactly over the pocket card (same 63:88 shape).
  function tileTransform(tile) {
    const from = tile.getBoundingClientRect();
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
