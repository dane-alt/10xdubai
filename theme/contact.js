// The contact form: one message into the site's own database, which nobody but its keeper can read.
{ const f = document.getElementById('write'), say = f.querySelector('.soon'), b = f.querySelector('button'), v = self.CITY.votes;
  f.addEventListener('submit', async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); if (d.site) return; if (d.message.trim().length < 2) { say.textContent = 'Please write a few words.'; return; }
    b.disabled = true; say.textContent = 'Sending';
    try { const r = await fetch(v.url + '/rest/v1/rpc/send_message', { method: 'POST', headers: { apikey: v.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_city: v.city, p_name: d.name, p_email: d.email, p_message: d.message }), signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error(r.status); f.reset(); say.textContent = 'Thank you. Your message has arrived.'; }
    catch { say.textContent = 'The message could not be sent just now. Your words are still here. Please try again in a few minutes.'; }
    b.disabled = false; }); }
