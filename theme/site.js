// home "book": the picture in the right square follows the line being pointed at, and otherwise changes by itself
{
  const lines = [...document.querySelectorAll('.leaf a[data-i]')], pictures = [...document.querySelectorAll('.window img')];
  if (lines.length) {
    let now = 0, held = false;
    const show = i => {
      now = i;
      pictures.forEach((p, k) => p.classList.toggle('on', k === i));
      lines.forEach((l, k) => l.classList.toggle('now', k === i));
    };
    lines.forEach((l, i) => {
      for (const e of ['pointerenter', 'focus']) l.addEventListener(e, () => { held = true; show(i); });
      for (const e of ['pointerleave', 'blur']) l.addEventListener(e, () => { held = false; });
    });
    show(0);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => held || document.hidden || show((now + 1) % lines.length), 4500);
  }
}

// home "model": the book turns by itself, slower at each cover, and follows a finger or mouse
{
  const tome = document.getElementById('tome'), stage = document.getElementById('stage');
  if (tome) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let turn = -0.5, held = null, last = 0, seen = true;
    const draw = () => { tome.style.transform = `rotateX(-6deg) rotateY(${(turn - 0.38 * Math.sin(2 * turn)) * 180 / Math.PI}deg)`; };
    const step = now => { if (!held && seen && last) turn += Math.min(now - last, 50) / 1000 * 0.32; last = now; draw(); requestAnimationFrame(step); };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(stage);
    let from = 0;
    stage.addEventListener('pointerdown', e => { from = e.clientX; held = { x: e.clientX, turn }; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('pointermove', e => { if (held) { turn = held.turn + (e.clientX - held.x) / stage.clientWidth * 5; draw(); } });
    stage.addEventListener('click', e => { if (Math.abs(e.clientX - from) < 6) document.querySelector('.opener nav a').click(); }); // a tap opens the book
    for (const e of ['pointerup', 'pointercancel']) stage.addEventListener(e, () => { held = null; });
    draw(); if (!still) requestAnimationFrame(step);
  }
}
