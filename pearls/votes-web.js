// Votes for the public website. Load before votes.js, and before voice.js on /vote. Settings: self.CITY.votes = { url, key, city }, key is the project's publishable key.
// The server ("votes database/schema.sql") returns the totals only to a reader whose own votes are submitted.
// round: 'first' = the 12 pillars on /vote, 'more' = 100 Pearls of Joy
self.VoteStore = async (round = 'more') => {
  const { url, key, city } = self.CITY?.votes || {}; if (!url || !key) return { off: true, notes: { none: 'Voting opens here soon.' } };
  const ME = 'votes-reader', DRAFT = 'votes-draft-' + city, read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const newKey = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map(x => x.toString(16).padStart(2, '0')).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); };
  let me = read(ME), got = null; if (!/^[0-9a-f-]{36}$/.test(me || '')) { me = newKey(); write(ME, me); }   // a random key made on this device
  const call = async (name, body = {}) => {
    const r = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_city: city, p_round: round, p_reader: me, ...body }), signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw Error(r.status); return r.json();
  };
  const twice = async f => { try { return await f(); } catch { await new Promise(r => setTimeout(r, 900)); return f(); } };
  return {
    notes: { none: 'The votes are resting for a moment. Please come back a little later.' },
    load: async () => { got = await twice(() => call('vote_results')); let draft = null; try { draft = JSON.parse(read(DRAFT)); } catch {} return { mine: got?.mine, draft }; },
    saveDraft: async d => write(DRAFT, JSON.stringify(d)),
    submit: async b => { got = await twice(() => call('submit_votes', { p_groups: b.groups, p_picks: b.picks, ...(b.note ? { p_note: b.note } : {}) })); try { localStorage.removeItem(DRAFT); } catch {} },
    results: next => next(got),
  };
};
