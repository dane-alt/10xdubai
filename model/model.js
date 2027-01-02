// /model/: the spreadsheet of the 12 ideas. D = model.json { S sources, G shared numbers, I ideas }, V = { url, key, city }, WHO = groups of the vote. The sums are the same as in data.py and in the Excel file.
{
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), K = [...'brewmvpdhyz'], KEY = 'model-12';
const NAME = { b: 'To begin, $', r: 'To run, a year, $', e: 'Earns, a year, $', p: 'People reached a year', d: 'Better days for each', v: 'More visitors for Dubai a year', m: 'Months until it opens', w: 'Still worth at the end, %', h: 'Hours that people give a year', y: 'CO₂ to begin, tonnes', z: 'CO₂ a year, tonnes' };
const MAIN = ['b', 'r', 'e', 'p', 'd'], REST = ['v', 'm', 'w', 'h', 'y', 'z'], LESS = { w: [0, 100], m: [0, 480], y: [-1e9, 1e12], z: [-1e9, 1e12], d: [-365, 365] };
const nice = x => Math.abs(x) >= 1000 ? Number(x.toPrecision(3)) : Math.round(x * 100) / 100, num = x => (Math.round(x * 100) / 100).toLocaleString('en-US');
const slim = matchMedia('(max-width:600px)');
const big = x => { const a = Math.abs(x), s = x < 0 ? '−' : ''; return s + '$' + (a >= 999.5e6 ? (a / 1e9).toFixed(a >= 1e10 ? 1 : 2) + (slim.matches ? 'B' : ' billion') : a >= 999500 ? (a / 1e6).toFixed(a >= 1e8 ? 0 : 1) + (slim.matches ? 'M' : ' million') : a >= 1000 ? Math.round(a / 1000) + ',000' : Math.round(a)); };
const start = (how = 'our') => {
  const M = { low: { b: 1.3, r: 1.3, e: .6, v: .5, p: .8, d: .5, y: 1.3, z: 1.3, m: 1.3 }, high: { b: .9, r: .9, e: 1.4, v: 1.5, p: 1.2, d: 1.5 }, our: {} }[how];
  return { g: Object.fromEntries(D.G.map(r => [r[0], r[2]])), i: Object.fromEntries(D.I.map(x => [x.n, { on: 1, ...Object.fromEntries(K.map(k => { const f = x.v[k] < 0 ? 1 : M[k] || 1; return [k, k === 'm' ? Math.round(x.v[k] * f) : f === 1 ? x.v[k] : nice(x.v[k] * f)]; })) }])) };
};
const OUR = start(), copy = m => JSON.parse(JSON.stringify(m));
const range = (i, k) => i === 'g' ? D.G.find(r => r[0] === k).slice(4, 6) : LESS[k] || [0, 1e12];
const okay = m => { if (!m?.g || !m?.i) return null; const c = copy(OUR); for (const k in c.g) if (Number.isFinite(m.g[k])) c.g[k] = clamp('g', k, m.g[k]); for (const n in c.i) { const s = m.i[n]; if (!s) continue; if ('on' in s) c.i[n].on = s.on ? 1 : 0; for (const k of K) if (Number.isFinite(s[k])) c.i[n][k] = clamp(n, k, s[k]); } return c; };
const clamp = (i, k, x) => { const [a, b] = range(i, k); return Math.min(b, Math.max(a, k === 'n' ? Math.round(x) : x)); };
const calc = (v, g) => {
  const i = g.i / 100, N = g.n, q = 1 / (1 + i), a = Math.min(v.m / 12, N), A = i ? (q ** a - q ** N) / Math.log(1 + i) : N - a;
  const worth = v.b * v.w / 100 * q ** N, cost = v.b + v.r * A, earn = v.e * A, vis = v.v * g.s * g.k / 100 * A, time = v.h * g.t * A, nat = g.c * (v.y + (v.z + v.v * g.f) * A), days = v.p * v.d * A;
  return { cost, earn, worth, vis, time, nat, days, joy: days * g.x, city: earn + worth + vis - cost, energy: cost - worth + time + nat };
};
const total = m => { const T = { cost: 0, earn: 0, worth: 0, vis: 0, time: 0, nat: 0, days: 0, joy: 0, city: 0, energy: 0, on: 0, b: 0, r: 0 }; for (const n in m.i) if (m.i[n].on) { const c = calc(m.i[n], m.g); for (const k in c) T[k] += c[k]; T.on++; T.b += m.i[n].b; T.r += m.i[n].r; } return T; };
const word = (city, cost) => Math.abs(city) <= .05 * cost ? 'about even' : city > 0 ? 'a gain' : 'a loss', cls = (c, k) => Math.abs(c) <= .05 * k ? '' : c > 0 ? 'plus' : 'minus';
const per = c => c.energy > 0 ? (x => x >= 9.95 || x <= 0 ? num(Math.round(x)) : x.toFixed(1))(1440 * c.days / c.energy) : c.days > 0 ? 'free' : '0';
const src = k => k ? ` <a href="${esc(D.S[k][1])}" target="_blank" rel="noopener">${esc(D.S[k][0])}</a>.` : '';

