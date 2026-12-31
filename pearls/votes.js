// Voting on the ideas: tick the ones you like, give each 1 to 10, put them in order, say who you are, submit once.
// Everyone's votes, also by group, are asked for and shown only after your own are submitted.
// A choice in progress is a draft: { n: { <idea id>: 1 to 10, or 0 for ticked without a number }, order: [ids, favorite first], groups }.
// Submitted votes: { groups: [one or more], picks: [[idea id, 1 to 10], ...] }, favorite first. An older single "group" is still read.
// Everything that touches storage is in store(). Another home brings its own as self.VoteStore (votes-web.js, for the public website).
// { first } puts a step before all this: { key, items: [{ id, title }] }, a number for the pillars you like, who you are and a few thoughts. Then the ideas open. It is kept as { n, groups, thoughts, done }, on the website under the same key as theme/first.js.
// { page: true } shows all ideas on a plain page, without the book. { groups } gives another city its own words.
self.Votes = function (ideas, pages, { page = false, first = null, onChange, groups = [['citizen', 'UAE citizen', 'UAE citizens'], ['resident', 'UAE resident', 'UAE residents'], ['business', 'Dubai business owner', 'Dubai business owners'], ['guest', 'Tourist', 'Tourists'], ['travel', 'Travel professional', 'Travel professionals'], ['government', 'Government employee', 'Government employees'], ['friend', 'Friend of Dubai abroad', 'Friends of Dubai abroad']] } = {}) {
  const $ = id => document.getElementById(id), sheet = $('vote'), list = $('ideas'), note = $('voteNote'), title = $('voteTitle'), main = $('voteGo'), back = $('voteBack'), byId = new Map(ideas.map(i => [i.id, i])), SCALE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const good = n => Number.isInteger(n) && n >= 1 && n <= 10, who = x => { const a = Array.isArray(x?.groups) ? x.groups : [x?.group]; return groups.map(g => g[0]).filter(k => a.includes(k)); }, plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const flip = (a, g) => a.includes(g) ? a.filter(x => x !== g) : [...a, g];
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (cls, text, label, act) => { const b = make('button', cls, text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = act; return b; };
  let here = [], cards = new Map(), draft = { n: {}, order: [], groups: [] }, mine = null, all = null, view = 'ideas', state = 'opening', s = null, asked = false, touched = false, trouble = '', busy = false, wide = '', filter = '';

  let step = { n: {}, groups: [], thoughts: '', done: !first }, wanted = null, stepTouched = false;
  const cleanStep = d => ({ n: Object.fromEntries(first.items.filter(i => good(d?.n?.[i.id])).map(i => [i.id, d.n[i.id]])), groups: who(d), thoughts: String(d?.thoughts || '').slice(0, 4000), done: d?.done === true });
  const local = { get: () => { try { return JSON.parse(localStorage.getItem(first.key)); } catch { return null; } }, set: d => { try { localStorage.setItem(first.key, JSON.stringify(d)); } catch {} } };
  if (first) step = cleanStep(local.get());
  let stepTimer = 0;
  const keepStep = () => { stepTouched = true; local.set(step); clearTimeout(stepTimer); stepTimer = setTimeout(() => s?.saveFirst?.(JSON.parse(JSON.stringify(step))).catch(() => {}), 500); };
  const closed = () => !step.done && !mine && !/none|closed/.test(state);   // the ideas wait for the first step
  const lacks = () => !Object.keys(step.n).length ? ['Give a pillar a number', '.pick'] : !step.groups.length ? ['Choose who you are', '.who'] : !step.thoughts.trim() ? ['Share a few thoughts', 'textarea'] : null;

  const cleanDraft = d => { const n = {}; for (const id in d?.n || {}) if (byId.has(id) && (d.n[id] === 0 || good(d.n[id]))) n[id] = d.n[id]; const order = [...new Set(d?.order || [])].filter(id => id in n); for (const id in n) if (!order.includes(id)) order.push(id); return { n, order, groups: who(d) }; };
  const cleanBallot = b => { if (!b || !who(b).length || !Array.isArray(b.picks)) return null; const seen = new Set(), picks = b.picks.filter(p => Array.isArray(p) && byId.has(p[0]) && good(p[1]) && !seen.has(p[0]) && seen.add(p[0])); return picks.length ? { groups: who(b), picks } : null; };
  // totals: { people: { <group>: how many }, ideas: { <idea id>: { <group>: [how many 1s, ... how many 10s] } } }. The group '' is everyone, each reader once
  const total = ballots => { const t = { people: {}, ideas: {} }; for (const b of ballots) for (const g of ['', ...b.groups]) { t.people[g] = (t.people[g] || 0) + 1; for (const [id, n] of b.picks) ((t.ideas[id] ||= {})[g] ||= Array(10).fill(0))[n - 1]++; } return t; };

  async function store() {                                               // null: this reader or this view has no storage
    if (self.VoteStore) return self.VoteStore();
    const c = self.claude; if (!c?.use) return null;
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]), id = db && await user?.id(); if (!id) return null;
    if (await user.can?.('data.write') === false && !(await user.isOwner?.())) return { closed: true };
    const own = db.doc('votes/' + id), begun = db.doc(`data/users/${id}/draft`), step1 = db.doc(`data/users/${id}/first`);   // the draft is private to its reader
    const once = d => new Promise((yes, no) => { const off = d.onSnapshot(x => { if (!x.metadata.fromCache) { yes(x.data()); setTimeout(() => off?.()); } }, no); });
    return {
      load: async () => { const [b, d, f] = await Promise.all([once(own), once(begun), first ? once(step1).catch(() => null) : null]); return { mine: b?.ballot, draft: d, first: f }; },
      saveFirst: d => step1.set(d),
      saveDraft: d => begun.set(d),
      submit: async ballot => { await own.set({ ballot }); begun.delete?.().catch(() => {}); },
      redo: () => own.delete(),                                          // while the book is private, its reader may start over
      results: (next, error) => db.collection('votes').onSnapshot(q => next(total(q.docs.map(d => cleanBallot(d.data()?.ballot)).filter(Boolean))), error),
    };
  }
  async function begin() {                                               // once, the first time a page with ideas is open
    if (asked) return; asked = true; const slow = setTimeout(() => { if (state === 'opening') { state = 'slow'; paint(); } }, 10000);
    try {
      s = await store(); if (!s || s.off) state = 'none'; else if (s.closed) state = 'closed';
      else { const got = await s.load(); mine = cleanBallot(got.mine); if (first && got.first && !stepTouched) step = cleanStep(got.first); else if (stepTouched) keepStep(); if (!mine && !touched) draft = cleanDraft(got.draft); state = 'open'; if (mine) listen(); else if (touched) keep(); }
    } catch { state = 'none'; }
    clearTimeout(slow); if (view === 'first' && !closed()) view = 'ideas'; draw();
  }
  let listening = false;
  function listen() { if (listening || !mine) return; listening = true; s.results(t => { all = t; if (view === 'results') draw(); else paint(); }, () => { listening = false; paint(); }); }

  const LATER = 'Your choices are on this screen and will be saved with your next tap.';
  let saving = false, dirty = false, timer = 0;                          // the draft saves by itself, one write at a time
  function keep() { dirty = true; clearTimeout(timer); timer = setTimeout(flush, 500); }
  async function flush(tries = 0) {
    if (saving || !dirty || busy || state !== 'open' || mine) return; saving = true; dirty = false; let ok = true;
    try { await s.saveDraft(JSON.parse(JSON.stringify(draft))); if (trouble === LATER) trouble = ''; } catch { ok = false; dirty = true; }
    saving = false; if (ok ? dirty : tries < 3) setTimeout(() => flush(ok ? 0 : tries + 1), ok ? 0 : 800 * 2 ** tries); else if (!ok) trouble = LATER; paint();
  }
  const changed = () => { touched = true; trouble = ''; keep(); paint(); }, can = () => !mine && !busy && step.done && /open|slow/.test(state);
  function tick(id) { if (!can()) return; if (id in draft.n) { delete draft.n[id]; draft.order = draft.order.filter(x => x !== id); } else { draft.n[id] = 0; draft.order.push(id); } changed(); }
  function score(id, n) {                                                // a new number moves the idea to its place among the others
    if (!can() || !good(n) || draft.n[id] === n) return; draft.n[id] = n; const o = draft.order.filter(x => x !== id), at = o.findIndex(x => draft.n[x] < n); o.splice(at < 0 ? o.length : at, 0, id); draft.order = o; changed();
  }
  function move(id, by) { const o = draft.order, k = o.indexOf(id), to = k + by; if (!can() || to < 0 || to >= o.length) return; [o[k], o[to]] = [o[to], o[k]]; changed(); draw(); const [a, b] = by < 0 ? ['up', 'down'] : ['down', 'up'], row = list.querySelector(`[data-id="${id}"]`); (row?.querySelector(`.${a}:enabled`) || row?.querySelector('.' + b))?.focus({ preventScroll: true }); }
  async function submit() {
    if (!can() || state !== 'open') return; busy = true; trouble = ''; clearTimeout(timer); paint(); const ballot = { groups: draft.groups, picks: draft.order.map(id => [id, draft.n[id]]) };
    try { while (saving) await new Promise(r => setTimeout(r, 50)); await s.submit(ballot); mine = ballot; view = 'results'; listen(); } catch { trouble = 'Your votes have yet to arrive. They are still here: please press Submit again.'; }
    busy = false; if (!mine) keep(); draw();
  }

  async function redo() {                                                // take the submitted votes back, as a choice in progress
    if (!mine || busy || !s.redo) return; busy = true; trouble = ''; paint();
    try { await s.redo(); draft = cleanDraft({ n: Object.fromEntries(mine.picks), order: mine.picks.map(p => p[0]), groups: mine.groups }); mine = null; view = 'ballot'; } catch { trouble = 'That needs another try. Please press Start over again.'; }
    busy = false; if (!mine) changed(); draw();
  }

  function scale(i, small) {
    const row = make('div', 'scale'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', `${i.title}: how much would you love it, 1 to 10`);
    row.append(...SCALE.map(n => button('', n, `${n} of 10`, () => { score(i.id, n); if (small) { wide = ''; draw(); } }))); return row;
  }
  const press = (row, n) => [...row.children].forEach((b, k) => { b.setAttribute('aria-pressed', n === k + 1); b.disabled = !can(); });
  function sum(id) {                                                     // the votes of the chosen group, or of everyone
    const n = all?.ideas[id]?.[filter] || Array(10).fill(0);
    const c = n.reduce((a, b) => a + b, 0), points = n.reduce((a, b, k) => a + b * (k + 1), 0); return { n, c, points, average: c ? points / c : 0 };
  }
  function card(i) {
    const el = make('article'), head = make('h3'), out = make('div', 'result'), row = scale(i); el.dataset.id = i.id;
    const check = button('tick', '', `I would love this: ${i.title}`, () => tick(i.id)); check.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5L20 7"/></svg>';
    head.append(make('span', 'n', i.n), make('span', 'name', i.title), check); const text = make('p', '', i.text + ' '); text.append(make('i', '', i.place || ''));
    const line = make('p'), bars = make('div', 'bars'), fill = SCALE.map(n => { const b = make('span'); b.dataset.n = n; bars.append(b); return b; }); bars.setAttribute('aria-hidden', 'true'); out.append(line, bars);
    if (i.pic) {                                                         // the idea's picture, cut from the page itself: pic is [left, top, width, height] as parts of the page
      const [l, t, w, h] = i.pic, p = make('div', 'pic'); p.style.cssText = `aspect-ratio:${w * 14}/${h * 8};background:url("${pages[i.page - 1]}") ${w < 1 ? l / (1 - w) * 100 : 0}% ${h < 1 ? t / (1 - h) * 100 : 0}%/${100 / w}% ${100 / h}%`; p.setAttribute('role', 'img'); p.setAttribute('aria-label', i.title); el.append(p);
    }
    el.append(head, text, row, out); return { el, check, row, line, bars, fill };
  }
  function drawFirst() {                                                 // the 12 pillars, who you are, a few thoughts
    const box = make('div', 'ballot');
    first.items.forEach((i, k) => {
      const row = make('article', 'pick'), sc = make('div', 'scale'); row.dataset.id = i.id; sc.setAttribute('role', 'group'); sc.setAttribute('aria-label', `${i.title}: how much do you love it, 1 to 10`);
      const show = () => [...sc.children].forEach((b, j) => b.setAttribute('aria-pressed', step.n[i.id] === j + 1));
      sc.append(...SCALE.map(n => button('', n, `${n} of 10`, () => { if (step.n[i.id] === n) delete step.n[i.id]; else step.n[i.id] = n; keepStep(); show(); paint(); }))); show();
      row.append(make('span', 'n', k + 1), make('span', 'name', i.title), sc); box.append(row);
    });
    const box1 = make('div', 'who'); box1.setAttribute('role', 'group'); box1.setAttribute('aria-label', 'Who you are, choose all that fit'); box1.append(make('p', '', 'I am a (choose all that fit)'));
    for (const [g, one] of groups) { const b = button('t', one, '', () => { step.groups = flip(step.groups, g); keepStep(); b.setAttribute('aria-pressed', step.groups.includes(g)); paint(); }); b.setAttribute('aria-pressed', step.groups.includes(g)); box1.append(b); }
    const label = make('label', 'name', 'Share a few thoughts'), text = make('textarea'); label.htmlFor = text.id = 'thoughts'; label.style.cssText = 'display:block;margin:18px 0 8px;font-size:18px;font-weight:500';
    text.rows = 5; text.maxLength = 4000; text.placeholder = 'What do you love most, and what would you add?'; text.value = step.thoughts; text.style.cssText = 'width:100%;box-sizing:border-box;font:inherit;line-height:1.45;color:inherit;background:none;border:1.5px solid var(--edge);border-radius:10px;padding:10px 12px;resize:vertical'; text.oninput = () => { step.thoughts = text.value; keepStep(); paint(); };
    box.append(box1, label, text); list.replaceChildren(box);
  }
  function drawBallot() {
    const box = make('div', 'ballot'), empty = draft.order.filter(id => !draft.n[id]);
    draft.order.forEach((id, k) => {
      const i = byId.get(id), n = draft.n[id], row = make('article', 'pick'); row.dataset.id = id;
      const up = button('up round', '↑', `Move ${i.title} up`, () => move(id, -1)), down = button('down round', '↓', `Move ${i.title} down`, () => move(id, 1)); up.disabled = !k; down.disabled = k === draft.order.length - 1;
      row.append(make('span', 'n', k + 1), make('span', 'name', i.title), button('mark round', n || '?', `${n ? n + ' of 10' : 'Number still open'} for ${i.title}, change`, () => { wide = wide === id ? '' : id; draw(); }), up, down);
      if (!n || wide === id) { const r = scale(i, true); press(r, n); row.append(r, button('t off', 'Take off my list', '', () => { tick(id); if (!draft.order.length) view = 'ideas'; draw(); })); } box.append(row);
    });
    const box1 = make('div', 'who'); box1.setAttribute('role', 'group'); box1.setAttribute('aria-label', 'Who you are, choose all that fit'); box1.append(make('p', '', 'I am a (choose all that fit)'));
    for (const [g, one] of groups) { const b = button('t', one, '', () => { if (can()) { draft.groups = flip(draft.groups, g); changed(); b.setAttribute('aria-pressed', draft.groups.includes(g)); } }); b.setAttribute('aria-pressed', draft.groups.includes(g)); box1.append(b); }
    box.append(box1, make('p', 'small', (s?.redo ? 'While the book is private, you can start over after you submit.' : 'You submit once, and your votes are then final.') + ' They carry the groups you choose, and leave out your name.')); list.replaceChildren(box);
    return empty.length;
  }
  function drawResults() {
    const box = make('div', 'ballot'), tabs = make('div', 'who'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Whose votes');
    const people = g => all?.people[g] || 0;
    for (const [g, , many] of [['', '', 'Everyone'], ...groups]) { const b = button('t', all ? `${many}, ${people(g)}` : many, '', () => { filter = g; draw(); list.querySelector('.who [aria-pressed=true]')?.focus({ preventScroll: true }); }); b.setAttribute('aria-pressed', filter === g); tabs.append(b); } box.append(tabs);
    const own = new Map(mine.picks.map(([id, n], k) => [id, [n, k + 1]])), rows = ideas.map(i => ({ i, ...sum(i.id) })).filter(r => r.c).sort((a, b) => b.points - a.points || b.average - a.average || a.i.n - b.i.n), top = rows[0]?.points;
    if (!all) box.append(make('p', '', listening ? 'Opening the votes' : 'Your votes are in. The others appear the next time you open this.')); else if (!rows.length) box.append(make('p', '', 'The first votes of this group are still to come.'));
    rows.forEach((r, k) => {
      const row = make('article', 'pick'), bar = make('div', 'love'), fill = make('span'), me = own.get(r.i.id); row.dataset.id = r.i.id; fill.style.width = 100 * r.points / top + '%'; bar.append(fill); if (me) bar.classList.add('you');
      row.append(make('span', 'n', k + 1), make('span', 'name', r.i.title), make('span', 'far', `${r.average.toFixed(1)} from ${plural(r.c, 'reader', 'readers')}`), bar); if (me) row.append(make('p', 'small', `You gave ${me[0]}, number ${me[1]} on your list`)); box.append(row);
    });
    if (rows.length) box.append(make('p', 'small', 'In order of all numbers added together, so many readers and high numbers both count.')); if (s.redo) box.append(button('t off', 'Start over', '', redo)); list.replaceChildren(box);
  }
  function draw() {                                                      // the list of the view that is open, made new
    if (!sheet.hidden) {
      const at = list.scrollTop, same = list.dataset.view === view; list.dataset.view = view;
      if (view === 'first') drawFirst(); else if (view === 'ideas') { cards = new Map(here.map(i => [i.id, card(i)])); list.replaceChildren(...[...cards.values()].map(c => c.el)); } else if (view === 'ballot') drawBallot(); else drawResults();
      if (same && !/ideas|first/.test(view)) list.scrollTop = at; else if (!page) list.scrollTop = 0; else if (!same) scrollTo(0, 0);
    }
    paint();
  }
  function paint() {
    $('rate').hidden = page || !here.length || !sheet.hidden; $('rate').textContent = mine ? 'See the votes' : closed() ? 'First, the 12 Pillars' : 'Vote on these ideas' + (draft.order.length ? `, ${draft.order.length} ticked` : ''); onChange?.(); if (sheet.hidden) return;
    if (view === 'first') { title.textContent = 'First, the 12 Pillars'; note.textContent = 'Give each pillar you like a number from 1 to 10. Then share a few thoughts, and 100 Pearls of Joy opens.'; back.hidden = true; main.hidden = main.disabled = false; main.textContent = lacks()?.[0] || 'Open the 100 Pillars of Light'; return; }
    const picked = draft.order.length, open = draft.order.filter(id => !draft.n[id]).length, off = /none|closed/.test(state);
    title.textContent = view === 'results' ? 'What readers love' : view === 'ballot' ? 'Your ideas, in order' : mine ? 'The votes' : 'Vote on the ideas';
    note.textContent = trouble || (view === 'results' ? 'Thank you. Your votes are in.' : view === 'ballot' ? 'Favorite first. Move them with the arrows.' : mine ? 'Your votes are in, and here is what others chose.' : s?.notes?.[state] || { opening: 'Opening the votes', slow: 'The votes are taking a while to load. You can start choosing.', none: 'To vote, open this book signed in to Claude.', closed: 'You can read the ideas here. Voting is open to readers the author has invited to take part.', open: 'Tick the ones you would love to see. A few are plenty, and your choices wait for you.' }[state]);
    main.hidden = off || (view === 'results'); back.hidden = view === 'ideas'; back.textContent = 'To the ideas';
    main.textContent = mine ? 'See what readers love' : view === 'ballot' ? busy ? 'Submitting' : open ? `${plural(open, 'idea needs', 'ideas need')} a number` : !draft.groups.length ? 'Choose who you are' : `Submit ${plural(picked, 'vote', 'votes')}` : picked ? `Rank and submit, ${picked}` : 'Rank and submit';
    main.disabled = busy || (!mine && (!picked || (view === 'ballot' && state !== 'open')));
    if (view !== 'ideas') return; const own = new Map(mine?.picks || []);
    for (const [id, c] of cards) {
      const on = mine ? own.has(id) : id in draft.n, n = mine ? own.get(id) : draft.n[id]; c.check.hidden = off || (!!mine && !on); c.check.disabled = !can(); c.check.setAttribute('aria-pressed', on);
      c.row.hidden = off || !!mine || !on; press(c.row, n);
      const r = mine && all ? sum(id) : null; c.line.parentNode.hidden = !mine; c.bars.hidden = !r?.c;
      c.line.textContent = !mine ? '' : [on ? `You gave ${n}.` : '', !r ? '' : r.c ? `Average ${r.average.toFixed(1)} from ${plural(r.c, 'reader', 'readers')}${filter ? ', ' + groups.find(g => g[0] === filter)[2] : ''}.` : 'Still waiting for its first vote.'].join(' ').trim();
      if (r?.c) { const m = Math.max(...r.n); c.fill.forEach((b, k) => { b.style.height = r.n[k] ? 6 + 30 * r.n[k] / m + 'px' : '2px'; b.className = n === k + 1 ? 'you' : ''; }); }
    }
  }
  main.onclick = () => {
    if (view === 'first') {
      const m = lacks(); if (m) { const el = list.querySelector(m[1]); el.scrollIntoView({ block: 'center' }); if (el.tagName === 'TEXTAREA') el.focus({ preventScroll: true }); return; }
      step.done = true; keepStep(); if (!draft.groups.length) { draft.groups = step.groups; changed(); } view = 'ideas'; draw(); if (wanted) show1(wanted); return;
    }
    if (mine) view = 'results'; else if (view === 'ideas') view = 'ballot';
    else { const id = draft.order.find(x => !draft.n[x]), at = id ? list.querySelector(`[data-id="${id}"]`) : !draft.groups.length && list.querySelector('.who'); if (at) return at.scrollIntoView({ block: 'center' }); return submit(); }
    draw();
  };
  back.onclick = () => { view = 'ideas'; draw(); };
  const find = n => ideas.find(i => i.n === n), show1 = id => cards.get(id)?.el.scrollIntoView({ block: 'start' });
  if (page) { here = ideas; sheet.hidden = false; draw(); begin(); return { idea: find, show: id => { if (view !== 'ideas') { view = 'ideas'; draw(); } show1(id); } }; }
  function open(id) { if (!here.length) return; begin(); sheet.hidden = false; wanted = id; view = closed() ? 'first' : 'ideas'; draw(); if (id && view === 'ideas') show1(id); $('voteShut').focus({ preventScroll: true }); }
  function close() { if (sheet.hidden) return false; sheet.hidden = true; paint(); $('c').focus({ preventScroll: true }); return true; }
  $('rate').onclick = () => open(); $('voteShut').onclick = close;
  return {
    open, close, idea: find, tick: id => { begin(); tick(id); }, can, ready: () => !closed(),
    marks: () => (/none|closed/.test(state) || !sheet.hidden ? [] : here.filter(i => i.check).map(i => ({ i, on: mine ? mine.picks.some(p => p[0] === i.id) : i.id in draft.n })).filter(m => !mine || m.on)),   // the check marks to draw on the pages
    show(now) {                                                          // the pages in view, or none while a page turns
      const next = ideas.filter(i => now.includes(i.page)); if (next.length === here.length && next.every((i, k) => i === here[k])) return;
      here = next; if (here.length) begin(); if (!sheet.hidden && /ideas|first/.test(view)) { if (!here.length) sheet.hidden = true; else if (view === 'ideas') draw(); } paint();
    },
    at: hit => here.find(i => i.at && hit(i)),
  };
};
