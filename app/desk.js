// The desk with the open phone and the notepad. F: the features, V: the votes database, both filled in by "app page.py"
const $ = i => document.getElementById(i), phone = document.querySelector('iframe'), hold = document.querySelector('.hold'), DRAFT = 'app-draft-' + V.city;
const read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const fresh = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map(x => x.toString(16).padStart(2, '0')).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); };
let me = read('votes-reader'); if (!/^[0-9a-f-]{36}$/.test(me || '')) { me = fresh(); write('votes-reader', me); }
let mine = {}; try { mine = JSON.parse(read(DRAFT)) || {}; } catch {}
const call = async (name, body = {}) => { const r = await fetch(`${V.url}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: V.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_city: V.city, p_reader: me, ...body }), signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error(r.status); return r.json(); };
// the list
const rows = {};
for (const f of F) { const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('span'), s = document.createElement('select');
  b.type = 'button'; b.className = 'go'; b.textContent = b.title = f.title; a.className = 'av'; s.setAttribute('aria-label', `${f.title}, 1 to 10`); s.append(new Option('–', ''), ...Array.from({ length: 10 }, (_, i) => new Option(i + 1, i + 1))); s.value = mine[f.id] || '';
  b.onclick = () => { phone.contentWindow.location.hash = '#' + f.screen; lit(f.screen); if (innerWidth <= 900) $('phone').scrollIntoView(); };
  s.onchange = () => { s.value ? mine[f.id] = +s.value : delete mine[f.id]; write(DRAFT, JSON.stringify(mine)); };
  li.append(b, a, s); $('list').append(li); rows[f.id] = { li, a, s, screen: f.screen }; }
const lit = x => { for (const r of Object.values(rows)) r.li.classList.toggle('on', r.screen === x); };
// what happens on the phone shows on the notepad
addEventListener('message', e => { if (e.source !== phone.contentWindow || e.origin !== location.origin) return; const d = e.data || {};
  if (d.tenx === 'screen') lit(d.screen);
  if (d.tenx === 'rate' && rows[d.id]) { rows[d.id].s.value = d.n || ''; rows[d.id].s.onchange(); }
  if (d.tenx === 'suggest' && !$('idea').value) $('idea').value = String(d.text || '').slice(0, 200); });
// the phone is as large as the window allows
let near = { phone: 0, pad: 0 };
const fit = () => { const wide = innerWidth > 900, base = Math.min(1, wide ? Math.max(.68, (innerHeight - 96) / 864) : (document.documentElement.clientWidth - 24) / 412);
  hold.style.setProperty('--s', (base * (wide ? 1 + .2 * near.phone : 1)).toFixed(3)); hold.classList.toggle('big', near.phone > 0); document.querySelector('.in').style.setProperty('--z', wide ? 1 + .2 * near.pad : 1); grow?.(); };
document.querySelectorAll('.zoom button').forEach(b => { const k = b.dataset.of, by = +b.dataset.by; b.onclick = () => { near[k] = Math.min(4, Math.max(0, near[k] + by)); fit(); ends(); }; });
const ends = () => document.querySelectorAll('.zoom button').forEach(b => { b.disabled = near[b.dataset.of] === (+b.dataset.by > 0 ? 4 : 0); }); ends();
// the leaf for one's own notes: kept in this browser alone, never sent
const own = $('mine'), NOTES = 'app-notes-' + V.city; own.value = read(NOTES) || ''; var grow = () => { own.style.height = '0'; own.style.height = Math.max(552, Math.ceil(own.scrollHeight / 46) * 46) + 'px'; };
let later; own.oninput = () => { grow(); clearTimeout(later); $('kept').textContent = ''; later = setTimeout(() => { write(NOTES, own.value); $('kept').textContent = read(NOTES) === own.value ? 'Saved' : 'This browser keeps no notes. Please use Keep a copy.'; }, 350); };
addEventListener('pagehide', () => write(NOTES, own.value));
const leaf = n => { $('notes').hidden = !n; $('pad').hidden = n; $('tn').setAttribute('aria-selected', n); $('tv').setAttribute('aria-selected', !n); if (n) { grow(); own.focus({ preventScroll: true }); } };
$('tn').onclick = () => leaf(true); $('tv').onclick = () => leaf(false); $('notes').onclick = e => { if (!e.target.closest('button,textarea')) own.focus(); };
$('copy').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([own.value], { type: 'text/plain' })); a.download = 'My 10X Dubai notes.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
// a gold button in the book opens its own feature: /app/#games
const named = () => { const s = location.hash.slice(1); if (F.some(f => f.screen === s)) { phone.contentWindow.location.hash = '#' + s; lit(s); } }; phone.addEventListener('load', named, { once: true }); addEventListener('hashchange', named);
// the same music as in the book
{ const t = $('tune'); let m; t.onclick = () => { m ||= Object.assign(new Audio('../book/sound/duduk.mp3'), { loop: true, volume: .6 }); const on = m.paused; on ? m.play().catch(() => t.setAttribute('aria-pressed', false)) : m.pause(); t.setAttribute('aria-pressed', on); }; }
fit(); addEventListener('resize', fit);
const paint = d => { if (d.mine) { for (const k in d.mine) if (rows[k] && !(k in mine)) { mine[k] = d.mine[k]; rows[k].s.value = d.mine[k]; } }
  $('full').hidden = !d.voted; if (d.voted) { $('send').textContent = 'Save my changes'; for (const k in rows) { const m = d.average?.[k]; rows[k].a.replaceChildren(); if (m) { const i = document.createElement('i'); i.textContent = 'average '; rows[k].a.append(i, (+m).toFixed(1)); } } }
  $('ideas').replaceChildren(...d.suggestions.map(s => { const li = document.createElement('li'), t = document.createElement('span'); t.textContent = s.words; li.append(t);
    if (s.waiting) { const w = document.createElement('small'); w.textContent = 'yours, being read'; li.append(w); }
    else { const b = document.createElement('button'); b.type = 'button'; b.className = 'up'; b.textContent = `▲ ${s.likes}`; b.setAttribute('aria-pressed', s.liked); b.setAttribute('aria-label', `I want this too, ${s.likes} so far`); b.onclick = async () => { b.disabled = true; try { paint(await call('app_like', { p_id: s.id, p_on: !s.liked })); } catch { b.disabled = false; $('out').textContent = 'That did not arrive. Please press once more.'; } }; li.append(b); }
    return li; })); $('none').hidden = d.suggestions.length > 0; };
$('pad').onsubmit = async e => { e.preventDefault(); const b = $('send'), words = $('idea').value.trim(); if (!Object.keys(mine).length) { $('out').textContent = 'Please give at least one feature a number first.'; return; }
  b.disabled = true; $('out').textContent = 'Sending'; try { const d = await call('app_vote', { p_rates: mine, p_suggestion: words || null }); $('idea').value = ''; paint(d); $('out').textContent = `Thank you. ${d.people === 1 ? 'Yours is the first vote.' : d.people + ' people have voted.'}${words ? ' Your suggestion arrived.' : ''}`; }
  catch { $('out').textContent = 'The vote could not be sent just now. Your numbers are kept here. Please try again in a few minutes.'; } b.disabled = false; };
call('app_board').then(paint, () => {});