// the address: #m= a private link
const pack = m => { const o = { g: {}, i: {} }; for (const k in m.g) if (m.g[k] !== OUR.g[k]) o.g[k] = m.g[k]; for (const n in m.i) for (const k in m.i[n]) if (m.i[n][k] !== OUR.i[n][k]) (o.i[n] ??= {})[k] = m.i[n][k]; return btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unpack = s => { try { return okay(JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/')))); } catch { return null; } };
const read = () => { try { return okay(JSON.parse(localStorage.getItem(KEY))); } catch { return null; } };
let M = read() || copy(OUR), guest = false;   // guest: looking at someone else's model; nothing is saved until the reader changes a number
const keep = () => { if (!guest) try { localStorage.setItem(KEY, JSON.stringify(M)); } catch {} };
const visit = (m, text) => { M = m; guest = true; $('note').firstElementChild.textContent = text; $('note').hidden = false; fill(); };
const home = () => { guest = false; $('note').hidden = true; if (location.hash.startsWith('#m=')) history.replaceState(null, '', location.pathname); };

const steps = (i, k, label) => `<span class="st"><button type="button" data-s="-1" data-i="${i}" data-k="${k}" aria-label="Less, ${esc(label)}">−</button><input id="c${i}${k}" data-i="${i}" data-k="${k}" inputmode="text" autocomplete="off" spellcheck="false" aria-label="${esc(label)}"><button type="button" data-s="1" data-i="${i}" data-k="${k}" aria-label="More, ${esc(label)}">+</button></span>`;
const why = ([lines, text, s]) => (lines.length ? `<ul>${lines.map(([t, q, c]) => `<li><span>${esc(t)}</span><span>${q === 1 ? '$' + num(c) : num(q) + ' × $' + num(c)}</span></li>`).join('')}</ul>` : '') + `<p>${esc(text)}${src(s)}</p>`;
// R = reviews.json: what four AIs answered, [happiness, doable, worth its cost, value, risk] for each idea
const marks = r => r.slice(0, 3).join('/'), mean = n => Object.values(R).reduce((s, r) => s + r[n - 1][0] + r[n - 1][1] + r[n - 1][2], 0) / (3 * Object.keys(R).length);
const seen = n => `<h3 style="margin-top:22px">What four AIs think of it</h3><p class="q" style="margin:0">Scores from 1 to 10: Happiness / Doable / Worth its cost</p><p class="sc">${Object.entries(R).map(([k, r]) => `<span>${k}: ${marks(r[n - 1])}</span>`).join('')}</p><div class="fs" style="margin-top:8px">${[['Values', 3], ['Risks', 4]].map(([t, j]) => `<div class="f"><b style="font-weight:500">${t}</b>${Object.entries(R).map(([k, r]) => `<p style="margin-top:6px"><b style="font-weight:500">${k}:</b> ${esc(r[n - 1][j])}</p>`).join('')}</div>`).join('')}</div>`;
$('ai').innerHTML = D.I.map(x => [x, mean(x.n)]).sort((a, b) => b[1] - a[1]).map(([x, m]) => `<tr><td><a href="#idea-${x.n}">${esc(x.t)}</a></td>${Object.values(R).map(r => `<td>${marks(r[x.n - 1])}</td>`).join('')}<td><b>${m.toFixed(1)}</b></td></tr>`).join('');
$('rows').innerHTML = D.I.map(x => `<article class="row" id="idea-${x.n}"><label class="tick"><input type="checkbox" data-on="${x.n}" aria-label="I want this: ${esc(x.t)}"></label><button type="button" class="name" aria-expanded="false" aria-controls="more${x.n}"><img src="${x.n}.webp" alt="" width="56" height="56" loading="lazy"><span>${esc(x.t)}</span></button>
${MAIN.map(k => `<div class="cell"><span>${NAME[k]}</span>${steps(x.n, k, x.t + ', ' + NAME[k])}</div>`).join('')}<div class="res" id="r${x.n}"></div><div class="per" id="e${x.n}"></div><button type="button" class="car" aria-label="How we got the numbers of ${esc(x.t)}"><svg viewBox="0 0 20 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 2l8 8 8-8"/></svg></button>
<div class="more" id="more${x.n}"><p>${esc(x.line)} <a href="https://10xdubai.org/book/#page-${x.pg}">Read it in the book, page ${x.pg}</a></p><p><b style="font-weight:500">Try it small first:</b> ${esc(x.test)} About $${num(x.tc)}.</p><p>Seen elsewhere:${src(x.ev)}</p>${seen(x.n)}
<div class="fs">${REST.map(k => `<div class="f"><label for="c${x.n}${k}">${NAME[k]}</label>${steps(x.n, k, x.t + ', ' + NAME[k])}${why(x.f[k])}</div>`).join('')}</div>
<h3 style="margin-top:26px">How we got the other five</h3><div class="fs" style="margin-top:8px">${MAIN.map(k => `<div class="f"><b style="font-weight:500">${NAME[k]}: ${num(x.v[k])}</b>${why(x.f[k])}</div>`).join('')}</div></div></article>`).join('');
// on a wide window the five main cells are plain boxes of the sheet; on a phone they have − and +
const wide = matchMedia('(min-width:1081px)'), lay = () => document.querySelectorAll('.row>.cell').forEach(c => { const s = c.querySelector('.st'), i = c.querySelector('input'); if (wide.matches) c.append(i); else s.children[0].after(i); }); lay(); wide.addEventListener('change', lay);
$('gs').innerHTML = D.G.map(([k, t, , u, , , w, s]) => `<div class="f"><label for="cg${k}">${esc(t)}${u === '%' ? ', %' : u === '$' ? ', $' : ''}</label>${steps('g', k, t)}<p>${esc(w)}${s.map(src).join('')}</p></div>`).join('');
$('src').innerHTML = Object.values(D.S).map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('');
$('who').innerHTML = WHO.map(([k, t]) => `<label><input type="checkbox" name="g" value="${k}">${esc(t)}</label>`).join('');

const get = (i, k) => i === 'g' ? M.g[k] : M.i[i][k], ours = (i, k) => i === 'g' ? OUR.g[k] : OUR.i[i][k];
const put = b => { const { i, k } = b.dataset; b.value = num(get(i, k)); b.classList.toggle('ch', get(i, k) !== ours(i, k)); };
const inputs = [...document.querySelectorAll('input[data-k]')];
function fill() { inputs.forEach(put); draw(); }
const setup = m => JSON.stringify(m) === JSON.stringify(M);
function draw() {
  for (const x of D.I) { const v = M.i[x.n], c = calc(v, M.g); document.querySelector(`[data-on="${x.n}"]`).checked = !!v.on; $('idea-' + x.n).classList.toggle('off', !v.on); $('r' + x.n).innerHTML = `<b class="${cls(c.city, c.cost)}">${big(c.city)}</b><small>${word(c.city, c.cost)}</small>`; $('e' + x.n).textContent = per(c); }
  const T = total(M), N = M.g.n, y = `${N} ${N === 1 ? 'year' : 'years'}`;
  $('s0').textContent = `${T.on} of 12`; $('s1').textContent = big(T.b); $('s2').textContent = big(T.r); $('s3l').textContent = T.on ? `After ${y}, ${word(T.city, T.cost)}` : `After ${y}`; $('s3').textContent = big(T.city); $('s4').textContent = per(T); $('ch').textContent = `Gain or loss for Dubai after ${y}`;
  $('how').textContent = `All the ideas you want, over ${y}, in today’s money.`;
  const own = T.earn + T.worth - T.cost, all = T.city - T.time - T.nat + T.joy, L = (t, s, x, b) => `<tr${b ? ' class="big"' : ''}><td>${t}<small>${s}</small></td><td class="${b ? (x < 0 ? 'minus' : 'plus') : ''}">${big(x)}</td></tr>`;
  $('tot').innerHTML = L('What the ideas cost', 'To begin and to run them', -T.cost) + L('What they earn', 'Tickets, meals, rent, tiles and sponsors', T.earn) + L('What is still worth something at the end', 'Buildings and equipment', T.worth) + L('The ideas by themselves', 'As a business', own, 1)
    + L('What more visitors leave in Dubai', 'In hotels, shops and taxis', T.vis) + L('Dubai', 'In money alone', T.city, 1) + L('Time that people give', 'Counted by the hour', -T.time) + L('Harm to nature', 'CO₂ of buildings, food and flights', -T.nat) + L('Better days', `${num(nice(T.days))} days that someone rates one point higher out of ten`, T.joy) + L('Everything counted', 'Money, time, nature and happiness', all, 1);
  document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', setup(start(b.dataset.m))));
}
const parse = s => { const t = s.replace(/[\s,$%]/g, '').replace('−', '-').toLowerCase(), r = t.match(/^(-?\d*\.?\d+)(k|thousand|m|mn|million|b|bn|billion)?$/); return r ? r[1] * ({ k: 1e3, t: 1e3, m: 1e6, b: 1e9 }[r[2]?.[0]] || 1) : NaN; };
const set = (i, k, x) => { x = Math.round(clamp(i, k, x) * 1e4) / 1e4; if (x === get(i, k)) return; if (guest) home(); (i === 'g' ? M.g : M.i[i])[k] = x; keep(); draw(); };
addEventListener('change', e => { const b = e.target; if (b.dataset.k) { const x = parse(b.value); if (Number.isFinite(x)) set(b.dataset.i, b.dataset.k, x); put(b); } else if (b.dataset.on) { if (guest) home(); M.i[b.dataset.on].on = b.checked ? 1 : 0; keep(); draw(); } });
addEventListener('focusin', e => { if (e.target.dataset.k && e.target.tagName === 'INPUT') e.target.select(); });
addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset?.k && e.target.tagName === 'INPUT') e.target.blur(); });
addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const { s, i, k, m } = b.dataset;
  if (s) { const x = get(i, k), a = Math.abs(x), by = k === 'n' ? 1 : k === 'm' ? 1 : k === 'i' ? .5 : k === 'w' || k === 'k' ? 5 : a ? Math.max(Number((a * .1).toPrecision(1)), .01) : k === 'd' ? .1 : k === 'f' ? .1 : 100; set(i, k, x + s * by); put($('c' + i + k)); }
  else if (m) { home(); M = start(m); keep(); fill(); }
  else if (b.matches('.name,.car')) { const r = b.closest('.row'), o = r.classList.toggle('open'); r.querySelector('.name').setAttribute('aria-expanded', o); }
});
$('own').onclick = () => { home(); M = read() || copy(OUR); fill(); };
$('link').onclick = async () => { const u = `https://10xdubai.org/model/#m=${pack(M)}`; try { await navigator.clipboard.writeText(u); $('lo').textContent = 'Copied. Whoever opens the link sees your numbers.'; } catch { $('lo').innerHTML = `<a href="${esc(u)}" style="overflow-wrap:anywhere">${esc(u)}</a>`; } };
$('csv').onclick = () => {
  const q = s => `"${String(s).replace(/"/g, '""')}"`, L = [['Idea', 'I want it', ...K.map(k => NAME[k]), `The idea by itself after ${M.g.n} years, $`, 'Dubai, $', 'Better minutes for $1']];
  for (const x of D.I) { const v = M.i[x.n], c = calc(v, M.g); L.push([x.t, v.on ? 'yes' : 'no', ...K.map(k => v[k]), Math.round(c.city - c.vis), Math.round(c.city), per(c)]); }
  L.push([], ...D.G.map(r => [r[1], M.g[r[0]]])); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + L.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = '10X Dubai, my numbers.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
// published models
const ME = 'votes-reader'; let me; try { me = localStorage.getItem(ME); } catch {} if (!/^[0-9a-f-]{36}$/.test(me || '')) { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map(x => x.toString(16).padStart(2, '0')).join(''); me = [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); try { localStorage.setItem(ME, me); } catch {} }
const call = async (f, o = {}) => { const r = await fetch(`${V.url}/rest/v1/rpc/${f}`, { method: 'POST', headers: { apikey: V.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_city: V.city, p_reader: me, ...o }), signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error((await r.json().catch(() => ({}))).message || r.status); return r.json(); };
const title = m => m.name || m.groups.map(g => WHO.find(w => w[0] === g)?.[1]).filter(Boolean).slice(0, 2).join(', ') || 'A visitor';
let P = []; const list = a => { P = a.map(m => ({ ...m, model: okay(m.model) })).filter(m => m.model); $('none').hidden = P.length > 0; $('pub').innerHTML = P.map((m, j) => { const T = total(m.model); return `<li><p><b style="font-weight:500">${esc(title(m))}</b>${m.name ? ', ' + esc(m.groups.map(g => WHO.find(w => w[0] === g)?.[1]).filter(Boolean).join(', ')) : ''}${m.words ? '<br>' + esc(m.words) : ''}${m.waiting ? '<br><span class="q">Only you can see this until we have read it.</span>' : ''}</p><div class="res r"><b class="${cls(T.city, T.cost)}">${big(T.city)}</b><small style="display:block">${T.on} ideas, ${m.model.g.n} years</small></div><button type="button" class="line" data-p="${j}">Open</button></li>`; }).join(''); };
$('pub').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; const m = P[b.dataset.p]; visit(copy(m.model), `You are looking at the model of ${title(m)}. Change a number and it becomes yours.`); scrollTo(0, 0); };
call('shown_models').then(list).catch(() => { $('none').textContent = 'The published models are resting for a moment. Please come back a little later.'; });
$('pf').onsubmit = async e => {
  e.preventDefault(); const g = [...document.querySelectorAll('[name=g]:checked')].map(x => x.value), o = $('po'); if (!g.length) { o.textContent = 'Please choose who you are.'; return; }
  $('send').disabled = true; o.textContent = 'One moment';
  try { list(await call('publish_model', { p_groups: g, p_model: M, p_name: $('nm').value, p_words: $('wd').value })); o.textContent = 'Thank you. We read it, and then everyone can see it.'; } catch (x) { o.textContent = /too many/.test(x.message) ? 'That is the most we can take for now. Please try again later.' : 'It did not go through. Your numbers are safe here. Please try again in a moment.'; }
  $('send').disabled = false;
};
const open = () => { const h = location.hash; if (h.startsWith('#m=')) { const m = unpack(h.slice(3)); if (m) visit(m, 'You opened someone’s numbers by link. Change a number and they become yours.'); } else if (/^#idea-\d+$/.test(h)) $(h.slice(1))?.querySelector('.name').click(); };
fill(); open(); addEventListener('hashchange', open);
}
