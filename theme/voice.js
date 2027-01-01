// Vote, study and leaders' questionnaire. Before there is a database every answer stays in this browser, under the form's data-key.
{
  const form = document.querySelector('form[data-voice]'), start = document.getElementById('startOpening');
  // "Start opening", a tap on the cover, or /#read: the book fills this window and turns to its first pages. "Close the book" lays it back
  const shelf = document.querySelector('.v-welcome .thebook'), f = shelf?.querySelector('iframe');
  if (f) {
    const src = f.dataset.src, front = shelf.querySelector('.v-front'), desk = !!shelf.closest('.v-desk'); let open = false;
    try { localStorage.removeItem('place'); } catch {}                    // the home page always starts with the closed book
    const room = () => document.documentElement.style.setProperty('--theme-bar', Math.round(shelf.parentElement.getBoundingClientRect().top + scrollY) + 'px'); room(); addEventListener('resize', room); addEventListener('load', room);   // the welcome fits under the menu, whatever its height
    // private preview: next and back through the rooms, the page stays the same
    const pick = front?.querySelector('.v-pick');
    if (pick) { const all = JSON.parse(pick.dataset.rooms), wish = all.findIndex(r => String(r.n) === new URLSearchParams(location.search).get('room')); let k = Math.max(0, wish);
      const img = front.querySelector('.v-box img'), base = img.getAttribute('src').replace(/[^/]*$/, ''), show = () => { const r = all[k]; { const n = shelf.closest('.v-night'); n.style.cssText = r.style; } front.querySelector('source').srcset = base + r.p; img.src = base + r.c; pick.querySelector('b').textContent = r.n; };
      pick.onclick = e => { const go = +e.target.dataset?.go; if (go) { k = (k + go + all.length) % all.length; show(); } }; if (k) show(); }
    // the view from the front: the title stands there, so the book leaves out its own; the sound button works the book's music
    if (front) { const b = front.querySelector('.v-tune'), its = () => { try { return f.contentDocument.getElementById('tune'); } catch { return null; } };
      const paint = () => { const t = its(); b.hidden = !t || t.hidden; if (!t) return; const on = t.getAttribute('aria-pressed') === 'true'; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Stop the music' : 'Play the music'); };
      b.onclick = () => { its()?.click(); setTimeout(paint, 60); }; setInterval(paint, 700);
      f.addEventListener('load', () => { try { const s = f.contentDocument.createElement('style'); s.textContent = '#name{display:none!important}'; f.contentDocument.head.append(s); } catch {} paint(); }); }
    const turn = hash => { try { f.contentWindow.location.hash = hash; } catch { f.src = src + hash; } };
    const PLACE = 'read-' + location.pathname.replace(/[^a-z]/gi, ''), resume = document.querySelector('.v-resume'), after = document.querySelector('.v-after');
    const last = () => { let n = 0; try { n = +localStorage.getItem(PLACE); } catch {} if (after) after.hidden = !(n > 1); if (resume) { resume.hidden = !(n > 1); resume.href = '#read-' + n; resume.textContent = `${resume.dataset.words} ${n}`; } };
    const keep = () => { try { const n = +/^#page-(\d+)$/.exec(f.contentWindow.location.hash)?.[1]; if (n > 1) localStorage.setItem(PLACE, n); } catch {} };   // the page where the reader stopped
    const wanted = () => /^#read(?:-(\d+))?$/.exec(location.hash);
    const meet = () => { const b = front?.querySelector('.v-box img.b'), box = b?.closest('.v-box'); let s; try { s = f.contentWindow.shut; } catch {} if (!b || !s) return;   // the picture grows until its book lies on the closed book behind it
      const q = [b.offsetLeft - b.offsetWidth / 2, b.offsetTop - b.offsetHeight / 2], l = q[0] + b.offsetWidth * .10905, r = q[0] + b.offsetWidth * .82489, y = q[1] + b.offsetHeight * .8682, k = (s[1] - s[0]) / (r - l), ox = box.offsetWidth * .5, oy = box.offsetHeight * .42, top = box.offsetTop;
      if (!(k > .5 && k < 3)) return;
      for (const i of box.querySelectorAll('img.t')) { const to = f.contentWindow.shutThings?.[/room-desk-([a-z]+\d?)/.exec(i.getAttribute('src'))?.[1]]; if (!to) continue;   // and every thing on the desk goes to its own place there
        const c = i.classList.contains('corner') ? .5 : 0, cx = i.offsetLeft + c * i.offsetWidth, cy = i.offsetTop + c * i.offsetHeight; i.style.setProperty('--to', `translate(${(to[0] - s[0]) / k + l - cx}px,${(to[1] - s[2]) / k + y - cy}px) scale(${to[2] / k / i.offsetWidth})`); }
      box.style.setProperty('--move', `translate(${s[0] - ox - k * (l - ox)}px,${s[2] - top - oy - k * (y - oy)}px) scale(${k})`); };
    const dress = on => { if (on) meet(); if (front) { front.style.setProperty('--back', on ? '0s' : '1.5s'); front.style.setProperty('--up', (on ? scrollY : 0) + 'px'); front.inert = on; scrollTo(0, 0); } shelf.classList.toggle('open', on); document.documentElement.classList.toggle('reading', on); if (parent !== self) parent.postMessage({ book: on ? 'open' : 'closed' }, '*'); };
    const set = (on, first, page = 1) => {
      if (on && open && !first) { turn('#page-' + page); return; }
      if (on === open && !first) return; if (!on && !first) keep(); open = on; last();
      dress(on);
      if (first) f.src = src + (on ? '#page-' + page : desk ? '#cover' : ''); else { let n = 0; const go = () => { if (open !== on) return; turn(on ? '#page-' + page : '#cover'); if (!on && ++n < 6) setTimeout(() => { try { if (f.contentWindow.location.hash !== '#cover') go(); } catch {} }, 1600); }; setTimeout(go, on && front ? 1300 : 80); }
      if (on) f.focus(); else if (!first) { if (wanted()) history.replaceState(null, '', location.pathname + location.search); start.focus({ preventScroll: true }); shelf.scrollIntoView({ block: 'center' }); }
    };
    if (!front) start.addEventListener('click', e => { e.preventDefault(); set(true); });
    shelf.querySelector('.v-cover').onclick = () => set(true); if (!desk) shelf.querySelector('.v-shut').onclick = () => set(false);
    if (desk) { addEventListener('message', e => { if (e.source !== f.contentWindow || !e.data?.book) return; const on = e.data.book === 'open'; if (on === open) return; if (on) { open = true; dress(true); f.focus(); } else { open = false; last(); dress(false); if (wanted()) history.replaceState(null, '', location.pathname + location.search); } }); setInterval(() => { if (open) keep(); }, 1500); }
    addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
    const door = () => { const m = wanted(); if (m) set(true, false, +(m[1] || 1)); };
    addEventListener('hashchange', door); addEventListener('pagehide', () => { if (open) keep(); });
    document.querySelectorAll('.v-begin a').forEach(a => a.addEventListener('click', () => { if (a.hash === location.hash) door(); }));
    { const m = wanted(); shelf.classList.add('still'); set(!!m, true, +(m?.[1] || 1)); front?.style.setProperty('--back', '0s'); setTimeout(() => shelf.classList.remove('still'), 100); }
  }
  // under each idea: the question stays with the reader or goes to a friend; the number goes to the same place as on /vote
  const foot = document.querySelector('.v-foot');
  if (foot) {
    const { n, id, key } = foot.dataset, get = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }, put = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)); } catch {} };
    const own = foot.querySelector('textarea'), mine = 'own-' + key; own.value = get(mine)[n] || ''; own.oninput = () => { const o = get(mine); o[n] = own.value; put(mine, o); };
    const send = foot.querySelector('button'), said = foot.querySelector('.v-left');
    send.onclick = async () => { const { text, url } = send.dataset;
      if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(`${text} ${url}`); said.textContent = send.dataset.copied; } catch { said.textContent = `${text} ${url}`; getSelection().selectAllChildren(said); } };
    const kept = foot.querySelector('.v-kept'), V = 'first-' + key;
    if (kept) {
      const on = foot.querySelector('.v-on'), a = on.firstChild, paint = () => { const all = get(V).n || {}, k = Object.keys(all).length, x = all[id]; if (!x) return;
        foot.querySelectorAll('input').forEach(i => { i.checked = +i.value === x; }); kept.textContent = kept.dataset.saved.replace('{n}', x).replace('{k}', k); on.hidden = false; if (k > 11) { a.textContent = a.dataset.all; a.href = '../vote/'; } };
      foot.querySelectorAll('input').forEach(i => { i.onchange = () => { const v = get(V); (v.n ||= {})[id] = +i.value; if (v.answers) v.answers[id] = i.value; put(V, v); paint(); }; }); paint();
    }
  }
  if (form) {
    const kind = form.dataset.voice, KEY = form.dataset.key, left = form.querySelector('.v-left'), go = form.querySelector('.v-end button'), out = document.querySelector('.v-results');
    let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch {} };
    const boxes = [...form.elements].filter(x => x.name), value = n => form.elements[n]?.value || '';
    // the vote keeps { n: { p001: 9 }, groups, thoughts, done }, which /ideas and the 3D book read too
    const was = kept.answers || { ...kept.n, groups: kept.groups || [kept.group], thoughts: kept.thoughts };
    for (const x of boxes) { const a = was[x.name]; if (a == null) continue; if (x.type === 'radio') x.checked = String(a) === x.value; else if (x.type === 'checkbox') x.checked = Array.isArray(a) ? a.includes(x.value) : !!a; else x.value = a; }
    const read = () => { const a = {}; for (const x of boxes) { if (x.type === 'radio') { if (x.checked) a[x.name] = x.value; } else if (x.type === 'checkbox' && x.value !== 'on') { a[x.name] ||= []; if (x.checked) a[x.name].push(x.value); } else a[x.name] = x.type === 'checkbox' ? x.checked : x.value; } return a; };
    const open = () => kind === 'vote' ? [...form.querySelectorAll('.v-idea')].filter(a => !a.querySelector(':checked')) : [...form.querySelectorAll('.v-ask:not([data-free])')].filter(a => !a.querySelector(':checked'));
    const paint = () => {
      const a = kept.answers = read();
      if (kind === 'vote') { kept.n = Object.fromEntries(Object.entries(a).filter(([k]) => /^p\d{3}$/.test(k)).map(([k, n]) => [k, +n])); kept.groups = a.groups || []; kept.thoughts = a.thoughts || ''; }
      for (const f of form.querySelectorAll('[data-max]')) { const full = f.querySelectorAll(':checked').length >= +f.dataset.max; f.querySelectorAll('input:not(:checked)').forEach(x => { x.disabled = full; }); }
      save();
      if (!go) return;
      const o = open(), none = kind === 'vote' && !kept.groups.length, total = form.querySelectorAll(kind === 'vote' ? '.v-idea' : '.v-ask:not([data-free])').length, mail = form.elements.email;
      go.disabled = o.length > 0 || none || (mail && !mail.validity.valid);
      left.replaceChildren();
      if (o.length) { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${total - o.length} of ${total} answered. Go to the next one`; b.onclick = () => { o[0].scrollIntoView({ block: 'center' }); o[0].querySelector('input').focus({ preventScroll: true }); }; left.append(b); }
      else if (none) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Choose who you are'; b.onclick = () => { const w = form.querySelector('.v-who'); w.scrollIntoView({ block: 'center' }); w.querySelector('input').focus({ preventScroll: true }); }; left.append(b); }
      else if (mail && !mail.validity.valid) left.textContent = 'Please complete the email address, or leave it empty.';
    };
    // suggestions: your own wait to be read; each published one takes a number from 1 to 10
    const others = () => {
      const list = out.querySelector('.v-ideas ul'), s = kept.suggested ||= {};
      list.querySelectorAll('.mine').forEach(li => li.remove());
      for (const text of [kept.thoughts, ...(kept.more || [])].map(x => (x || '').trim()).filter(Boolean)) { const li = document.createElement('li'), p = document.createElement('p'), n = document.createElement('small'); li.className = 'mine'; p.textContent = text; n.textContent = list.dataset.yours; li.append(p, n); list.append(li); }
      list.querySelectorAll('input').forEach(x => { x.checked = String(s[x.name]) === x.value; x.onchange = () => { s[x.name] = +x.value; save(); }; });
    };
    const more = out?.querySelector('.v-more');
    if (more) { const box = more.querySelector('textarea'), send = more.querySelector('button'); box.oninput = () => { send.disabled = !box.value.trim(); };
      more.onsubmit = e => { e.preventDefault(); if (!box.value.trim()) return; (kept.more ||= []).push(box.value.trim()); save(); box.value = ''; send.disabled = true; others(); out.querySelector('.mine:last-child').scrollIntoView({ block: 'center' }); }; }
    // the invitation: the device's own share sheet, else copied, else selected ready to copy. The site sends nothing itself
    const invite = out?.querySelector('.v-invite');
    if (invite) { const words = invite.querySelector('.v-words'), b = invite.querySelector('button'), said = invite.querySelector('[role=status]');
      b.onclick = async () => { const [text, url] = [...words.children].map(x => x.textContent); said.textContent = '';
        if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        try { await navigator.clipboard.writeText(`${text} ${url}`); said.textContent = b.dataset.copied; } catch { getSelection().selectAllChildren(words); said.textContent = 'The invitation is selected, ready to copy.'; } }; }
    // everyone's averages, whole or for one group, once the votes are counted together (votes-web.js, or the preview's one vote)
    let all = null, one = '';
    const names = out?.querySelector('.v-top')?.dataset.groups, tabs = document.createElement('div'); tabs.className = 'v-choice v-by'; tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Whose votes');
    const count = () => {
      if (!all) return; const list = out.querySelector('ol'), mean = id => { const c = all.ideas?.[id]?.[one] || [], q = c.reduce((x, y) => x + y, 0); return q ? c.reduce((x, y, k) => x + y * (k + 1), 0) / q : 0; };
      if (!tabs.isConnected) list.before(tabs);
      tabs.replaceChildren(...[['', '', 'Everyone'], ...JSON.parse(names)].filter(([g]) => !g || all.people[g]).map(([g, , many]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${many}, ${all.people[g]}`; b.setAttribute('aria-pressed', g === one); b.onclick = () => { one = g; count(); tabs.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }; return b; }));
      [...list.children].sort((x, y) => mean(y.dataset.id) - mean(x.dataset.id)).forEach(li => { const n = mean(li.dataset.id); li.querySelector('b').textContent = n ? n.toFixed(1).replace('.0', '') : ''; li.querySelector('i').style.setProperty('--n', n); list.append(li); });
    };
    const shared = kind === 'vote' && self.CITY?.votes?.url && self.VoteStore ? self.VoteStore('first') : null;
    const show = done => {
      if (!out) return; form.hidden = done; out.hidden = !done; document.querySelector('.v-head').hidden = done; if (!done) return;
      if (kind === 'vote') { const list = out.querySelector('ol'); [...list.children].sort((x, y) => kept.n[y.dataset.id] - kept.n[x.dataset.id]).forEach(li => { const n = kept.n[li.dataset.id]; li.querySelector('b').textContent = n; li.querySelector('i').style.setProperty('--n', n); list.append(li); }); others(); if (shared) shared.then(s => s.load().then(() => s.results(t => { if (t) { all = t; count(); } }))).catch(() => {}); else if (kept.groups?.length) { all = { people: Object.fromEntries(['', ...kept.groups].map(g => [g, 1])), ideas: Object.fromEntries(Object.entries(kept.n).map(([id, n]) => [id, Object.fromEntries(['', ...kept.groups].map(g => [g, Array.from({ length: 10 }, (_, k) => +(k === n - 1))]))])) }; count(); } }
      else out.querySelector('dl').replaceChildren(...[...form.querySelectorAll('.v-ask')].flatMap(f => {
        const said = [...f.querySelectorAll(':checked')].map(x => x.nextElementSibling.textContent).join(', ') || f.querySelector('textarea')?.value.trim(); if (!said) return [];
        const d = document.createElement('div'), t = document.createElement('dt'), w = document.createElement('dd'); t.textContent = f.querySelector('legend').lastChild.textContent; w.textContent = said; d.append(t, w); return [d]; }));
    };
    form.addEventListener('input', paint);
    form.addEventListener('submit', async e => { e.preventDefault(); if (!go || go.disabled) return;
      if (shared) { go.disabled = true; left.textContent = 'Sending your votes'; const a = kept.answers;
        try { const s = await shared; await s.submit({ groups: kept.groups, picks: Object.entries(kept.n).sort((x, y) => y[1] - x[1]), note: { country: a.country, email: a.email, updates: !!a.updates, suggestion: a.thoughts } }); }
        catch { left.textContent = 'Your votes have yet to arrive. They are still here: please press the button again.'; go.disabled = false; return; }
        for (const k of ['email', 'country']) { delete a[k]; form.elements[k].value = ''; } }                                   // the address leaves this device once it has been sent
      kept.done = true; save(); show(true); scrollTo(0, 0); out.focus({ preventScroll: true }); });
    if (shared) document.querySelector('.v-again')?.remove();
    document.querySelector('.v-again')?.addEventListener('click', () => { kept.done = false; save(); show(false); scrollTo(0, 0); });
    // a personal door: /vote/#resident has that group ready
    const g = kind === 'vote' && !kept.groups?.length && form.querySelector(`[name=groups][value="${CSS.escape(location.hash.slice(1))}"]`); if (g) g.checked = true;
    paint(); show(!!kept.done && !open().length);
    const jump = () => { const d = /^#study-(\d+|law)$/.test(location.hash) && document.querySelector(location.hash); if (d) { d.open = true; d.scrollIntoView(); } };
    addEventListener('hashchange', jump); jump();
  }
}
