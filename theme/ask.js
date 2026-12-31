// Highlight any words on the site and hand them to your own AI. Loaded on every page behind the home page.
// self.ASK (optional): { title, by, url: selection => address, place: selection => 'page 13' }
(() => {
  const css = `#ask{position:fixed;z-index:9;display:flex;align-items:center;gap:2px;padding:3px;border-radius:9px;background:linear-gradient(170deg,#c79a45,#efd189 45%,#a97a2c);color:#2a1803;font:400 16px/1 Jost,"Century Gothic",sans-serif;box-shadow:0 0 0 1px #6b4712,0 6px 18px #000a}
#ask[hidden],#ask [hidden]{display:none!important}#ask button,#ask a{all:unset;box-sizing:border-box;min-height:40px;padding:0 13px;display:inline-flex;align-items:center;border-radius:7px;cursor:pointer;color:#2a1803;font:inherit;white-space:nowrap;-webkit-user-select:none;user-select:none}
#ask :is(button,a):hover{background:#fff5}#ask :focus-visible{outline:2px solid #2a1803;outline-offset:-3px}#ask p{margin:0;padding:0 12px;font:inherit}@media(max-width:480px){#ask{font-size:15px}#ask button,#ask a{padding:0 9px;min-height:44px}}
#words{position:fixed;inset:0;z-index:3;pointer-events:none;overflow:hidden}#words[hidden]{display:none}#vote{z-index:4!important}#words>span{position:absolute;left:0;top:0;transform-origin:0 0;white-space:pre;color:transparent;pointer-events:auto;cursor:text;-webkit-user-select:text;user-select:text;touch-action:none;-webkit-tap-highlight-color:transparent}.inpage #words>span{touch-action:pan-y}
#words>span::selection{color:transparent;background:#e2b04a73}`;
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  const box = document.createElement('div'); box.id = 'ask'; box.hidden = true; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Ask your AI about these words');
  box.innerHTML = '<button id="askGo">Ask your AI</button><span id="askList" hidden style="display:flex"><button data-ai="">Copy</button><a data-ai="https://claude.ai/new?q=">Claude</a><a data-ai="https://chatgpt.com/?q=">ChatGPT</a><a data-ai="https://gemini.google.com/app">Gemini</a><a data-ai="https://grok.com/?q=">Grok</a></span><p role="status" hidden></p>';
  document.body.append(box); const go = box.children[0], list = box.children[1], note = box.children[2]; let words = '', where = null, timer = 0, marking = false; self.askHolds = () => marking || !box.hidden;   // while words are being marked, the page under them keeps still
  const layer = () => document.getElementById('words');
  // the highlighted words as one clean text: lines on the book's pages run on, a soft hyphen joins a divided word
  function taken() {
    const s = getSelection(); if (!s || s.isCollapsed || !s.rangeCount) return ''; const w = layer();
    if (!w || !w.contains(s.anchorNode)) return s.toString().replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    const r = s.getRangeAt(0); let t = '';
    for (const e of w.children) { if (!r.intersectsNode(e)) continue; const n = e.firstChild, a = n === r.startContainer ? r.startOffset : 0, b = n === r.endContainer ? r.endOffset : n.length, x = n.data.slice(a, b); if (!x) continue; t += (t && !t.endsWith('\u00ad') ? (e.dataset.gap || (t && e.line[0] !== e.previousElementSibling?.line?.[0]) ? '\n\n' : ' ') : '') + x; if (t.endsWith('\u00ad')) t = t.slice(0, -1) + '\u00ad'; }
    return t.replace(/\u00ad/g, '').trim();
  }
  const shut = () => { box.hidden = true; list.hidden = true; list.style.display = 'none'; note.hidden = true; go.hidden = false; };
  const place = () => { if (box.hidden || !where) return; const w = box.offsetWidth, h = box.offsetHeight, up = where.top - h - 10; box.style.left = Math.max(8, Math.min(innerWidth - w - 8, where.left + where.width / 2 - w / 2)) + 'px'; box.style.top = Math.max(8, Math.min(innerHeight - h - 8, where.bottom + 12 + h < innerHeight ? where.bottom + 12 : up)) + 'px'; };
  function show() {
    words = taken(); const el = document.activeElement; if (words.length < 3 || /^(INPUT|TEXTAREA)$/.test(el?.tagName)) return shut();
    const all = [...getSelection().getRangeAt(0).getClientRects()].filter(r => r.width > 2 && r.bottom > 0 && r.top < innerHeight); where = all.at(-1); if (!where) return shut(); shut(); box.hidden = false; place();
  }
  document.addEventListener('selectionchange', () => { clearTimeout(timer); if (box.contains(document.activeElement) && !box.hidden) return; timer = setTimeout(show, 260); });
  addEventListener('scroll', () => { if (!box.hidden && !box.contains(document.activeElement)) show(); }, { passive: true }); addEventListener('resize', shut);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { getSelection().removeAllRanges(); shut(); } });
  const A = () => ({ title: '10X Dubai', by: 'Dane E. Rose', ...self.ASK });
  const question = () => { const a = A(), p = a.place?.(), u = a.url ? a.url() : location.href.split('#')[0]; return `“${words}”\n\nThese words come from ${a.title} by ${a.by}${p ? ', ' + p : ''}: ${u}\n\nWhat stands behind this idea, and how could it work where I live?`; };
  box.onpointerdown = e => { if (e.target.tagName !== 'A') e.preventDefault(); e.stopPropagation(); };          // the highlight stays
  go.onclick = () => { go.hidden = true; list.hidden = false; list.style.display = 'flex'; for (const a of list.querySelectorAll('a')) { const u = a.dataset.ai; a.href = u.endsWith('=') ? u + encodeURIComponent(question().slice(0, 3500)) : u; a.target = '_blank'; a.rel = 'noopener noreferrer'; } place(); };
  list.onclick = async e => {
    const b = e.target.closest('[data-ai]'); if (!b) return; const u = b.dataset.ai, text = question(); let ok = true;
    try { await navigator.clipboard.writeText(text); } catch { ok = false; const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); }
    list.style.display = 'none'; list.hidden = true; note.hidden = false; note.textContent = !ok ? 'Please copy with Ctrl or Cmd and C' : u ? 'Copied too. Paste if your AI opens empty.' : 'Copied. Paste it into your AI.'; note.style.lineHeight = '40px'; place(); setTimeout(shut, 3200);
  };
  document.addEventListener('copy', e => { const w = layer(); if (w && w.contains(getSelection().anchorNode) && taken()) { e.clipboardData.setData('text/plain', taken()); e.preventDefault(); } });
  // the turning book: the real words of the pages lie unseen on the pages. words.json: { page: [[left, top, width, height, size, style, text], ...] }
  self.Words = async (src, book) => {                                       // book: { canvas, pages: () => [numbers in view while nothing moves] or null, at: (page, u, v) => [x, y] }
    let all; try { all = await (await fetch(src)).json(); } catch { return; }
    const w = document.createElement('div'); w.id = 'words'; w.lang = 'en'; document.body.append(w); const c = book.canvas, FACE = { s: '"EB Garamond",Georgia,serif', i: 'italic "EB Garamond",Georgia,serif', j: 'Jost,"Century Gothic",sans-serif', a: 'Amiri,serif' }; let shown = '', last = '';
    const hold = c.setPointerCapture.bind(c); let passing = false; c.setPointerCapture = id => { if (!passing) try { hold(id); } catch {} };
    const fill = ps => { w.replaceChildren(...ps.flatMap(p => { let was = null; return (all[p] || []).filter(l => !(l[1] > .88 && /^\d+$/.test(l[6])) && l[6] !== 'I would love this').map(l => { const [x, y, W, H, fs, st, t] = l, s = document.createElement('span'); s.textContent = t; s.line = [p, x, y, W, H]; s.style.font = (st === 'i' ? 'italic ' : '') + '100px ' + FACE[st].replace('italic ', ''); if (st === 'a') { s.dir = 'rtl'; s.lang = 'ar'; } if (was && (y - was[1] > was[3] * 1.35 || was[4] !== fs || y < was[1] - .02)) s.dataset.gap = 1; was = l; return s; }); }));
      for (const s of w.children) { s.w0 = s.offsetWidth || 1; s.h0 = s.offsetHeight || 1; } };
    const move = () => {
      const ps = book.pages(); if (!ps) { if (!w.hidden) { w.hidden = true; if (layer()?.contains(getSelection().anchorNode)) getSelection().removeAllRanges(); shut(); } return; }
      const k = ps.join(); w.hidden = false; if (k !== shown) { shown = k; last = ''; fill(ps); }
      const card = book.card(), on = (c, [p, x, y, W, H]) => c.page === p && x + W / 2 > c.at[0] && x + W / 2 < c.at[0] + c.at[2] && y + H / 2 > c.at[1] && y + H / 2 < c.at[1] + c.at[3];
      const probe = (card ? card.page + ':' + card.at : '') + ps.map(p => [0, 1].map(v => book.at(p, v, v).map(n => n.toFixed(1)))).join(); if (probe === last) return; last = probe;
      for (const s of w.children) { const [p, x, y, W, H] = s.line, a = book.at(p, x, y), b = book.at(p, x + W, y), d = book.at(p, x, y + H); s.style.pointerEvents = card && !on(card, s.line) ? 'none' : ''; s.style.transform = `matrix(${(b[0] - a[0]) / s.w0},${(b[1] - a[1]) / s.w0},${(d[0] - a[0]) / s.h0},${(d[1] - a[1]) / s.h0},${a[0]},${a[1]})`; }
      if (!box.hidden) show();
    };
    // a click on a word still reaches the page below; a drag marks words; a finger turns pages as before, and a long press marks words
    const pass = (type, e) => { passing = true; c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary, clientX: e.clientX, clientY: e.clientY, button: e.button, buttons: type === 'pointerdown' ? 1 : e.buttons })); passing = false; }; let down = null, had = false, touch = null, tap = null, since = null;
    const lift = e => book.card() && document.elementsFromPoint(e.clientX, e.clientY).find(x => x.id === 'lift'), click = e => { const l = lift(e); if (l) return l.dispatchEvent(new PointerEvent('click', { clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType })); pass('pointerdown', e); pass('pointerup', e); };
    const starts = s => { const q = s.previousElementSibling; return !q || s.dataset.gap || q.line[0] !== s.line[0] || s.line[1] > q.line[1] + .004; };
    const paragraph = s => { if (!s) return; let a = s, b = s; while (!starts(a)) a = a.previousElementSibling; while (b.nextElementSibling && !starts(b.nextElementSibling)) b = b.nextElementSibling; getSelection().setBaseAndExtent(a.firstChild, 0, b.firstChild, b.firstChild.length); };
    w.addEventListener('pointerdown', e => {
      had = !getSelection().isCollapsed; if (e.pointerType === 'mouse') { if (!e.button) { down = [e.clientX, e.clientY]; marking = true; } return; }
      tap = touch = null; since = [performance.now(), e.clientX, e.clientY]; if (had) return; if (lift(e)) tap = [e.clientX, e.clientY]; else { touch = e.pointerId; pass('pointerdown', e); }
    });
    w.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' ? !e.buttons && !lift(e) : touch === e.pointerId) pass('pointermove', e); });
    w.addEventListener('pointercancel', e => { tap = null; if (touch === e.pointerId) { touch = null; pass('pointercancel', e); } });
    w.addEventListener('pointerup', e => {
      if (e.pointerType === 'mouse') return;
      if (!had && since && performance.now() - since[0] > 480 && Math.hypot(e.clientX - since[1], e.clientY - since[2]) < 9 && getSelection().isCollapsed) paragraph(e.target.closest('#words>span'));      // a long press without the phone's own marking takes the paragraph
      if (touch === e.pointerId) { touch = null; pass(getSelection().isCollapsed ? 'pointerup' : 'pointercancel', e); }
      else if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 9 && getSelection().isCollapsed) click(e); tap = null;
    });
    addEventListener('pointerup', e => { if (e.pointerType !== 'mouse' || !down) return; const still = Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5; down = null; if (still && !had && w.contains(e.target)) { marking = false; click(e); } else setTimeout(() => { marking = false; }, 400); }, true);
    document.addEventListener('pointerdown', e => { if (!w.contains(e.target) && !box.contains(e.target) && w.contains(getSelection().anchorNode)) { getSelection().removeAllRanges(); shut(); } }, true);
    self.wordsFollow = () => { const t0 = performance.now(), f = () => { move(); if (performance.now() - t0 < 460) requestAnimationFrame(f); }; requestAnimationFrame(f); };
    self.wordsMove = () => queueMicrotask(move); move(); document.fonts?.ready.then(() => { shown = ''; move(); });
  };
})();
