// 10X Dubai, the 3D hardcover. Pages, covers and chapters come from book.json (made by build.py).
// Units are inches. x runs across the spread, y up the page, z up from the table.
// layout 'pages': each picture is one page. layout 'spreads': each picture is one open spread, split at the fold.
(async () => {
const $ = id => document.getElementById(id), PI = Math.PI;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = .13, H = 8;                         // board thickness, page height
const NX = 48, NY = 8;                        // page mesh
let BOOK;
let asLoaded = '';
try { asLoaded = await (await fetch('book.json', { cache: 'no-cache' })).text(); BOOK = JSON.parse(asLoaded); } catch (e) { $('wait').textContent = 'The book could not load. Reload the page to try again.'; throw e; }
const SPLIT = BOOK.layout === 'spreads', W = SPLIT ? 7 : 14;
const P = SPLIT ? [null, ...BOOK.pages.flatMap(p => [p, p])] : BOOK.pages;
const N = Math.ceil(P.length / 2), LAST = N + 2;                         // leaves, last place
const K = SPLIT || !BOOK.versions ? 1 : 3;                                // books on the table. book.json versions: { 52: [B, C] } are other pictures for page 52, seen beside the one in pages, which is A
const SC = K === 1 && !SPLIT && BOOK.scene || null;                         // the book lies on a desk. book.json scene: see the desk below
const T = 1.08, S = T + C + .03, OFF = S + C, GX = .04; // block thickness, spine, spine offset, gap at the hinge. Closed, the book is 1 inch thick: S + C

// ---------- scene
const canvas = $('c'), INPAGE = new URLSearchParams(location.search).get('in') === 'page'; let ZONE = 0, BAR = 62, FOOT = 0, GONE = 0, INROW = false, STACK = 0, LEDGE = 1e9; let SH = 0, EX = 0, BH = 0, wasDeep = false;   // ?in=page: the book stands in a frame on a web page. BAR: the row of controls under the book
if (INPAGE) document.documentElement.classList.add('inpage');
const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
gl.shadowMap.enabled = true; gl.shadowMap.autoUpdate = false; gl.autoClear = false; gl.setClearColor(0, 0); gl.shadowMap.type = THREE.VSMShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(9, 1, 8, 400), book = new THREE.Group();
scene.add(book);
const deskS = new THREE.Scene(), brassS = new THREE.Scene(), dcam = new THREE.PerspectiveCamera(9, 1, 1, 400);   // the desk and the brass have an eye of their own, which rests while the book comes closer
scene.add(new THREE.AmbientLight(0xffffff, 2.15));
const sun = new THREE.DirectionalLight(0xffffff, 1.12);
sun.position.set(-5, 6.5, 32)   /* nearly overhead: short shadows that stay beside the book */; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 17, bottom: -17, near: 5, far: 70 });
sun.shadow.radius = 9; sun.shadow.blurSamples = 16; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
scene.add(sun);
const table = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.ShadowMaterial({ opacity: .4, color: 0x2a160a }));
table.receiveShadow = true; scene.add(table);

// ---------- the desk: a picture seen from straight above, and things that lie on it and move aside when the book opens
// book.json scene: { name, desk: { src, w: inches, x, y }, things: [{ src, w, at: [x, y, turn in degrees], open: [x, y, turn], z }] }
let BAN = 0;                                                             // height of the banner across the top, in px
const things = [], garden = []; let wood = null, apart = 0;
function garnish() {                                                     // lays the desk picture over the whole window, whatever the eye of the desk does
  if (!wood) return; const ban = INPAGE ? BAN * smooth(clamp(apart * 5)) : BAN; const u = 2 * Math.tan(dcam.fov * PI / 360) * dcam.position.distanceTo(deskAt) / ch, x = deskAt.x, y = deskAt.y - (vh / 2 + 8 - ch / 2) * u, r = wood.userData.r, w = Math.max(vw, vh / r) * 1.012, h = w * r, spare = (h - vh) / 2, more = Math.max(1, (vh + EX + 6) / (h * mix(1, 1.14, apart)));
  wood.position.set(x, y - (EX + 6) / 2 * u, -.03); { const e = mix(1, 1.14, apart); wood.scale.set(w * u * e * more, h * u * e * more, 1); }
  const upright1 = vh > vw, edge = (yy, zz) => { v3.set(0, yy, zz).project(cam); return (1 - v3.y) / 2 * vh + SH; }, top = Math.min(edge(H / 2 + OV, C + T), edge(H / 2 + OV, 0)), low = Math.max(edge(-H / 2 - OV, 0), edge(-H / 2 - OV, C + T)) + 14, bookR = (v3.set(W / 2 + OV, H / 2, C + T).project(cam).x + 1) / 2 * vw + 6;   // the blossoms grow smaller where they would reach under the book
  for (const m of garden) { const g = m.userData, [fx, fy] = upright1 && g.up || g.rest, s = upright1 && g.up ? g.up2 : g, fit = s.whole ? mix(1, clamp(((s.side === 'up' ? top : vh + EX - low) - 22) / (g.size[0] * Math.min(w, vw * 1.55, (BH && !INPAGE || ban ? (vh - BH) * 1.95 : vh * 2.3)) * .86), .72, 1), apart) : 1, gw0 = fit * g.size[0] * Math.min(w, vw * 1.55, (BH && !INPAGE || ban ? (vh - BH) * 1.95 : vh * 2.3)) * 1, gh0 = gw0 * g.size[1], gap = (s.gap || 0) * (upright1 ? vw : vw) + vw * .006, [X, Y] = clearOf(fx * vw, ban + fy * (vh - ban - FOOT), gw0 * (.5 - m.userData.air), gh0 * (.5 - m.userData.air), u); let gw = gw0, gh = gh0;
    const rr = gh * .43 + 8;
    const room = s.whole && vh < 480 && s.side === 'down' && !EX ? 0 : s.whole ? clamp(((s.side === 'up' ? top : vh + EX - low) + 10 - 2 * rr) / (gh * .12) + 1) : 1;
    const q = lifted.r, over = q && lifted.k > 0 && X + gw / 2 > q[0] && (apart > .5 ? s.open * vw : X) - gw / 2 < q[0] + q[2]; let Y1 = s.whole ? clamp(Y, ban + rr, vh - FOOT - rr) : g.corner ? ban + gh / 2 - 3 : /^candle/.test(g.n) && Y < vh / 2 ? Math.max(Y, BAN + rr) : Y, ox = s.open * vw; let oy = s.side === 'up' ? Math.min(Y, top - gap - gh / 2) : s.side === 'down' ? (g.n === 'tea' && EX ? (vw < 700 || vh <= 480 ? vh + 14 + gh / 2 : Math.max(Y, low + vh * .035 + gh / 2)) : Math.max(Y, low + gap + gh / 2) + (vh < 480 && !EX ? gh : 0)) : Y; if (s.whole) { oy = s.side === 'up' ? clamp(top - gap - rr, rr, Math.max(rr, Y)) : Math.max(Math.min(vh + EX - rr, Math.max(Y, EX && (vw < 700 || vh <= 480) ? vh + 14 + rr : low + (EX ? vh * .035 : 0) + rr)), rr); ox = mix(X < vw / 2 ? -gw * .6 : vw + gw * .6, ox, smooth(room)); if (over) ox = mix(ox, X < vw / 2 ? -gw * .6 : vw + gw * .6, smooth(lifted.k)); } else if (over) oy = mix(oy, s.side === 'up' ? Math.min(oy, q[1] + SH - 5 - gh / 2) : Math.max(oy, q[1] + SH + q[3] + 8 + gh / 2), smooth(lifted.k)); if (g.corner) { const k = clamp((top + gh * .1 - ban) / (gh * .94), .52, 1); gw = mix(gw, gw * k, apart); gh = mix(gh, gh * k, apart); ox = vw - gw / 2 + 3 + gw * .09; oy = Math.min(ban + gh / 2 + (ROOM ? 9 : -3), top - gap - gh * .32); } let px = mix(g.corner ? vw - gw / 2 + 3 : X, ox, apart) - vw / 2; if (ZONE && s.side === 'down' && !g.corner && !(EX && oy - gh / 2 > vh)) { const e = ZONE + 12 + gw / 2 - Math.abs(px), d = smooth(DEEP()); if (e > 0) px += (px < 0 ? -1 : 1) * d * (ZONE + 12 + gw * .5 > vw / 2 + gw * .22 ? vw / 2 + gw * .6 - Math.abs(px) : e); } const py = mix(Y1, oy, apart) - vh / 2; if (INPAGE && !apart) (self.shutThings ||= {})[g.n] = [px + vw / 2, py + vh / 2, gw]; m.visible = py - gh / 2 < vh / 2 + EX && py + gh / 2 > -vh / 2; m.position.set(x + px * u, y - py * u, -.02); m.scale.set(gw * u, gh * u, 1); if (m.mirror) { m.mirror.visible = m.visible; m.mirror.position.set(x + px * u, y - (py + gh * .6) * u, -.025); m.mirror.scale.set(gw * .94 * u, gh * .86 * u, 1); } }
  if (sheen) { const at = (X, Y, Z) => { v3.set(X, Y, Z).project(cam); return [(v3.x + 1) / 2 * vw, (1 - v3.y) / 2 * vh]; }, s = W / 2 + OV, e = W + OV, yy = -H / 2 - OV, l = mix(at(-s, yy, 0)[0], at(-e, yy, 0)[0], apart), r = mix(at(s, yy, 0)[0], at(e, yy, 0)[0], apart), b0 = at(0, yy, 0)[1] + SH, th = Math.max(8, (b0 - SH - at(0, yy, S + C)[1]) * 1.25);
    const lid = apart > .5 && turn && Math.min(turn.a, turn.b) < 1 ? clamp(((turn.a < turn.b ? turn.t : 1 - turn.t) - .85) * 7) : 1, still = lid * clamp(1 - nearK * 8); sheen.material.opacity = .2 * still * Math.abs(2 * apart - 1) ** 6; sheen.position.set(x + ((l + r) / 2 - vw / 2) * u, y - (b0 + th / 2 - 1 - vh / 2) * u, -.022); sheen.scale.set((r - l) * .995 * u, th * u, 1); }
}
const clearOf = (X, Y, a, b, u) => {                                     // at rest: beside the closed book, never under it
  const q = (2 * Math.tan(dcam.fov * PI / 360) * shots.front.pos.distanceTo(shots.front.target)) / ch, hx = (W / 2 + OV + .1) / q, cx = vw / 2, cy = vh / 2 + 8 - (vh - uh) / 2 - (0 - shots.front.target.y) / q, hy = (H / 2 + OV) * .9 / q, dx = hx + a + 8 - Math.abs(X - cx), dy = hy + b + 8 - Math.abs(Y - cy);
  return dx <= 0 || dy <= 0 ? [X, Y] : dx < dy ? [X + (X < cx ? -dx : dx), Y] : [X, Y + (Y < cy ? -dy : dy)]; };
const mirrorOf = img => {                                                // small, upside down and fading: a blur every browser can draw
  const c = document.createElement('canvas'); c.width = c.height = 40; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(img, 0, 0, 40, 40); q.globalCompositeOperation = 'destination-in'; const g = q.createLinearGradient(0, 0, 0, 40); g.addColorStop(0, '#000'); g.addColorStop(.45, 'rgba(0,0,0,.55)'); g.addColorStop(.95, 'rgba(0,0,0,0)'); q.fillStyle = g; q.fillRect(0, 0, 40, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: .34, blending: THREE.AdditiveBlending })); };
const sheen = SC ? (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const q = c.getContext('2d'), g = q.createLinearGradient(0, 0, 0, 64); [[0, 'rgba(70,30,38,.9)'], [.14, 'rgba(70,30,38,.9)'], [.24, 'rgba(226,208,178,.9)'], [.5, 'rgba(206,184,150,.5)'], [.72, 'rgba(120,80,60,.2)'], [1, 'rgba(60,30,20,0)']].forEach(s => g.addColorStop(...s)); q.fillStyle = g; q.fillRect(0, 0, 128, 64); q.globalCompositeOperation = 'destination-in'; const e = q.createLinearGradient(0, 0, 128, 0); [[0, 'rgba(0,0,0,0)'], [.03, '#000'], [.97, '#000'], [1, 'rgba(0,0,0,0)']].forEach(s => e.addColorStop(...s)); q.fillStyle = e; q.fillRect(0, 0, 128, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.renderOrder = .7; deskS.add(m); return m; })() : null;
const deskAt = new THREE.Vector3();
// ---------- the seat at the desk: one photograph, taken apart. The room stands on a wall at the far edge of the table, the table lies flat, the things stand on it, the book is the real one.
// At rest the eye sits where the camera sat, so everything falls into its place in the photograph; as the book opens the eye rises until it looks straight down
let ROOM = null, RISE = 1; const overS = new THREE.Scene(), roomS = new THREE.Scene(), stillS = new THREE.Scene(), flatCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
async function settle0() {
  const A = SC.seat; if (!A || K > 1 || !wood) return; const load = async s => { const t = new THREE.Texture(await createImageBitmap(await (await fetch(s)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none' })); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const make = async a => { const [plate, photo, ...pics] = await Promise.all([load(a.plate), a.photo ? load(a.photo) : null, ...a.things.map(t => load(t.src))]);
    const c = Math.cos(a.pitch), s = Math.sin(a.pitch), C0 = new THREE.Vector3(...a.cam), F = new THREE.Vector3(0, c, -s), U = new THREE.Vector3(0, s, c), ray = (x, y) => new THREE.Vector3((x - a.cx) / a.f, 0, 0).add(F).addScaledVector(U, -(y - a.cy) / a.f), down = (x, y) => { const r = ray(x, y); return C0.clone().addScaledVector(r, -C0.z / r.z); };
    const far = down(a.cx, a.edge).y, wt = wood.material.map.clone(); wt.wrapS = wt.wrapT = THREE.MirroredRepeatWrapping; wt.needsUpdate = true;
    const uni = { plate: { value: plate }, wood: { value: wt }, C0: { value: C0 }, F: { value: F }, U: { value: U }, L: { value: new THREE.Vector4(a.f / a.w, a.f / a.h, a.cx / a.w, a.cy / a.h) }, at: { value: new THREE.Vector4(0, 0, 1, 1) }, k: { value: 0 }, dark: { value: 1 } };
    const mat = flat => new THREE.ShaderMaterial({ uniforms: uni, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform sampler2D plate, wood; uniform vec3 C0, F, U; uniform vec4 L, at; uniform float k, dark; void main() { vec3 d = p - C0; float z = dot(d, F); vec2 q = vec2(L.z + L.x * d.x / z, 1. - L.w + L.y * dot(d, U) / z); vec4 c = texture2D(plate, ${flat ? 'clamp(q, .001, .999)' : '1. - abs(1. - mod(q, 2.))'}); ${flat ? 'vec3 w = texture2D(wood, (p.xy - at.xy) / at.zw + .5).rgb * mix(1.45, 1., k); float s = max(-q.x, q.x - 1.), e = smoothstep(0., .09, q.y) * (1. - smoothstep(0., .1, s)) * step(0., z) * (1. - smoothstep(.12, .8, k)); c.rgb = mix(w, c.rgb, e);' : 'c.rgb *= dark;'} gl_FragColor = vec4(c.rgb, 1.); gl_FragColor = linearToOutputTexel(gl_FragColor); }` });
    const quad = (v, m, o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const h = new THREE.Mesh(g, m); h.frustumCulled = false; h.renderOrder = o; return h; };
    const R = new THREE.Group(); R.add(quad([[-70, far, 0], [70, far, 0], [70, far, 60], [-70, far, 60]], mat(false), 0), quad([[-70, -50, 0], [70, -50, 0], [70, far, 0], [-70, far, 0]], mat(true), 1));
    const tops = garden.map((g, i) => { const t = a.things.find(t => t.n === g.userData.n), box = t?.box || (a.petals || {})[g.userData.n], spot = t ? down(...t.base) : box ? down((box[0] + box[2]) / 2, (box[1] + box[3]) / 2) : null; const m = new THREE.Mesh(g.geometry, g.material.clone()); m.material.depthTest = false; m.renderOrder = 2 + i * .01; m.frustumCulled = false; R.add(m);
      return { g, m, spot, size: spot ? (box[2] - box[0]) / a.f * spot.clone().sub(C0).dot(F) * (t?.wide ?? 1) : 0, petal: /^petal/.test(g.userData.n) }; });
    const stand = a.things.map((t, i) => { const B = down(...t.base), D = B.clone().sub(C0).dot(F), pt = (x, y) => ray(x, y).multiplyScalar(D).add(C0).sub(B), [x0, y0, x1, y1] = t.box, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([pt(x0, y1), pt(x1, y1), pt(x1, y0), pt(x0, y0)].flatMap(v => v.toArray()), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: pics[i], transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); m.position.copy(B); m.renderOrder = 4 + i * .01; m.frustumCulled = false; if (t.over) { m.userData.over = 1; overS.add(m); } else R.add(m); return { m, B, over: !!t.over, top: tops.find(q => q.g.userData.n === t.n) }; });
    let pic = null; if (photo) { pic = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { t: { value: photo }, o: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; uniform sampler2D t; uniform float o; void main() { gl_FragColor = vec4(texture2D(t, q).rgb, o * smoothstep(0., .09, q.y)); gl_FragColor = linearToOutputTexel(gl_FragColor); }' })); stillS.add(pic); }
    roomS.add(R); return { a, C0, F, U, R, uni, tops, stand, pic }; };
  ROOMS.make = make; ROOMS.A = A; await bring(innerWidth < innerHeight * .85);
}
// one picture for wide windows, one for upright ones; each is fetched when it is first needed
const ROOMS = { wide: null, tall: null };
async function bring(tall) { const A = ROOMS.A, k = tall ? 'tall' : 'wide'; if (!A || ROOMS[k] || tall && !A.phone) return; ROOMS[k] = { wait: true }; ROOMS[k] = await ROOMS.make(tall ? { ...A, ...A.phone } : A).catch(e => (console.warn('seat', e), { wait: true })); }
function pickRoom() {
  const tall = vw < vh * .85, r = ROOMS[tall ? 'tall' : 'wide']; if (ROOMS.A && !r && (!tall || ROOMS.A.phone)) bring(tall).then(() => { plan(); draw(); }); ROOM = r && !r.wait ? r : null;
  for (const q of [ROOMS.wide, ROOMS.tall]) if (q && !q.wait) { q.R.visible = q === ROOM; q.stand.forEach(t => { if (t.over) t.m.userData.off = q !== ROOM; }); if (q.pic) q.pic.visible = q === ROOM; }
}
// where the photograph lies in the window: as wide as the window, or higher, with the table running on below it
const clothAt = { f: 200 }, footGap = s => vh <= 480 ? 54 : ROOM.a.h > ROOM.a.w ? Math.min(390 * s, vh * .26) : Math.min(160 * s, vh * .18), seen0 = () => vh <= 480 ? 14 : 30;     // the closed book: gold band and blue fabric begin at the foot of the first screen
function frame0() { const a = ROOM.a, s = Math.max(vw / a.w, (vh - clothAt.f) / a.h), h = a.h * s, low = vh - seen0(); const y = h <= low && a.front * s + footGap(s) <= low ? 0 : Math.min(0, low - footGap(s) - a.front * s); return { s, x: (vw - a.w * s) / 2, y, low: Math.min(y + h, low) }; }
const front0 = () => { const { s, y } = frame0(); return y + (ROOM.a.front || 818) * s; };                 // the front edge of the closed book in the window, before the page is scrolled
const LENS = { f: 1, x: 0, y: 0 };
const lens = () => { const n = cam.near, { f, x, y } = LENS; cam.projectionMatrix.makePerspective(-x / f * n, (vw - x) / f * n, y / f * n, -(vh - y) / f * n, n, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); };
function rise(open) {
  const { a, C0, F, U, uni, tops, stand, pic } = ROOM, L = RISE, lg = (p, q) => Math.exp(mix(Math.log(p), Math.log(q), L)), fr = frame0();
  const f1 = ch / 2 / Math.tan(cam.fov * PI / 360), inv = cam.matrixWorldInverse.copy(cam.matrixWorld).invert(), O1 = new THREE.Vector3(0, 0, 0).applyMatrix4(inv), d1 = -O1.z, px1 = vw / 2, py1 = ch / 2 - 8 - SH, t1 = Math.asin(clamp(-new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld).z, -1, 1));
  const v = C0.clone().negate(), d0 = v.dot(F), f0 = a.f * fr.s, px0 = fr.x + a.cx * fr.s, py0 = fr.y + a.cy * fr.s - SH;
  const th = mix(a.pitch, t1, L), f = lg(f0, f1), q = lg(f0 / d0, f1 / d1), D = f / q, px = mix(px0, px1, L), py = mix(py0, py1, L), sx = mix(px0 + f0 * v.x / d0, px1 + f1 * O1.x / d1, L), sy = mix(py0 - f0 * v.dot(U) / d0, py1 - f1 * O1.y / d1, L);
  const fw = new THREE.Vector3(0, Math.cos(th), -Math.sin(th)), up = new THREE.Vector3(0, Math.sin(th), Math.cos(th)), X = (sx - px) * D / f, Y = -(sy - py) * D / f;
  cam.position.set(0, 0, 0).addScaledVector(fw, -D).addScaledVector(up, -Y); cam.position.x -= X; cam.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), up, fw.clone().negate())); cam.updateMatrixWorld(); LENS.f = f; LENS.x = px; LENS.y = py;
  uni.k.value = L; uni.dark.value = 1; uni.at.value.set(wood.position.x, wood.position.y, wood.scale.x, wood.scale.y);
  const M = smooth(clamp((L - .04) / .96)), deg = th * 180 / PI;
  for (const t of tops) { const { g, m, spot } = t, k = t.petal ? smooth((L - .1) / .35) : smooth((deg - a.turn[0]) / a.turn[1]); if (!spot) { m.visible = false; continue; } const s0 = t.size, s1 = g.scale.x; m.visible = g.visible && k > .01; t.grow = mix(s0, s1, M) / s0; m.position.set(mix(spot.x, g.position.x, M), mix(spot.y, g.position.y, M), .02); m.scale.set(s0 * t.grow, s0 * t.grow * g.scale.y / g.scale.x, 1); m.material.opacity = k; if (g.userData.corner) { const x = m.position.x + m.scale.x / 2, d = new THREE.Vector3(x, m.position.y, 0).sub(cam.position), z = d.dot(fw), sx = px + f * d.x / z, e = ROOM.a.things === SC.seat.things ? k : 1; if (sx < vw + 2) m.position.x += (vw + 2 - sx) * z / f * e; } t.dx = m.position.x - spot.x; t.dy = m.position.y - spot.y; }
  for (const s of stand) { const k = s.top?.petal ? 1 - smooth((L - .2) / .3) : 1 - smooth((deg - a.turn[2]) / a.turn[3]); s.m.visible = k > .01; s.m.material.opacity = k; if (s.top) { s.m.position.set(s.B.x + s.top.dx, s.B.y + s.top.dy, 0); s.m.scale.setScalar(s.top.grow); } }
  if (pic) { pic.material.uniforms.o.value = (1 - smooth(L / .05)) * (1 - smooth(open / .05)); pic.visible = pic.material.uniforms.o.value > .004; pic.position.set(fr.x + a.w * fr.s / 2, vh - (fr.y - SH + a.h * fr.s / 2), 0); pic.scale.set(a.w * fr.s, a.h * fr.s, 1); }
}
function still() { if (!ROOM.pic?.visible) return; flatCam.right = vw; flatCam.top = vh; flatCam.updateProjectionMatrix(); gl.clearDepth(); gl.render(stillS, flatCam); }
function over() { let n = 0; for (const m of overS.children) { if (m.userData.off) m.visible = false; if (m.visible) n++; } if (n) { gl.clearDepth(); gl.render(overS, cam); } }   // a thing that stands in front of the book

async function furnish() {
  const load = async src => { const t = new THREE.Texture(await createImageBitmap(await (await fetch(src)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none' })); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const tallNow = innerWidth < innerHeight * .85, small = tallNow && (innerWidth < 700 || !!SC.desk.tablet), own = t => (small && t.phone ? { ...t, ...t.phone, ...(innerWidth >= 700 && t.tablet) } : t); if (SC.sun) sun.position.set(...SC.sun);
  const d = own(SC.desk), list = (SC.things || []).map(own), all = await Promise.allSettled([load(d.src), ...list.map(t => load(t.src))]), tex = all.map(a => a.value);
  if (tex[0]) { wood = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex[0], depthWrite: false })); wood.userData = { r: tex[0].image.height / tex[0].image.width }; deskS.add(wood); }
  if (!d.still) (await Promise.allSettled((d.groups || []).map(g => load(g.src)))).forEach((r, n) => { if (!r.value) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: r.value, transparent: true, depthWrite: false })); m.renderOrder = n + 1; deskS.add(m); m.userData = { air: .07, ...d.groups[n] }; const up2 = !small && d.tall?.find(q => q.n === d.groups[n].n); if (up2) Object.assign(m.userData, { up: up2.rest, up2 }); garden.push(m); if (!m.userData.corner && !/^petal/.test(m.userData.n)) { m.mirror = mirrorOf(r.value.image); m.mirror.renderOrder = .5; deskS.add(m.mirror); } });
  if (SC.arrows) await gold();
  list.forEach((t, i) => { const x = tex[i + 1]; if (!x) return; const g = new THREE.PlaneGeometry(t.w, t.w * x.image.height / x.image.width);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: x, transparent: true, alphaTest: .35, side: THREE.DoubleSide })); m.castShadow = t.shadow !== false; scene.add(m); things.push({ ...t, m }); });
}
// ---------- gold on the desk: a bar "Open" under the closed book, which becomes two arrows when the book opens
const brass = {}; let calmed = 0, restAt = 0;
async function gold() {
  await document.fonts?.load('500 90px Jost').catch(() => 0);
  const plate = (w, h, path, extra) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), m = g.createLinearGradient(0, 0, w * .25, h); [[0, '#fff0c2'], [.22, '#e9c376'], [.5, '#b9822f'], [.72, '#e2b767'], [1, '#9a6a22']].forEach(a => m.addColorStop(...a));
    path(g); g.fillStyle = m; g.fill(); g.save(); g.clip(); path(g); g.lineWidth = 9; g.strokeStyle = '#fff3cfb0'; g.translate(1.5, 2.5); g.stroke(); g.translate(-4, -6); g.strokeStyle = '#6b430f80'; g.lineWidth = 5; g.stroke(); g.restore(); extra?.(g);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const arrowPath = g => { g.beginPath(); const q = [[14, 86], [330, 86], [292, 40], [306, 22], [392, 90], [392, 110], [306, 178], [292, 160], [330, 114], [14, 114]]; q.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](...a)); g.closePath(); };
  const lay = (tex, w, hh, name) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .3, side: THREE.DoubleSide })); m.position.z = .16; m.visible = false; brassS.add(m); brass[name] = m; m.w = w; m.h = hh;
    const im = tex.image, c = document.createElement('canvas'), q = 40; c.width = im.width + 2 * q; c.height = im.height + 2 * q; const x = c.getContext('2d'); x.shadowColor = '#140702'; x.shadowBlur = 20; x.shadowOffsetX = 5000; if (SC.brass) { x.translate(0, c.height); x.scale(1, -1); } x.drawImage(im, q - 5000, q);
    const st = new THREE.CanvasTexture(c); m.sh = new THREE.Mesh(new THREE.PlaneGeometry(w * c.width / im.width, hh * c.height / im.height), new THREE.MeshBasicMaterial({ map: st, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false })); m.sh.renderOrder = -1; m.sh.visible = false; brassS.add(m.sh); };
  if (SC.brass) { const pic = async s => { const t = new THREE.Texture(await createImageBitmap(await (await fetch(s)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none' })); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }; const [a, o] = await Promise.all([pic(SC.brass.arrow), pic(SC.brass.open)]); lay(o, 4.5, 1.62, 'open'); lay(a, 2.6, 1.28, 'next'); lay(a, 2.6, 1.28, 'prev'); brass.prev.scale.x = -1; return; }
  lay(plate(640, 150, g => { g.beginPath(); g.roundRect(8, 8, 624, 134, 30); }, g => { g.font = '500 78px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '16px'; g.fillStyle = '#fff2cc'; g.fillText('OPEN', 329, 81.5); g.fillStyle = '#3f2408'; g.fillText('OPEN', 328, 79); }), 4.5, 1.055, 'open');
  const a = plate(406, 200, arrowPath); lay(a, 2.6, 1.28, 'next'); lay(a, 2.6, 1.28, 'prev'); brass.prev.scale.x = -1;
}
// where they lie: just below the book, in the part of the desk that is in view. They step aside while the view moves
const DEEP = () => Math.max(nearK, clamp((zoom - 1) * 5)) * (cur > 0 && cur < LAST || turn ? 1 : 0);
function brassy() {
  if (!brass.next) return; const closed = cur === 0 && want === 0 && !turn, opening = turn && turn.a === 0, ending = turn && turn.b === LAST;
  const half = Math.tan(dcam.fov * PI / 360) * dcam.position.z, hw = half * dcam.aspect, x = dcam.position.x, unit = 2 * hw / vw, w = clamp(unit * 118, 1.3, 3.4), low = -H / 2 - OV, drop = SC.brass ? clamp((half - (BAN && vh > 480 ? deskAt.y : 0) + low - (BAR + 8) * unit - w * .5) * .72, .45, 1.35) : .45, y = low - drop - w * .245, reach = opening || closed ? 4 : Math.min(hw * .5, 7.2);
  v3.set(x, y - w * .26, 0).project(dcam); const ok = (1 - v3.y) / 2 * vh + SH < vh - BAR + 2, e = opening ? smooth(clamp(turn.t * 1.6 - .5)) : 1;
  const deep = INROW || STACK ? smooth(DEEP()) : 0, row = deskAt.y - ((vh - FOOT - (INROW ? 33 : STACK)) - (uh / 2 - 8)) * unit, reach2 = INROW && deep ? ($('bar').offsetWidth / 2 + 22) * unit + w / 2 : reach; const set = (m, on, px, k, wide, flip = 1) => { m.visible = m.sh.visible = on && k > .02; m.position.x = px; m.position.y = m === brass.open ? y : mix(y, row, deep); m.scale.set(wide / m.w * flip, wide / m.w, 1); m.material.opacity = k; m.material.alphaTest = Math.min(.3, k * .3); };
  { const q = ZONE; ZONE = deep * (reach2 + w / 2) / unit; if (Math.abs(q - ZONE) > 1) draw(); } const shade = m => { const s = Math.abs(m.scale.x); m.sh.position.set(m.position.x + .05 * s, m.position.y - .09 * s, .1); m.sh.scale.copy(m.scale); m.sh.material.opacity = .62 * m.material.opacity; };
  const bar = opening ? 1 - smooth(clamp(turn.t * 3)) : closed ? 1 : 0; set(brass.open, bar > 0 && ok, x, bar, unit * (vw < 700 || vh > vw ? 96 : Math.max(72, vw * .0556))); if (brass.open.visible) { brass.open.position.y = low - .55 - brass.open.scale.x * brass.open.h / 2; if (ROOM) brass.open.position.y = deskAt.y - (front0() - (uh / 2 - 8)) * unit - unit * 22 - brass.open.scale.x * brass.open.h / 2; }
  const on = !closed && ok; set(brass.next, on && (ending ? want < LAST || turn.t < .5 : want < LAST), x + mix(.9, mix(reach, reach2, deep), e), e, w); set(brass.prev, on, x - mix(.9, mix(reach, reach2, deep), e), e, w, -1);
  Object.values(brass).forEach(m => m.sh && shade(m)); document.documentElement.classList.toggle('brass', ok);
  for (const [id, m] of [['openBar', brass.open], ['goNext', brass.next], ['goPrev', brass.prev]]) { const b = $(id); b.hidden = !m.visible || !!opening; if (b.hidden) continue;
    const ww = Math.abs(m.scale.x) * m.w / 2, hh = Math.max(m.scale.y * m.h / 2, unit * 22); v3.set(m.position.x - ww, m.position.y + hh, .16).project(dcam); const l = (v3.x + 1) / 2 * vw, t = (1 - v3.y) / 2 * vh; v3.set(m.position.x + ww, m.position.y - hh, .16).project(dcam);
    b.style.cssText = `left:${l}px;top:${t}px;width:${(v3.x + 1) / 2 * vw - l}px;height:${(1 - v3.y) / 2 * vh - t}px`; }
}
function aside(k) { const e = smooth(k); for (const t of things) { const a = t.at, b = t.open || a; t.m.position.set(mix(a[0], b[0], e), mix(a[1], b[1], e), t.z ?? 1.35); t.m.rotation.z = mix(a[2] || 0, b[2] || 0, e) * PI / 180; } }

// ---------- pictures: fetched when near, dropped when far
const cache = new Map();
function pic(name) {
  if (!name) return Promise.resolve(null);
  let e = cache.get(name);
  if (!e) {
    e = {};
    e.ready = fetch(name).then(r => { if (!r.ok) throw Error(r.status); return r.blob(); }).then(b => createImageBitmap(b)).then(img => {
      const t = new THREE.Texture(img);
      t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      t.needsUpdate = true; gl.initTexture(t); e.tex = t; return t;
    }).catch(() => { cache.delete(name); return null; });
    cache.set(name, e);
  }
  e.used = performance.now();
  return e.ready;
}
function tidy(keep) {
  if (cache.size < 18 * K) return;
  for (const [k, e] of [...cache].sort((a, b) => a[1].used - b[1].used)) {
    if (cache.size < 14 * K) break;
    if (!keep.has(k) && e.tex) { e.tex.dispose(); e.tex.image.close?.(); cache.delete(k); }
  }
}

// ---------- the shape of an open book
// Distance from the gutter for each column of the mesh, closer together near the gutter.
const D = Array.from({ length: NX + 1 }, (_, i) => W * (i / NX) ** 1.7);
const gutterX = f => mix(GX - C / 2, C / 2 - GX - OFF, f), heapOf = (side, f) => Math.max(.04, T * (side > 0 ? 1 - f : f)), gutterZ = f => C + Math.max(heapOf(1, f), heapOf(-1, f));   // each stack is as thick as its leaves
let LEAF = 0; const RUN = 2.7, FALL = (() => { const w = D.map((x, i) => { if (!i) return 0; const d = (D[i] + D[i - 1]) / 2 / RUN; return d >= 1 ? 0 : Math.min(1, d / .22) ** 2 * (3 - 2 * Math.min(1, d / .22)) * (() => { const q = clamp((1 - d) / .5); return q * q * (3 - 2 * q); })(); }); const s = w.reduce((a, v, i) => a + (i ? v * (D[i] - D[i - 1]) : 0), 0); return w.map(v => v / s); })();
const slope = (side, f, i) => -Math.asin(clamp(FALL[i] * (gutterZ(f) - C - heapOf(side, f)), 0, .9));                                                   // no rise and no dip at the fold
// One page surface. e is how far it has turned: 0 lies on the right, 1 lies on the left.
function surface(pos, f, e, lift) {
  let k = 0;
  const turning = e > 0 && e < 1;
  for (let j = 0; j <= NY; j++) {
    const v = j / NY, y = H / 2 - H * v;
    const t = turning ? clamp(e + .05 * Math.sin(PI * e) * (v - .5) * 2) : e;   // the lower corner leads
    const E = smooth(t) * .5 + t * .5, curl = .15 * Math.sin(2 * PI * t);
    let x = gutterX(f), z = gutterZ(f);
    for (let i = 0; i <= NX; i++) {
      if (i) {
        const d = (D[i] + D[i - 1]) / 2, ds = D[i] - D[i - 1];
        const q = clamp(E + curl * (d / W - .3));
        const a = mix(e < 1 ? slope(1, f, i) : 0, e > 0 ? PI - slope(-1, f, i) : PI, q);
        x += Math.cos(a) * ds; z += Math.sin(a) * ds;
      }
      pos[k++] = x; pos[k++] = y; pos[k++] = z + lift * Math.min(1, D[i] / .6);   // every page starts from the same line in the fold
    }
  }
}
function sheetGeo(mirror) {
  const g = new THREE.BufferGeometry(), n = (NX + 1) * (NY + 1), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), ix = [];
  for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) {
    uv[2 * k] = SPLIT ? .5 + (mirror ? -.5 : .5) * D[i] / W : mirror ? 1 - D[i] / W : D[i] / W; uv[2 * k + 1] = j / NY;
    col.fill(1, 3 * k, 3 * k + 3);                                              // no shade in the fold
    if (i < NX && j < NY) { const a = k, b = k + 1, c = k + NX + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(ix); return g;
}
const paper = side => new THREE.MeshPhongMaterial({ side, vertexColors: true, specular: 0, shininess: 1 });
function sheet(mirror, side) {
  const m = new THREE.Mesh(sheetGeo(mirror), paper(side));
  m.receiveShadow = true; m.frustumCulled = false; book.add(m); return m;
}
const right = sheet(false, THREE.FrontSide), left = sheet(true, THREE.BackSide);
const face = sheet(false, THREE.FrontSide), back = sheet(true, THREE.BackSide);
// Nothing light may show through the fold: a dark thread behind it, and the resting pages a little behind the turning one.
const seam = new THREE.Mesh(new THREE.PlaneGeometry(.012, H * .998), new THREE.MeshBasicMaterial({ color: 0x1d1713, side: THREE.DoubleSide })); book.add(seam);
const thread = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, H / 2, 0), new THREE.Vector3(0, -H / 2, 0)]), new THREE.LineBasicMaterial({ color: 0 })); book.add(thread);   // the middle of the book: one pixel, black
for (const m of [right, left]) Object.assign(m.material, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
right.castShadow = left.castShadow = face.castShadow = true;
face.material.shadowSide = THREE.DoubleSide;
function shape(m, f, e, lift = 0) { surface(m.geometry.attributes.position.array, f, e, lift); m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals(); }
function paint(m, t) { if (m.material.map !== t) { if (!t || !m.material.map) m.material.needsUpdate = true; m.material.map = t; } }

// The stack of leaves under each side: head, tail and fore edge with fine paper lines.
const leaves = (h, top, low) => {                                       // cream paper, seen from the edge
  const c = document.createElement('canvas'); c.width = 1024; c.height = h; const x = c.getContext('2d'); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; x.fillStyle = '#e9dabb'; x.fillRect(0, 0, 1024, h);
  for (let y = 0, n = 0; y < h; n++) { const t = 1.6 + r() * 1.8, a = r(); x.fillStyle = a < .42 ? `rgba(104,72,38,${.16 + r() * .34})` : `rgba(255,248,228,${.15 + r() * .5})`; x.fillRect(0, y, 1024, t); if (n % 16 === 15) { x.fillStyle = `rgba(64,40,18,${.3 + r() * .3})`; x.fillRect(0, y, 1024, 1.8); } for (let i = 0; i < 3; i++) { x.fillStyle = r() < .5 ? `rgba(78,50,24,${r() * .3})` : `rgba(255,250,236,${r() * .4})`; x.fillRect(r() * 1100 - 80, y, 30 + r() * 320, t); } y += t; }
  const g = x.createLinearGradient(0, 0, 0, h); [[0, `rgba(38,20,8,${top})`], [.14, `rgba(38,20,8,${top * .7})`], [.4, `rgba(48,27,12,${top * .26})`], [.6, 'rgba(48,27,12,.06)'], [.86, `rgba(44,24,10,${low * .4})`], [1, `rgba(30,15,6,${low})`]].forEach(q => g.addColorStop(...q)); x.fillStyle = g; x.fillRect(0, 0, 1024, h); return [c, x]; };
const lines = (() => {                                                   // the open book: light from above, darker toward the board
  const [c] = leaves(256, .1, .74), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 16; return t;
})();
function stack() {
  const g = new THREE.BufferGeometry(), n = (NX + 1) * 4 + 4, uv = new Float32Array(n * 2), ix = [];
  for (let e = 0; e < 2; e++) for (let i = 0; i <= NX; i++) {
    const a = e * (NX + 1) * 2 + i * 2; uv.set([D[i] / 7, 1, D[i] / 7, 0], a * 2);
    if (i < NX) ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  const q = (NX + 1) * 4; uv.set([0, 1, 0, 0, 1.2, 1, 1.2, 0], q * 2); ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: lines, color: 0xf4ead8, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; book.add(m); return m;
}
const stackR = stack(), stackL = stack();
function fill(st, page, side, f) {                                       // follows the edges of its top page
  const p = st.geometry.attributes.position, a = p.array, s = page.geometry.attributes.position.array, row = NX + 1;
  const x0 = gutterX(f), base = side > 0 ? Math.min(gutterX(0), x0 + T * (1 - f) * .5) : Math.max(gutterX(1), x0 - T * f * .5);
  const th = heapOf(side, f), sunk = (gutterZ(f) - C - th) / T; let k = 0;
  for (const r of [0, NY]) for (let i = 0; i <= NX; i++) {
    const o = (r * row + i) * 3, bx = mix(mix(x0, base + side * W, D[i] / W), s[o], sunk);
    a.set([s[o], s[o + 1] * .999, s[o + 2] - .012, bx, s[o + 1] * .999, Math.max(C, s[o + 2] - th)], k); k += 6;
  }
  for (const r of [0, NY]) { const o = (r * row + NX) * 3; a.set([s[o], s[o + 1], s[o + 2] - .012, mix(base + side * W, s[o], sunk), s[o + 1], C], k); k += 6; }
  p.needsUpdate = true; st.geometry.computeVertexNormals();
}

// ---------- the case: two boards and a spine
const OV = .17;                                                          // boards reach past the pages
const cloth = c => new THREE.MeshPhongMaterial({ polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4, color: c, specular: 0x1a1a1a, shininess: 40 });
function setUV(g, i, crop) {                                             // face i of a box, picture not flipped
  const u = g.attributes.uv; for (let k = i * 4; k < i * 4 + 4; k++) u.setXY(k, mix(crop, 1 - crop, u.getX(k)), 1 - u.getY(k));
}
let frontB, backB, spineB, hinge; const flaps = [];
const JK = .014, FLAP = 3.6;                                             // the paper jacket: thickness, and how far it folds in
function makeCase(art) {
  const inner = cloth(BOOK.endpaper), edge = cloth(BOOK.cloth), len = W + OV + C, tall = H + 2 * OV; hinge = cloth(BOOK.cloth);
  const paperOf = (map, color = 0xffffff) => new THREE.MeshPhongMaterial({ map, color, specular: 0x080808, shininess: 30 });
  const flap = Object.assign(paperOf(null, BOOK.flap || '#6a4c37'), { polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 8 }), cut = paperOf(null, SC ? new THREE.Color(BOOK.cloth).multiplyScalar(1.7) : 0xf4eee2);
  const turned = (() => { const c = document.createElement('canvas'); c.width = 8; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); [[0, '#4c4c4c'], [.16, '#b9b9b9'], [.36, '#fff'], [.6, '#d2d2d2'], [.84, '#808080'], [1, '#2c2c2c']].forEach(s => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, 8, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = cloth(new THREE.Color(BOOK.cloth).multiplyScalar(1.5)); m.map = t; return m; })();
  const piece = (to, w, d, x, z, faces) => {                             // a piece of the jacket lying on a board
    const g = new THREE.BoxGeometry(w, tall - .012, d); g.translate(x, 0, z);
    const m = new THREE.Mesh(g, faces); m.castShadow = m.receiveShadow = true; to.add(m); return g;
  };
  const board = (i, tex) => {                                            // a cloth board, the jacket on its outer side, round the fore edge and folded in
    const g = new THREE.BoxGeometry(len, tall, C); g.translate(len / 2 - C / 2, 0, 0); const out = i === 4 ? 1 : -1, x1 = len - C / 2;
    const m = new THREE.Mesh(g, [edge, hinge, SC ? turned : edge, SC ? turned : edge, i === 4 ? edge : inner, i === 5 ? edge : inner]);
    m.castShadow = m.receiveShadow = true; book.add(m);
    const pict = paperOf(tex), side = [cut, cut, cut, cut, cut, cut]; side[i] = pict;
    setUV(piece(m, len + 2 * JK, JK, len / 2 - C / 2, out * (C + JK) / 2, side), i, .01);
    const e = piece(m, JK, C + 2 * JK, x1 + JK / 2, 0, [pict, cut, cut, cut, pict, pict]), u = e.attributes.uv; for (let k = 0; k < 24; k++) u.setXY(k, i === 4 ? .988 : .012, 1 - u.getY(k));
    piece(m, FLAP, JK, x1 - FLAP / 2, -out * (C + JK) / 2, [flap, flap, cut, cut, flap, flap]); flaps.push(m.children[m.children.length - 1]);
    return m;
  };
  frontB = board(4, art[0]); backB = board(5, art[1]); if (SC) { frontB.add(groove(1), lit(1, len)); backB.add(groove(-1), lit(-1, len)); frontB.add(frontB.ring = ring(-1, len)); backB.add(backB.ring = ring(1, len)); }
  const g = new THREE.BoxGeometry(S - C, tall, C); g.translate(S / 2, 0, 0);
  spineB = new THREE.Mesh(g, [hinge, hinge, edge, edge, edge, inner]); spineB.castShadow = spineB.receiveShadow = true; book.add(spineB);
  setUV(piece(spineB, S + C + 2 * JK, JK, S / 2, (C + JK) / 2, [cut, cut, cut, cut, paperOf(art[2]), cut]), 4, 0);
}
const block = (() => {                                                   // the pages of the closed book, seen from the front
  const [c, x] = leaves(256, .86, .5), g = x.createLinearGradient(0, 0, 1024, 0); [[0, 'rgba(34,18,8,.62)'], [.035, 'rgba(34,18,8,.16)'], [.1, 'rgba(34,18,8,0)'], [.3, 'rgba(255,240,205,.1)'], [.62, 'rgba(34,18,8,.05)'], [1, 'rgba(34,18,8,.34)']].forEach(s => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, 1024, 256);   // the cover's shadow on top, the light from the left
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.BoxGeometry(W, H, S - C - .01), new THREE.MeshBasicMaterial({ map: t })); m.castShadow = true; m.visible = false; if (SC) book.add(m); return m;
})();
const groove = side => {                                                 // the fold of the cover where it opens
  const c = document.createElement('canvas'); c.width = 64; c.height = 1; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 64, 0); [[0, 'rgba(0,0,0,0)'], [.32, 'rgba(10,4,0,.16)'], [.47, 'rgba(10,4,0,.5)'], [.55, 'rgba(10,4,0,.3)'], [.68, 'rgba(255,240,215,.2)'], [.8, 'rgba(255,240,215,.1)'], [1, 'rgba(255,255,255,0)']].forEach(s => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, 64, 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(.46, H + 2 * OV - .02), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.position.set(.5, 0, side * (C / 2 + JK + .004)); if (side < 0) m.rotation.x = PI; return m;
};
const lit = (side, len) => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 592; const x = c.getContext('2d'), U = 1024, V = 592, fill = (g, s) => { s.forEach(q => g.addColorStop(...q)); x.fillStyle = g; x.fillRect(0, 0, U, V); };
  const A = side > 0 ? 0 : U, B = U - A;
  fill(x.createRadialGradient(mix(A, B, .2), V * .1, 0, mix(A, B, .2), V * .1, U * .62), [[0, 'rgba(255,226,186,.15)'], [.45, 'rgba(255,220,176,.055)'], [1, 'rgba(255,220,176,0)']]);
  fill(x.createLinearGradient(mix(A, B, .25), 0, mix(A, B, 1), V), [[0, 'rgba(8,2,0,0)'], [.45, 'rgba(8,2,0,.05)'], [1, 'rgba(8,2,0,.36)']]);
  const e = 15, strip = (x0, y0, x1, y1, s) => { const g = x.createLinearGradient(x0, y0, x1, y1); s.forEach(q => g.addColorStop(...q)); x.fillStyle = g; x.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) || U, Math.abs(y1 - y0) || V); };
  const hi = [[0, 'rgba(255,232,200,.16)'], [.3, 'rgba(255,232,200,.3)'], [1, 'rgba(255,232,200,0)']], lo = [[0, 'rgba(0,0,0,.5)'], [.3, 'rgba(0,0,0,.22)'], [1, 'rgba(0,0,0,0)']];
  strip(0, 0, 0, e, hi); strip(0, V, 0, V - e, lo); strip(B, 0, B + (A < B ? -e : e), 0, lo);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len + 2 * JK, H + 2 * OV - .012), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }));
  m.position.set(len / 2 - C / 2, 0, side * (C / 2 + JK + .003)); if (side < 0) m.rotation.y = PI; return m;
};
const ring = (side, len) => {
  const c = document.createElement('canvas'), tall = H + 2 * OV, k = 512 / len; c.width = 512; c.height = Math.round(tall * k); const x = c.getContext('2d'), a = .06 * k, x0 = (C / 2) * k, w = (W + .02) * k; x.shadowColor = '#000'; for (const [b, q, d] of [[.17, .75, .05], [.06, .85, .01]]) { x.shadowBlur = b * k * 1.3; x.shadowOffsetX = 2000; x.shadowOffsetY = d * k; x.globalAlpha = q; x.fillRect(x0 - 2000, OV * k, w, H * k); } x.globalAlpha = 1; x.shadowColor = 'transparent'; x.clearRect(0, OV * k + a, x0 + w - a, H * k - 2 * a); x.clearRect(0, 0, x0 + .05 * k, c.height);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, tall), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 })); m.position.set(len / 2 - C / 2, 0, side * (C / 2 + .004)); if (side < 0) { m.rotation.y = PI; const u = m.geometry.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, 1 - u.getX(i)); } return m;
};
const lies = (() => {                                                    // the closed book lies on the wood: dark where they touch, then a long soft shadow away from the light
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const x = c.getContext('2d'); x.shadowColor = '#000'; x.fillStyle = '#000'; const w = 704, h = 704 * (H + 2 * OV) / (W + 2 * OV); for (const [b, k, dx, dy] of [[88, .5, 34, 46], [40, .42, 20, 26], [14, .8, 7, 9], [5, .9, 2, 3]]) { x.shadowBlur = b; x.globalAlpha = k; x.shadowOffsetX = 2000 + dx; x.shadowOffsetY = dy; x.fillRect(160 - 2000, (640 - h) / 2, w, h); }
  const k = (W + 2 * OV) / 704, m = new THREE.Mesh(new THREE.PlaneGeometry(1024 * k, 640 * k), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.position.z = .004; m.renderOrder = -2; if (SC) scene.add(m); return m;
})();
const under = (() => {                                                   // the soft shadow of the open book
  const c = document.createElement('canvas'); c.width = 1024; c.height = 400; const x = c.getContext('2d'); x.shadowColor = '#000'; x.shadowOffsetX = 2000; x.fillStyle = '#000'; for (const [b, k] of [[46, .75], [20, .8], [7, .95]]) { x.shadowBlur = b; x.globalAlpha = k; x.fillRect(70 - 2000, 70, 884, 260); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry((2 * W + 2 * OV) * 1024 / 884, (H + 2 * OV) * 400 / 260), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.position.set(.35, -.5, .004); m.visible = false; m.renderOrder = -2; if (SC) scene.add(m); return m;
})();
// a: front cover opened 0..1.  z: back cover closed over the book 0..1.
function poseCase(a, z, f = 0) {
  if (SC) for (const m of flaps) m.visible = false;
  hinge.visible = a < 1 || z > 0;                                        // hidden under the pages, and thin enough to show through
  const put = (m, x, zz, r) => { m.position.set(x, 0, zz); m.rotation.y = -r; };
  spineB.visible = true;
  if (z > 0) {
    const r = PI / 2 * smooth(z / .65), bx = -C / 2 - S, ax = bx + S * Math.cos(r), az = C / 2 + S * Math.sin(r);
    put(frontB, bx, C / 2, PI); put(spineB, ax, az, PI + r); const k = SC ? 1 - smooth(z / .35) : 0; spineB.visible = k < .95; put(backB, mix(ax, gutterX(1) - GX, k), az, PI * smooth(z));
  } else {
    const r = PI / 2 + PI / 2 * smooth((a - .35) / .65);
    put(backB, -C / 2, C / 2, 0); put(spineB, -C / 2, C / 2, r);
    const k = SC ? smooth((a - .45) / .55) : 0; if (k > .8) spineB.visible = false; backB.position.x = mix(-C / 2, gutterX(f) - GX, k); put(frontB, mix(-C / 2 + S * Math.cos(r), gutterX(f) + GX, k), C / 2 + S * Math.sin(r), PI * smooth(a));
  }
}

// ---------- films: a movie that plays on its page. book.json: films: [{ page, at: [left, top, width, height] as parts of the page, src: [parts, played in order, each fading into the next], names: [one for each part], end: { label, url } }]. With end the last picture stays, with that link; without it the film starts over.
const films = SPLIT || K > 1 ? [] : (BOOK.films || []).map(d => ({ page: d.page, at: d.at || [0, 0, 1, 1], src: d.src, names: d.names || [], end: d.end, blobs: [], part: 0, k: 0, g: 0, open: 0, state: 'idle' }));
let sound = false;
// The film starts in its own rectangle and opens until it fills the page. f.g: 0 in the rectangle, 1 the whole page.
const rect = f => f.at.map((v, i) => mix(v, i < 2 ? 0 : 1, smooth(f.g)));
function screenOf(f) {                                                   // the lit surface of the film, laid on the page's own mesh
  const mirror = f.page % 2 === 0, g = sheetGeo(mirror); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(g.attributes.position.array.length), 3));
  const skin = k => Object.assign(paper(mirror ? THREE.BackSide : THREE.FrontSide), { transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -4 * k });
  [f.mesh, f.over] = [1, 2].map(k => { const m = new THREE.Mesh(g, skin(k)); m.receiveShadow = true; m.frustumCulled = false; m.visible = false; book.add(m); return m; });
}
function lay(f, sheet) {                                                 // follow the page, also while it turns; columns and rows outside the film close up to its edge
  const mirror = f.page % 2 === 0, [l, t, w, h] = rect(f), u0 = mirror ? 1 - l - w : l, at = f.mesh.geometry.attributes, v0 = f.reels?.[0].v;
  const wide = (v0?.videoWidth || 16) / (v0?.videoHeight || 9), box = w * W / (h * H), cx = Math.min(1, box / wide), cy = Math.min(1, wide / box);   // fill the rectangle, cut what is over
  let k = 0, n = 0;
  for (let jj = 0; jj <= NY; jj++) for (let ii = 0; ii <= NX; ii++, n++) {
    const u = clamp(D[ii] / W, u0, u0 + w), v = clamp(jj / NY, t, t + h);
    const i = Math.min(NX - 1, Math.floor(NX * u ** (1 / 1.7) + 1e-6)), p = clamp((u * W - D[i]) / (D[i + 1] - D[i])), j = Math.min(NY - 1, Math.floor(v * NY + 1e-6)), q = v * NY - j, s = (j * (NX + 1) + i) * 3, b = s + (NX + 1) * 3;
    for (const key of ['position', 'normal']) { const a = sheet.geometry.attributes[key].array, o = at[key].array; for (let c = 0; c < 3; c++) o[k + c] = mix(mix(a[s + c], a[s + 3 + c], p), mix(a[b + c], a[b + 3 + c], p), q); }
    k += 3; const x = (u - u0) / w; at.uv.setXY(n, .5 + ((mirror ? 1 - x : x) - .5) * cx, .5 + ((v - t) / h - .5) * cy);
  }
  for (const key of ['position', 'normal', 'uv']) at[key].needsUpdate = true;
}
const part = (f, i) => f.blobs[i] ||= fetch(f.src[i]).then(r => { if (!r.ok) throw Error(r.status); return r.blob(); }).then(b => URL.createObjectURL(new Blob([b], { type: 'video/mp4' })));
const here = () => films.find(f => !turn && cur === want && placeOf(f.page) === cur && (!near || side === f.page % 2));
function reel(f) {                                                       // two players, so that the next part is ready when one ends
  f.reels = f.src.slice(0, 2).map(() => {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.loop = f.src.length === 1 && !f.end; v.className = 'reel'; v.setAttribute('aria-hidden', 'true'); document.body.append(v);
    const t = new THREE.VideoTexture(v); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    return { v, t };
  });
}
async function cue(f, r, i) { r.at = -1; r.v.src = await part(f, i); r.at = i; }
const after = f => (f.end && f.part === f.src.length - 1 ? -1 : (f.part + 1) % f.src.length), FADE = 1.2;
function cueNext(f) {
  f.blobs.forEach((b, i) => { if (i !== f.part && i !== after(f)) { b?.then(URL.revokeObjectURL, () => {}); delete f.blobs[i]; } });
  if (f.reels?.[1] && after(f) >= 0) cue(f, f.reels[1], after(f)).catch(() => { delete f.blobs[after(f)]; setTimeout(() => { if (f.reels && f.reels[1].at < 0) cueNext(f); }, 4000); });
}
function blend(f) {                                                      // one part fades into the next, picture and sound
  const [a, b] = f.reels; if (f.end && a.v.ended && after(f) < 0) { f.state = 'ended'; tools(); return; } if (!b) return;
  if (!f.fading && b.at === after(f) && b.v.readyState > 2 && (a.v.ended || a.v.duration - a.v.currentTime < FADE)) { f.fading = true; paint(f.over, b.t); b.v.muted = !sound; b.v.play().catch(() => {}); }
  if (!f.fading) return;
  const x = clamp(b.v.currentTime / (FADE - .1)); f.over.visible = f.mesh.visible; f.over.material.opacity = f.k * smooth(x); a.v.volume = 1 - x; b.v.volume = x;
  if (x === 1) { a.v.pause(); a.v.volume = 1; f.reels.reverse(); f.part = after(f); screenShow(f); f.over.visible = false; f.fading = false; cueNext(f); tools(); }
}
const screenShow = f => paint(f.mesh, f.reels[0].t);
const rest = f => f.reels.forEach(r => r.v.pause());
async function start(f) {
  const [{ v }, o] = f.reels; f.state = 'playing'; f.reels.forEach((r, i) => { r.v.muted = !sound || (i > 0 && !f.fading); });
  try { if (f.fading) o.v.play().catch(() => {}); if (!(f.fading && v.ended)) await v.play(); } catch (e) {
    if (e.name === 'AbortError') return; if (sound) { sound = false; return start(f); }
    f.state = 'waiting';                                                 // this device wants a press first
  }
  if (here() !== f && f.state === 'playing') { rest(f); f.state = 'idle'; }
  f.shown = true; tools(); draw(); roll();
}
async function show(f, asked) {
  if (f.state === 'playing' || f.state === 'loading' || (/waiting|ended/.test(f.state) && !asked)) return;
  if (f.closed && !asked) { f.state = 'waiting'; return tools(); }
  const again = f.end && f.reels?.[0].v.ended && f.part === f.src.length - 1; f.state = 'loading'; tools();
  try {
    if (again) { f.part = 0; await cue(f, f.reels[0], 0); cueNext(f); }
    if (!f.mesh) screenOf(f); if (!f.reels) { reel(f); await cue(f, f.reels[0], f.part); cueNext(f); }
    screenShow(f); if (here() !== f) { f.state = 'idle'; return; }
    if (calm && !asked) { f.state = 'waiting'; f.shown = f.reels[0].v.currentTime > 0; tools(); return; }
    if (!asked && !f.open && f.at[2] < 1) { await new Promise(r => setTimeout(r, 2600)); if (here() !== f) { f.state = 'idle'; return; } if (f.closed) { f.state = 'waiting'; return tools(); } }   // the page first, then the film
    f.closed = false; await start(f); if (f.state === 'playing') { f.open = 1; draw(); }
  } catch { f.blobs = []; f.reels?.forEach(r => { r.v.remove(); r.t.dispose(); }); f.reels = null; f.state = 'waiting'; tools(); }
}
function hush() { for (const f of films) if (f.reels && f.state === 'playing') { rest(f); f.state = 'idle'; } tools(); }
function films_() {                                                      // after every landing: play what is here, fetch what is near, let go of what is far
  const h = here(); for (const f of films) {
    if (f === h) continue; const far = Math.abs(placeOf(f.page) - cur);
    if (f.state === 'playing') { rest(f); f.state = 'idle'; } else if (f.state === 'waiting') f.state = 'idle';
    if (far < 3) part(f, f.part).catch(() => { f.blobs = []; });
    else if (far > 5 && (f.reels || f.blobs.length)) { f.reels?.forEach(r => { r.v.remove(); r.t.dispose(); }); f.blobs.forEach(b => b?.then(URL.revokeObjectURL, () => {})); f.blobs = []; f.reels = null; f.shown = f.fading = false; f.g = f.open = 0; if (f.over) f.over.visible = false; f.k = 0; f.part = 0; f.state = 'idle'; if (f.mesh) f.mesh.visible = false; }
  }
  if (h) show(h); tools();
}
let rolling = false, lastFrame = -1;
function roll() {                                                        // while a film plays and nothing else moves, only the picture is drawn again
  if (rolling) return; rolling = true;
  const tick = () => {
    const f = films.find(f => f.state === 'playing'); if (!f) { rolling = false; return; }
    blend(f); const t = f.reels[0].v.currentTime + f.reels.at(-1).v.currentTime; if (!asked && t !== lastFrame) { lastFrame = t; gl.shadowMap.autoUpdate = false; layers(); gl.shadowMap.autoUpdate = false; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
// ---------- doors: a picture on a page that opens an address. book.json: links: [{ page, at: [left, top, width, height] as parts of the page, label, url }]. page can be 'back', the back cover. url '#page-86' opens a page of this book; an empty url keeps the door closed.
const doorHere = () => (SPLIT || K > 1 ? null : (BOOK.links || []).find(d => d.url && !d.quiet && !turn && cur === want && (d.page === 'back' ? cur === LAST : placeOf(d.page) === cur && (!near || side === d.page % 2))));
const onPage = (d, u, v) => {                                            // where a point of a resting page is on the screen, on the curved paper itself
  if (d.page === 'back') { const len = W + OV + C; v3.set(len * (1 - (u - .01) / .98) - C / 2, (H + 2 * OV) * (.5 - v), -C / 2); backB.localToWorld(v3).project(cam); return [(v3.x + 1) / 2 * vw, (1 - v3.y) / 2 * vh]; }
  const m = d.page % 2 ? right : left, p = m.geometry.attributes.position.array, at = clamp(d.page % 2 ? u : 1 - u) * W; let i = D.findIndex(x => x >= at); if (i < 1) i = 1;
  const k = (at - D[i - 1]) / (D[i] - D[i - 1]), a = (i - 1) * 3, b = i * 3; v3.set(mix(p[a], p[b], k), H / 2 - v * H, mix(p[a + 2], p[b + 2], k)); m.localToWorld(v3).project(cam); return [(v3.x + 1) / 2 * vw, (1 - v3.y) / 2 * vh];
};
function door() {                                                        // its button, under the outer corner of the page
  const d = doorHere(), el = $('door'); el.hidden = !d || !shots; if (el.hidden) return;
  el.textContent = d.label; el.href = d.url; el.target = targetOf(d.url); const outer = d.page === 'back' || d.page % 2, [x, y] = onPage(d, outer ? 1 : 0, 1), w = el.offsetWidth;
  el.style.left = clamp(outer ? x - w : x, 8, vw - w - 8) + 'px'; el.style.top = clamp(y + (nearK < .3 ? 32 : 12), 8, uh - el.offsetHeight - 6) + 'px';
}
const targetOf = u => (u[0] === '#' ? '' : INPAGE ? '_parent' : /^https?:/.test(u) ? '_blank' : '_self');
$('door').onclick = e => { const m = /^#page-(\d+)$/.exec(doorHere()?.url || ''); if (m) { e.preventDefault(); go(placeOf(+m[1])); } };
const votes = K === 1 && !SPLIT && BOOK.ideas?.length && self.Votes ? self.Votes(BOOK.ideas, BOOK.pages, { first: BOOK.first, onChange: () => shots && queueMicrotask(() => { rate(); checks(); }) }) : null;   // votes.js: 1 to 10 for each idea on the pages in view
function rate() {                                                        // its button, under the outer corner of the right page
  if (!votes) return; const el = $('rate'), still = !turn && cur === want; el.style.visibility = still ? '' : 'hidden'; if (!still) return;
  votes.show(near ? [nums(cur)[side]] : nums(cur)); if (el.hidden || !shots) return; const [x, y] = onPage({ page: 1 }, 1, 1), w = el.offsetWidth;
  el.style.left = clamp(x - w, 8, vw - w - 8) + 'px'; el.style.top = clamp(y + (nearK < .3 ? 32 : 12), 8, uh - el.offsetHeight - 6) + 'px';
}
const lifted = { i: null, el: null, timer: 0 };                            // hover: the idea under the mouse comes closer
const settling = () => { const t0 = performance.now(), f = () => { sayIcon(); self.wordsMove?.(); if (performance.now() - t0 < 460) requestAnimationFrame(f); }; requestAnimationFrame(f); };   // the speaker travels with the page
function drop() { clearTimeout(lifted.timer); lifted.want = null; const el = lifted.el; if (!lifted.i) return; const i0 = lifted.i; lifted.i = null; draw(); lifted.old = i0; lifted.gone = performance.now(); el.classList.remove('up'); el.style.transform = lifted.rest; settling(); }
function liftTick() { const i = lifted.i, t = lifted.el?.querySelector('i'); if (!i || !t || !votes) return; const m = votes.marks().find(x => x.i.id === i.id); t.hidden = !i.check || !m; if (m) t.toggleAttribute('data-on', m.on); }
function raise(i) {
  if (self.askHolds?.() || !shots || turn || cur !== want || near || zoom > 1.05) return; const [l, t, w, h] = i.at, a = onPage(i, l, t), b = onPage(i, l + w, t + h), w0 = b[0] - a[0], flat = b[1] - a[1], h0 = w0 * h * H / (w * W), s = Math.min(vw < 1000 ? 2.2 : SC.hover, (vw - 24) / w0, (uh - 16) / h0); if (s < 1.05) return;
  let el = lifted.el; if (!el) { el = lifted.el = document.createElement('div'); el.id = 'lift'; el.innerHTML = '<b></b><i><svg viewBox="0 0 24 24"><path d="M5 13l5 5L20 7"/></svg></i>'; document.body.insertBefore(el, document.getElementById('words'));
    el.onclick = e => { const i = lifted.i, touch = e.pointerType !== 'mouse'; if (!i || performance.now() - lifted.t < 450) return; if (!i.id) { const r = el.getBoundingClientRect(), q = onPage(i, i.at[0] + (e.clientX - r.left) / r.width * i.at[2], i.at[1] + (e.clientY - r.top) / r.height * i.at[3]), f = { clientX: q[0], clientY: q[1] }, link = linkAt(f), pic = !link && pictureAt(f); drop(); if (link) follow(link); else if (pic?.video) popUp(pic); else press(f, i.page); return; } const r = el.getBoundingClientRect(), x = i.at[0] + (e.clientX - r.left) / r.width * i.at[2], y = i.at[1] + (e.clientY - r.top) / r.height * i.at[3], [cl, ct, cw_, ch_] = i.check; if (votes.can() && x > cl - .012 && x < cl + cw_ + .13 && y > ct - .02 && y < ct + ch_ + .02) { votes.tick(i.id); liftTick(); } else { const q = onPage(i, x, y); press({ clientX: q[0], clientY: q[1] }, i.page); } };
    const lightAt = e => { const i = lifted.i, r = el.getBoundingClientRect(), q = i && !i.id && lifted.k > .9 && onPage(i, i.at[0] + (e.clientX - r.left) / r.width * i.at[2], i.at[1] + (e.clientY - r.top) / r.height * i.at[3]), d = q && linkAt({ clientX: q[0], clientY: q[1] }), on = !!d?.press; let g = el.querySelector('u'); if (!g) { g = document.createElement('u'); el.append(g); } el.classList.toggle('link', on); g.hidden = !on; if (on) g.style.cssText = `left:${(d.at[0] - i.at[0]) / i.at[2] * 100}%;top:${(d.at[1] - i.at[1]) / i.at[3] * 100}%;width:${d.at[2] / i.at[2] * 100}%;height:${d.at[3] / i.at[3] * 100}%`; }; el.addEventListener('pointermove', lightAt);
    el.onpointerleave = e => { if (e.pointerType === 'mouse' && !e.buttons && !self.askHolds?.() && !e.relatedTarget?.closest?.('#say,#words')) drop(); }; addEventListener('wheel', drop, { passive: true }); addEventListener('keydown', drop); addEventListener('blur', drop); }
  const W1 = w0 * s, H1 = h0 * s, out = i.page % 2 ? Math.min(vw - 12, b[0] + (W1 - w0) * .12) - W1 : Math.max(12, a[0] - (W1 - w0) * .12), top = clamp((a[1] + b[1]) / 2 - H1 / 2, 8, Math.max(8, uh - H1 - 8));
  Object.assign(el.style, { transition: 'none', visibility: '', left: out + 'px', top: top + 'px', width: W1 + 'px', height: H1 + 'px' });
  const g = el.firstChild.style; g.backgroundImage = `url("${BOOK.pages[i.page - 1]}")`; g.backgroundSize = `${W1 / w}px ${H1 / h}px`; g.backgroundPosition = `${-l * W1 / w}px ${-t * H1 / h}px`;
  const k = el.querySelector('i'); if (i.check) { const [x, y, cw_, ch_] = i.check; k.style.cssText = `left:${(x - l) / w * 100}%;top:${(y - t) / h * 100}%;width:${cw_ / w * 100}%;height:${ch_ / h * 100}%`; } k.hidden = !i.check;
  lifted.rest = `translate(${(a[0] + b[0]) / 2 - out - W1 / 2}px, ${(a[1] + b[1]) / 2 - top - H1 / 2}px) scale(${1 / s}, ${flat / H1})`; el.style.transform = lifted.rest; el.offsetWidth; el.style.transition = ''; lifted.i = i; lifted.r = [out, top, W1, H1]; draw(); lifted.t = performance.now(); el.classList.add('up'); el.style.transform = 'none'; liftTick(); settling();
}
const onCard = (d, u, v) => { const i = lifted.i || performance.now() - (lifted.gone || -1e4) < 390 && lifted.old; if (!i || i.page !== d.page || turn || near) return onPage(d, u, v); const q = lifted.el.getBoundingClientRect(); return [q.left + (u - i.at[0]) / i.at[2] * q.width, q.top + (v - i.at[1]) / i.at[3] * q.height]; };
const riseAt = (e, tap) => { if (!SC?.hover || near || (!tap && e.pointerType !== 'mouse') || turn || cur !== want || cur < 1 || cur >= LAST) return null; const n = nums(cur); return [...(BOOK.ideas || []), ...(SC.rise || [])].find(i => n.includes(i.page) && within(i, e)); };
function hover(e) { if (e.buttons || self.askHolds?.()) return; const i = riseAt(e); if (i === lifted.i && !lifted.want) return; if (!i) return drop(); if (lifted.want === i) return; clearTimeout(lifted.timer); lifted.want = i; lifted.timer = setTimeout(() => { lifted.want = null; if (lifted.i !== i) { drop(); raise(i); } }, 140); }
document.addEventListener('pointerover', e => { if (lifted.i && e.pointerType === 'mouse' && !e.buttons && !self.askHolds?.() && !e.target.closest?.('#lift,#say,#words,#ask,canvas')) drop(); });
function checks() {                                                      if (lifted.i && (turn || cur !== want || !nums(cur).includes(lifted.i.page))) drop(); else liftTick();                                                      // a check mark under the number of each idea, on pages that keep a place for it: idea.check
  const box = $('checks'), m = votes && !turn && cur === want && cur > 0 && cur < LAST ? votes.marks().filter(({ i }) => !near || nums(cur)[side] === i.page) : [], key = m.map(x => x.i.id).join();
  if (box.dataset.key !== key) { box.dataset.key = key; box.replaceChildren(...m.map(({ i }) => { const e = document.createElement('i'); e.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 13l5 5L20 7"/></svg>'; if (i.dark) e.className = 'dark'; return e; })); }
  m.forEach(({ i, on }, k) => {
    const e = box.children[k], [l, t, w, h] = i.check, [x, y] = onPage(i, l + w / 2, t + h / 2), size = onPage(i, l + w, t + h / 2)[0] - onPage(i, l, t + h / 2)[0];
    e.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`; e.toggleAttribute('data-on', on);
  });
}
const onCheck = e => near && !turn && votes?.can() ? votes.marks().find(({ i }) => { const [l, t, w, h] = i.check; return within({ page: i.page, at: [l - .012, t - .015, w + .024, h + .03] }, e); })?.i : null;
// Places on the pages that answer to a tap: links (contents titles, cubes) and pictures. In three books v is the book under the finger.
const bookAt = e => (K === 1 ? 0 : clamp(Math.floor((e.clientY + sy) / ch), 0, K - 1));
const seated = (v, f) => { if (K === 1) return f(); seat(v); const x = f(); seat(1); return x; };
const inView = p => !turn && cur === want && (p === 'back' ? cur === LAST : cur > 0 && cur < LAST && placeOf(p) === cur && (!near || side === p % 2));
const linkAt = e => (SPLIT ? null : seated(bookAt(e), () => (BOOK.links || []).find(d => d.url && (d.v ?? bookAt(e)) === bookAt(e) && inView(d.page) && (d.ring ? onLink(d, ...pointOf(d, e)) : within(d, e)))));
const BOX = [4 / 7, .25, 2 / 7, .5];                                     // the picture square of a right-hand page
function pictureAt(e) {                                                  // book.json pictures: { 37: 's' the square, 'f' the whole page }, videos: { 37: address, '37B': address }
  if (SPLIT || turn || cur !== want || cur < 1 || cur >= LAST) return null; const v = bookAt(e);
  return seated(v, () => { for (const p of nums(cur)) {
    if (!p || !inView(p) || films.some(f => f.page === p)) continue; const key = p + (v && BOOK.versions?.[p]?.[v - 1] ? 'ABC'[v] : ''), kind = BOOK.pictures?.[key]; if (!kind) continue;
    const d = { page: p, at: kind === 's' ? BOX : [0, 0, 1, 1] }; if (!within(d, e)) continue;
    const q = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => onPage(d, d.at[0] + a * d.at[2], d.at[1] + b * d.at[3])), xs = q.map(a => a[0]), ys = q.map(a => a[1]);
    return { page: p, kind, src: pick(p, v), video: BOOK.videos?.[key], from: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
  } return null; });
}
function follow(d) { const m = /^#page-(\d+)$/.exec(d.url); if (m) return goPage(+m[1]); const a = document.createElement('a'); a.href = d.url; a.target = targetOf(d.url); a.rel = 'noopener'; a.click(); }
function hot(d, e) {                                                     // a soft light on the title under the pointer
  const el = $('hot'); el.hidden = !(d?.quiet || d?.press); el.classList.toggle('press', !!d?.press); if (el.hidden) return; const [l, t, w, h] = d.at;
  if (d.ring) { const p = seated(bookAt(e), () => outline(d).map(q => onPage(d, ...q))); el.style.cssText = `inset:0;border-radius:0;box-shadow:none;clip-path:polygon(${p.map(q => q[0].toFixed(1) + 'px ' + q[1].toFixed(1) + 'px').join()})`; return; }
  const p = seated(bookAt(e), () => [[l, t], [l + w, t], [l, t + h], [l + w, t + h]].map(q => onPage(d, ...q))), xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys);
  el.style.cssText = `left:${x}px;top:${y}px;width:${Math.max(...xs) - x}px;height:${Math.max(...ys) - y}px`;
}

// ---------- the pop-up: a picture rises from its page, plays its video if it has one, and goes back to its place
let popped = null;
function popUp(p) {
  const el = $('pop'), card = $('card'), still = $('still'), square = p.kind === 's'; if (popped) return; hot(null);
  const put = ([a, b, c, d]) => { card.style.left = a + 'px'; card.style.top = b + 'px'; card.style.width = c - a + 'px'; card.style.height = d - b + 'px'; };
  const big = ratio => { const w = Math.min(vw - 24, (vh - 88) * ratio, square && K === 1 ? 760 * Math.max(1, ratio) : K > 1 ? 2100 : 1500), h = w / ratio; return [(vw - w) / 2, (vh - 64 - h) / 2, (vw + w) / 2, (vh - 64 + h) / 2]; };
  still.style.backgroundImage = `url("${p.src}")`; still.style.backgroundSize = square ? '350% 200%' : '100% 100%'; still.style.backgroundPosition = square ? '80% 50%' : '0 0';
  popped = { from: p.from, put, big, ratio: square ? 1 : W / H }; card.style.transition = 'none'; put(p.from); el.hidden = false; card.offsetWidth; card.style.transition = ''; el.classList.add('on'); put(big(popped.ratio)); $('popShut').focus({ preventScroll: true });
  if (!p.video) return; const mine = popped, v = document.createElement('video'); mine.video = v; v.playsInline = true; v.preload = 'auto'; v.src = p.video;
  v.onloadedmetadata = () => { if (popped === mine && v.videoWidth) { mine.ratio = v.videoWidth / v.videoHeight; put(big(mine.ratio)); } };
  v.onplaying = () => v.classList.add('on'); v.onended = popDown; v.onerror = () => v.remove();   // without its video the picture stays, large
  card.append(v); v.play().catch(e => { if (e.name === 'NotAllowedError') { v.muted = true; v.play().catch(() => { v.controls = true; v.classList.add('on'); }); } });
}
function popDown() {
  const p = popped; if (!p || p.closing) return; p.closing = true; if (p.video) { p.video.pause(); p.video.classList.remove('on'); }
  $('pop').classList.remove('on'); p.put(p.from); setTimeout(() => { p.video?.remove(); $('pop').hidden = true; popped = null; canvas.focus({ preventScroll: true }); }, calm ? 0 : 480);
}
$('pop').onclick = e => { if (!e.target.controls) popDown(); };

// ---------- Zoom: the pages flat and large, to read and to compare. pw is the width of one page on the screen
const keepPlace = () => { try { localStorage.setItem('place', JSON.stringify({ at: read ? read.at : cur, sent: BOOK.open?.id, ...(K > 1 && shots && { size, look: [(sx + vw / 2) / cw, (sy + uh / 2) / ch] }), ...(read && { zoom: [read.v, read.side] }) })); } catch {} };
let read = null;                                                         // { at: place, v: book, side, pw }
const RATIO = W / H, hasPages = s => s > 0 && s < LAST && nums(s).some(Boolean);
function room() {                                                        // whole: both pages in view. page: one page fills the view, its text at reading size
  const w = $('view').clientWidth, h = $('view').clientHeight, stack = w < h * 1.25, page = Math.min(w, h * RATIO);
  return { w, h, stack, page, whole: stack ? Math.min(w, h / 2 * RATIO) : Math.min(w / 2, h * RATIO), most: Math.max(2100, page * 3) };
}
function readOpen(v = 0, page) {
  if (SPLIT || read || turn || cur !== want) return; let at = page ? placeOf(page) : clamp(cur, 1, LAST - 1); while (at > 1 && !hasPages(at)) at--;
  hot(null); hush(); $('read').hidden = false; const m = room();
  read = { at, v, side: page ? page % 2 : 1, pw: m.stack ? Math.max(m.page, 950) : Math.max(m.page, m.whole) }; if (!nums(at)[read.side]) read.side = 1 - read.side;
  $('abc').hidden = K === 1; readShow(); readTo(read.side); $('view').focus({ preventScroll: true });
}
function readShow() {                                                    // the two pages of this place, in this book
  const n = nums(read.at), im = [...$('spread').children];
  im.forEach((e, i) => { e.hidden = !n[i]; if (!n[i]) return; const src = pick(n[i], read.v); if (e.getAttribute('src') !== src) e.src = src; e.alt = 'Page ' + n[i] + (K > 1 ? ' ' + 'ABC'[read.v] : ''); });
  [...$('abc').children].forEach((b, i) => b.setAttribute('aria-pressed', i === read.v)); readSize();
  $('where').textContent = im.filter(e => !e.hidden).map(e => e.alt).join(', '); $('readAt').textContent = n.filter(Boolean).map(p => p + (K > 1 ? 'ABC'[read.v] : '')).join('  and  ');
  $('readPrev').disabled = !hasPages(read.at - 1) && !readStep(-1); $('readNext').disabled = !hasPages(read.at + 1) && !readStep(1);
  keepPlace(); for (const s of [read.at + 1, read.at]) for (let v = 0; v < K; v++) nums(s).forEach(p => { if (p && s < LAST) new Image().src = pick(p, v); });
}
function readSize() {
  const m = room(), el = $('spread'); read.pw = clamp(read.pw, m.whole, m.most); el.classList.toggle('stack', m.stack);
  for (const e of el.children) { e.style.width = read.pw + 'px'; e.style.height = read.pw / RATIO + 'px'; }
  $('less').disabled = read.pw <= m.whole * 1.01; $('more2').disabled = read.pw >= m.most * .99; $('view').classList.toggle('big', read.pw > m.whole * 1.01);
}
function readTo(s, keep) {                                               // bring the left (0) or right (1) page into view. keep: the same part of the page as before
  const el = $('view'), e = $('spread').children[s]; if (!e || e.hidden) return; read.side = s; const a = el.getBoundingClientRect(), b = e.getBoundingClientRect(), wide = b.width > a.width + 2, high = b.height > a.height + 2;
  el.scrollLeft += b.left - a.left - (wide ? (keep ? -keep[0] : s && read.at > 1 ? -b.width * (room().stack ? .115 : .08) : -(b.width - a.width) / 2) : (a.width - b.width) / 2);
  el.scrollTop += b.top - a.top - (high ? (keep ? -keep[1] : -(b.height - a.height) / 2) : (a.height - b.height) / 2);
}
function readZoom(pw, x, y) {                                            // the point under the finger stays under the finger
  const el = $('view'), sp = $('spread'), a = el.getBoundingClientRect(); x ??= a.left + a.width / 2; y ??= a.top + a.height / 2;
  let b = sp.getBoundingClientRect(); const u = (x - b.left) / b.width, t = (y - b.top) / b.height; read.pw = pw; readSize(); b = sp.getBoundingClientRect();
  el.scrollLeft += b.left + u * b.width - x; el.scrollTop += b.top + t * b.height - y;
}
const readStep = d => read.pw > room().whole * 1.05 && nums(read.at)[read.side + d] && read.side + d >= 0;   // from the left page to the right one, when both are not in view
function readTurn(d) {
  const el = $('view'), a = el.getBoundingClientRect(), whole = read.pw <= room().whole * 1.05;
  if (!whole) { const c = room().stack ? [0, 1].map(i => $('spread').children[i].getBoundingClientRect()).findIndex(r => r.bottom > a.top + a.height / 2) : [0, 1].map(i => $('spread').children[i].getBoundingClientRect()).findIndex(r => r.right > a.left + a.width / 2); if (c >= 0 && nums(read.at)[c]) read.side = c; }
  const b = $('spread').children[read.side].getBoundingClientRect(), keep = [Math.max(0, a.left - b.left), Math.max(0, a.top - b.top)];
  if (readStep(d)) read.side += d; else { if (!hasPages(read.at + d)) return; read.at += d; read.side = d > 0 ? 0 : 1; if (!nums(read.at)[read.side]) read.side = 1 - read.side; }
  readShow(); readTo(read.side, keep);
}
function readShut() { const at = read.at; aimSide = read.side; if (near && at === cur) { side = read.side; aimSide = null; } read = null; $('read').hidden = true; if (at !== cur) { go(at); } else { label(); films_(); draw(); keepPlace(); } canvas.focus({ preventScroll: true }); }
$('closer').onclick = () => readOpen(); $('closer').hidden = K > 1; $('readShut').onclick = readShut; $('readPrev').onclick = () => readTurn(-1); $('readNext').onclick = () => readTurn(1);
$('less').onclick = () => readZoom(read.pw / 1.4); $('more2').onclick = () => readZoom(read.pw * 1.4);
[...$('abc').children].forEach((b, i) => b.onclick = () => { read.v = i; readShow(); });
addEventListener('resize', () => { if (read) { readSize(); readTo(read.side); } });
{ const el = $('view'); let hold = null, two = null, tapAt = null;       // mouse: drag to move, wheel to zoom. Fingers: one moves, two zoom. A tap comes closer, or goes back to both pages
  const apart = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  el.addEventListener('wheel', e => { e.preventDefault(); readZoom(read.pw * Math.exp(-clamp(e.deltaY, -150, 150) * .0018), e.clientX, e.clientY); }, { passive: false });
  el.addEventListener('pointerdown', e => { tapAt = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY } : null; if (e.pointerType !== 'mouse' || e.button) return; hold = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (!hold) return; el.classList.add('held'); el.scrollLeft = hold.l + hold.x - e.clientX; el.scrollTop = hold.t + hold.y - e.clientY; });
  el.addEventListener('pointercancel', () => { hold = tapAt = null; el.classList.remove('held'); });
  el.addEventListener('pointerup', e => { hold = null; el.classList.remove('held'); const t = tapAt; tapAt = null; if (!t || two || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 6) return; const m = room();
    for (const [i, im] of [...$('spread').children].entries()) { const b = im.getBoundingClientRect(), p = nums(read.at)[i], l = p && (BOOK.links || []).find(d => d.page === p && (d.v ?? read.v) === read.v && onLink(d, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height)); if (!l) continue; const g = /^#page-(\d+)$/.exec(l.url); if (!g) return follow(l); read.at = placeOf(+g[1]); read.side = +g[1] % 2; readShow(); readTo(read.side); return; }
    readZoom(read.pw > m.whole * 1.05 ? m.whole : m.page * (m.stack ? 2.4 : 1.6), e.clientX, e.clientY); });
  el.addEventListener('touchstart', e => { if (e.touches.length === 2) { two = { d: apart(e.touches), pw: read.pw }; tapAt = null; } }, { passive: true });
  el.addEventListener('touchmove', e => { if (!two || e.touches.length !== 2) return; e.preventDefault(); const t = e.touches; readZoom(two.pw * apart(t) / two.d, (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2); }, { passive: false });
  el.addEventListener('touchend', e => { if (!e.touches.length) setTimeout(() => two = null, 50); }, { passive: true });
}
const pageAt = e => seated(bookAt(e), () => nums(cur).find(p => p && inView(p) && within({ page: p, at: [0, 0, 1, 1] }, e)));

const onIdea = e => (turn ? null : votes?.at(i => (near || i.at[3] > .2) && within(i, e)));   // small ideas ask for a closer look first
// link.ring: [x, y, radius] in pixels of a 2100 x 1200 page, a curved title 120 wide around that circle
function pointOf(d, e) {                                                 // the point of the page under the finger, 0 to 1 both ways
  let u = .5, v = .5; for (let i = 0; i < 12; i++) { const [x, y] = onPage(d, u, v), [a, b] = onPage(d, u + .01, v), [f, g] = onPage(d, u, v + .01), p = (a - x) * 100, q = (f - x) * 100, r = (b - y) * 100, s = (g - y) * 100, D = p * s - q * r || 1e-9, X = e.clientX - x, Y = e.clientY - y; u = clamp(u + (X * s - q * Y) / D, -.2, 1.2); v = clamp(v + (p * Y - r * X) / D, -.2, 1.2); }
  return [u, v];
}
const onLink = (d, u, v) => { const [l, t, w, h] = d.at; return u > l && u < l + w && v > t && v < t + h && (!d.ring || Math.abs(Math.hypot(u * 2100 - d.ring[0], v * 1200 - d.ring[1]) - d.ring[2]) < 60); };
const outline = d => { const [x, y, r] = d.ring, [, t, , h] = d.at, s = d.page % 2 ? 1 : -1, p = []; for (const k of [44, -44]) for (let i = 0; i <= 16; i++) { const j = k > 0 ? i : 16 - i, Y = (t + h * j / 16) * 1200, X = x + s * Math.sqrt(Math.max(0, (r + k) ** 2 - (Y - y) ** 2)); p.push([X / 2100, Y / 1200]); } return p; };
function within(d, e) {                                                  // is this point on that part of the page
  const [l, t, w, h] = d.at, p = [[l, t], [l + w, t], [l, t + h], [l + w, t + h]].map(q => onPage(d, ...q)), xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  return e.clientX > Math.min(...xs) && e.clientX < Math.max(...xs) && e.clientY > Math.min(...ys) && e.clientY < Math.max(...ys);
}
function tools() { sayIcon(); door(); rate(); checks();                                                       // the two buttons under the film
  const f = here(), el = $('film'), on = f && /playing|waiting|ended/.test(f.state); el.hidden = !on; if (!on || !shots) return;
  $('part').textContent = f.names[f.part] || ''; $('part').hidden = !f.names[f.part] || !f.open || vw < 640 || f.state === 'ended';
  $('more').hidden = f.state !== 'ended' || !f.open; if (f.end) { $('more').textContent = f.end.label; $('more').href = f.end.url; }
  $('play').textContent = f.state === 'playing' ? 'Pause' : f.state === 'ended' ? 'Play again' : 'Play the film'; $('sound').hidden = f.state !== 'playing'; $('sound').textContent = sound ? 'Sound off' : 'Sound on'; $('shut').hidden = !f.open || f.at[2] === 1;
  v3.set(f.page % 2 ? W : 0, -H / 2, C).project(cam); const w = el.offsetWidth, h = el.offsetHeight, low = nearK < .3 ? 32 : 12; // clear of the page number
  el.style.left = clamp((v3.x + 1) / 2 * vw - w, 8, vw - w - 8) + 'px'; el.style.top = clamp((1 - v3.y) / 2 * vh + low, 8, uh - h - 6) + 'px';
}
$('play').onclick = () => { const f = here(); if (!f) return; if (f.state === 'playing') { rest(f); f.state = 'waiting'; tools(); } else show(f, true); };
$('shut').onclick = () => { const f = here(); if (!f?.reels) return; rest(f); f.closed = true; f.open = 0; f.state = 'waiting'; tools(); draw(); };
$('sound').onclick = () => { const f = here(); if (!f?.reels) return; sound = !sound;
  if (sound) for (const { v } of f.reels) if (v.paused && v.src) v.play().then(() => { if (!f.fading && v === f.reels[1]?.v) { v.pause(); v.currentTime = 0; } }, () => {}); // iPhone and iPad allow sound on a player once a press has started it
  f.reels.forEach((r, i) => { if (!i || f.fading) r.v.muted = !sound; }); f.reels[0].v.play().catch(() => { sound = false; start(f); }); tools(); };
document.addEventListener('visibilitychange', () => document.hidden ? hush() : films_());

// ---------- places: 0 front cover, 1 inside cover and page 1, 2 pages 2 and 3 ... LAST back cover
const pick = (p, v) => (v && BOOK.versions?.[p]?.[v - 1]) || P[p - 1];       // page p in book v: 0 is A, 1 is B, 2 is C
const L = (s, v = 0) => (s > 1 && s < LAST ? pick(2 * s - 2, v) : null), R = (s, v = 0) => (s > 0 && s < LAST - 1 ? pick(2 * s - 1, v) : null);
const nums = s => SPLIT ? (s < 2 || s >= LAST || s - 1 > BOOK.pages.length ? [0, 0] : [0, s - 1]) : [2 * s - 2, 2 * s - 1].map((n, i) => (s < 1 || s >= LAST || n < 1 || n > P.length || (i && s === LAST - 1) ? 0 : n));
const TOC = (BOOK.chapters?.find(c => c.title === 'Contents')?.page || 5) & ~1;   // the left page of the contents
const placeOf = page => SPLIT ? page + 1 : Math.floor(page / 2) + 1;
let cur = 0, want = 0, turn = null, busy = false;                        // turn: {a,b,t,to} with a < b
let near = K === 1 && !SPLIT && innerWidth < innerHeight && innerWidth < 700, side = 1, zoom = 1, panX = 0, panY = 0;

let peek = 0, peeked = false;
function hello() {                                                       // counted in frames of at most a twentieth of a second, so that a slow device shows it too
  if (peeked || calm || !SC || cur !== 0 || want !== 0 || turn) return; if (!cache.get(R(1, 0))?.tex) { setTimeout(hello, 300); return; } peeked = true; let t = 0, was = performance.now();
  (function go() { const now = performance.now(); t += Math.min(.05, (now - was) / 1000) / 2.8; was = now; if (t >= 1 || turn || cur !== 0) { peek = 0; if (!turn) draw(); return; } peek = .3 * Math.sin(PI * t) ** 2; draw(); requestAnimationFrame(go); })();
}
let dress = () => {};                                                    // puts the pictures of book v on the paper
function pose() {
  let f, open = 1, shut = 0, A = cur, B = cur, e = null;
  const fr = s => clamp((s - 1) / N);
  if (turn) {
    A = turn.a; B = turn.b; e = turn.t;
    if (A === 0) { open = ROOM ? clamp((e - .2) / .8) : e; A = B = 1; f = 0; e = null; }
    else if (B === LAST) { shut = e; A = B = LAST - 1; f = 1; e = null; }
    else f = mix(fr(A), fr(B), e);
  } else { f = fr(cur); if (cur === 0) { open = peek; A = B = 1; } if (cur === LAST) { shut = 1; A = B = LAST - 1; } }
  LEAF = f; const hasL = A > 1, hasR = B < LAST - 1;
  left.visible = stackL.visible = hasL; right.visible = stackR.visible = hasR;
  if (hasR) { shape(right, f, 0); fill(stackR, right, 1, f); }
  if (hasL) { shape(left, f, 1); fill(stackL, left, -1, f); }
  dress = v => { const t = n => cache.get(n)?.tex || null; if (hasR) paint(right, t(R(B, v))); if (hasL) paint(left, t(L(A, v))); if (e !== null) { paint(face, t(R(A, v))); paint(back, t(L(B, v))); } };
  face.visible = back.visible = e !== null;
  if (e !== null) {
    shape(face, f, e, .014); back.geometry.attributes.position.array.set(face.geometry.attributes.position.array);
    back.geometry.attributes.position.needsUpdate = true; back.geometry.attributes.normal ? 0 : back.geometry.computeVertexNormals();
    back.geometry.attributes.normal.array.set(face.geometry.attributes.normal.array); back.geometry.attributes.normal.needsUpdate = true;
  }
  for (const f of films) if (f.mesh) {                                   // a film stays on its page while the page turns
    const p = f.page, on = e !== null && p === 2 * A - 1 ? face : e !== null && p === 2 * B - 2 ? back : hasR && p === 2 * B - 1 ? right : hasL && p === 2 * A - 2 ? left : null;
    f.mesh.visible = !!on && f.k > 0; f.mesh.material.opacity = f.k; if (f.mesh.visible) lay(f, on);
    f.over.visible = f.mesh.visible && !!f.fading;
  }
  seam.position.set(gutterX(f), 0, gutterZ(f) - .04); thread.position.set(gutterX(f), 0, gutterZ(f) + .012); thread.visible = left.visible && right.visible;
  poseCase(open, shut, f); if (open < .004 || shut > .996) for (const m of [left, right, stackL, stackR]) m.visible = false;   // a closed cover hides the pages; their fine edges would shine through
  block.visible = !!SC && (open < .004 || shut > .996); block.position.set(shut > .996 ? -S - W / 2 - C / 2 : W / 2 + .02, 0, C + (S - C) / 2);
  if (frontB?.ring) { frontB.ring.visible = left.visible && open > .999 && !shut; backB.ring.visible = !shut && (right.visible || block.visible); }
  const o = turn ? smooth(open) : open > .5 ? 1 : 0, z = smooth(shut);
  if (SC) aside(clamp(open * 1.5) * (1 - z));
  book.position.z = JK + .004;
  book.position.x = mix(mix(-W / 2, OFF / 2, o), OFF + W / 2, z);
  if (SC) { book.position.x = mix(mix(-W / 2, -gutterX(f), o), OFF + W / 2, z); return { o, z, fold: 0 }; }
  return { o, z, fold: gutterX(f) + book.position.x };
}

// ---------- camera
let vw = 1, vh = 1, uh = 1, cw = 1, ch = 1;                                     // the window, and the place of one book in it
const v3 = new THREE.Vector3();
function aim(x0, x1, tilt, yaw, tight, high = H / 2 + OV) {                                 // the closest place that shows x0..x1 whole
  const target = new THREE.Vector3((x0 + x1) / 2, 0, .3), dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(tilt), -Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt));
  const lx = 1 - 2 * tight / cw, ly = 1 - 2 * (tight + (K > 1 ? 9 : 14)) / ch; let lo = 3, hi = 390;
  for (let i = 0; i < 24; i++) {
    const d = (lo + hi) / 2; cam.position.copy(target).addScaledVector(dir, d); cam.lookAt(target); cam.updateMatrixWorld();
    let ok = true;
    for (const x of [x0, x1]) for (const y of [-high, high]) { v3.set(x, y, C + T / 2).project(cam); if (Math.abs(v3.x) > lx || Math.abs(v3.y) > ly) ok = false; }
    ok ? hi = d : lo = d;
  }
  return { target, pos: target.clone().addScaledVector(dir, hi) };
}
let pressed = false, shots, nearK = near ? 1 : 0;
const lowered = s => { const d = vh > vw ? 0 : .4; s.pos.y += d; s.target.y += d; return s; };   // room above for a whole candle
function plan() {
  const way = SC?.banner && K === 1, root = document.documentElement; vh = innerHeight; if (way) { const b = $('band').offsetHeight, f = $('foot').offsetHeight; vw = root.clientWidth; BH = b; { const r = wood?.userData.r || .655, tea = (garden || []).find(m => m.userData.n === 'tea')?.userData, t = vh > vw && tea?.up ? tea.up2 : tea, g = tea ? tea.size[0] * tea.size[1] * Math.min(Math.max(vw, vh / r) * 1.012, vw * 1.55, (vh - b) * 1.95) : 0; EX = Math.round(Math.max(vh * .2, vw < 700 || vh <= 480 ? g + 56 : g - vh * .05)); } clothAt.f = f; clothAt.open = vh + b + EX; clothAt.way = 0; root.classList.add('way'); } vw = way ? root.clientWidth : innerWidth; GONE = way ? Math.max(0, scrollY) : 0; SH = way ? clamp(Math.round(GONE) - Math.round(ROOM ? BH * RISE : BH), 0, EX + $('foot').offsetHeight) : 0; if (way) root.style.setProperty('--foot', SH + 'px'); BAR = 62 + FOOT; uh = vh - BAR; cw = vw; ch = uh; if (K > 1) sized(); BAN = way ? Math.max(0, $('band').offsetHeight - Math.round(GONE)) : 0; if (way) { INROW = vh > 480 && vw > vh && vw > 940; STACK = INROW || vh <= 480 ? 0 : vw < 700 ? 165 : 98; }
  pickRoom(); sharp(rough);
  cam.aspect = cw / ch; cam.clearViewOffset(); cam.updateProjectionMatrix();
  const m = K > 1 ? 12 : Math.min(26, vw * .025), e = W + OV + .1;
  shots = { front: aim(-W / 2 - .4, W / 2 + .4, 1.46, 0, K > 1 ? m : m * 2), back: aim(-W / 2 - .4, W / 2 + .4, 1.46, 0, K > 1 ? m : m * 2), spread: K > 1 ? aim(-W - .2, W + .2, 1.55, 0, 0) : SC && SC.tilt ? lowered(aim(-W - OV - .04, W + OV + .04, PI / 2 - SC.tilt, 0, 0)) : aim(-e, e, 1.55, 0, m * .6), flat: aim(-e, e, 1.55, 0, m * .6), left: aim(-W - .25, .15, PI / 2 - .001, 0, m / 2), right: aim(-.15, W + .25, PI / 2 - .001, 0, m / 2) };
  if (SPLIT) shots.left = shots.right = aim(-W - .2, W + .2, PI / 2 - .001, 0, m / 2);
  if (SC) { near = upright() || pressed && !upright() && (!shots || cur > 0 && cur < LAST); const tall = vh > vw, side = SC.far ? (tall ? (near ? .7 : 1.9) : SC.far) : tall ? .5 : clamp(2.6 + (2 - vw / vh) * 2.4, 2.6, 3.6), f = aim(-W / 2 - side + (tall ? .3 : 0), W / 2 + side + (tall ? .3 : 0), SC.far ? PI / 2 - .001 : 1.5, 0, 0, tall ? 8 : 5.75); const up = SC.far ? (tall ? -.6 : -.55) : tall ? 1.2 : .62; f.pos.y += up; f.target.y += up;
    if (INPAGE) { const y = 56 / uh * 12; f.pos.y += y; f.target.y += y; }   // room for the menu of the website
    Object.assign(shots, { front: f, back: f, left: aim(-12.2, -1.8, PI / 2 - .001, 0, 0), read: aim(vw < vh * 1.2 ? 1.1 : -2.2, vw < vh * 1.2 ? 12.8 : 14.3, PI / 2 - .001, 0, 0, 3.5), text: aim(1.6, 6.4, PI / 2 - .001, 0, 0, 2.5), textWide: aim(1.75, 7.05, PI / 2 - .001, 0, 0, 2.5), pic: aim(7.7, 12.3, PI / 2 - .001, 0, 0, 2.4), first: aim(.5, 7.5, PI / 2 - .001, 0, 0, 3.6), second: aim(6.8, 13.8, PI / 2 - .001, 0, 0, 3.6), leftAll: aim(-W - .25, .15, PI / 2 - .001, 0, 0), first0: aim(-13.5, -6.5, PI / 2 - .001, 0, 0, 3.6), second0: aim(-7.2, -.2, PI / 2 - .001, 0, 0, 3.6) }); }
  if (BAN) { const px = s => 2 * Math.tan(cam.fov * PI / 360) * s.pos.distanceTo(s.target) / uh, seen = new Set(), down = (s, k) => { if (seen.has(s)) return; seen.add(s); const y = BAN * k * px(s); s.pos.y += y; s.target.y += y; }; const f = shots.front; if (!INPAGE) { const g = Math.max(1, (vw < vh ? .92 : 1) * uh / (uh - BAN * (vw < vh ? .4 : .62))); f.pos.sub(f.target).multiplyScalar(g).add(f.target); down(f, vw < vh ? .3 : .42); } down(shots.spread, .42); down(shots.flat, .42);
    const room = (s, more, ...also) => { for (let n = 0; n < 14; n++) { const q = px(s), w = clamp(q * 118, 1.3, 3.4), Y = y => uh / 2 - 8 - (y - s.target.y) / q, over = Y(-H / 2 - OV - .45 - w * .51 - more) - (uh - 8); if (over <= 0) return; const gap = Y((H / 2 + OV) * .82) - BAN - 12, up = Math.min(over, Math.max(0, gap)) * q; for (const t of [s, ...also]) { t.pos.y -= up; t.target.y -= up; } if (gap >= over) return; for (const t of [s, ...also]) t.pos.sub(t.target).multiplyScalar(1.03).add(t.target); } };
    if (vh > 480) { room(f, .35); room(shots.flat, 0, shots.spread); } }
  if (SC) closeUps(); seat(0); if (SC) { dcam.aspect = cam.aspect; dcam.setViewOffset(cw, ch, 0, 8 + SH, vw, vh); }
}
// ---------- where the eye rests. Upright phone: one page at a time, then its text, then its picture. Tablets and computers: both pages, and after a moment a little closer to the text
// The close views. Everything lies above the brass arrows. A wide window shows a whole page, or its text and picture side by side; an upright one shows text and picture one after the other
function closeUps() {
  const tan = Math.tan(cam.fov * PI / 360), tall = vh > vw, wide = !tall, desk = innerWidth < 700 && tall ? shots.front : shots.flat, d = desk.pos.z, half = tan * d, unit = 2 * half * (cw / ch) / vw, w = clamp(unit * 118, 1.3, 3.4), low = -H / 2 - OV, drop = SC.brass ? clamp((half - (BAN && vh > 480 ? desk.target.y : 0) + low - (BAR + 8) * unit - w * .5) * .72, .45, 1.35) : .45;
  const top = uh / 2 - 8 - (low - drop - desk.pos.y) / unit, floor = INROW || STACK ? vh - FOOT - (INROW ? 74 : STACK + 36) - (BOOK.ideas ? 44 : 0) : SC?.banner && vh <= 480 ? vh - FOOT - 62 : clamp(top - 10, uh * .55, uh), ZP = C + T * .7;
  const fit = (x0, x1, y0, y1, [l, t, r, b]) => { const s = Math.min((r - l) / (x1 - x0), (b - t) / (y1 - y0)), dist = uh / (2 * s * tan), x = (x0 + x1) / 2 - ((l + r) / 2 - vw / 2) / s, y = (y0 + y1) / 2 + ((t + b) / 2 - uh / 2 + 8) / s; return { target: new THREE.Vector3(x, y, ZP), pos: new THREE.Vector3(x, y - dist * .001, ZP + dist) }; };
  const box = [10, 10, vw - 10, floor], page = side => fit(side ? .02 : -W - .02, side ? W + .02 : -.02, wide ? -H / 2 - .36 : -H / 2, H / 2, wide ? [6, 6, vw - 6, floor] : box);
  shots.floor = floor; Object.assign(shots, { left: page(0), right: page(1), both: fit(1.3, 12.7, -2.32, 2.42, [16, 16, vw - 16, floor]), text: fit(1.75, 6.25, -2.15, 2.35, box), textWide: fit(1.75, 6.9, -2.15, 2.35, box), pic: fit(7.8, 12.2, -2.15, 2.15, box), first: fit(.5, 7.5, -3.6, 3.6, box), second: fit(6.8, 13.8, -3.6, 3.6, box), first0: fit(-13.5, -6.5, -3.6, 3.6, box), second0: fit(-7.2, -.2, -3.6, 3.6, box), idea: fit(.35, 13.65, -2.9, 2.95, [10, 10, vw - 10, floor]), idea0: fit(-13.65, -.35, -2.9, 2.95, [10, 10, vw - 10, floor]) });
  if (tall) shots.leftAll = shots.left; for (const k in SC.halves || {}) if (tall) shots[k] = fit(...SC.halves[k], -3.1, 3.1, box);
}
const landscape = () => innerWidth >= innerHeight;
const upright = () => innerWidth < innerHeight * .85 && innerWidth < 700;
let bit = 0, lean = false, leaning = 0, whole = false; const eye = { pos: null, target: null };
const kindOf = p => BOOK.pictures?.[p] || '', bits = (p = nums(cur)[side]) => (SC && landscape() || !p || p === 1 || kindOf(p) === 'f' || p === 3 ? 0 : kindOf(p) === 's' ? 1 : 2);
const canLean = () => !SC?.hover && !near && cur > 0 && cur < LAST && !!nums(cur)[1] && kindOf(nums(cur)[1]) !== 'f' && !(SC.whole || []).includes(nums(cur)[1]);
const ending0 = () => { if (!turn || turn.held || !near) return [cur, side, bit]; const c = turn.to ? turn.b : turn.a, n = nums(c); let s = aimSide ?? (turnedBack ? 1 : 0); if (!n[s]) s = 1 - s; return c < 1 || c >= LAST ? [cur, side, bit] : [c, s, turnedBack ? bits(n[s]) : 0]; };   // while a leaf turns the eye already moves to where it will land
function goal() {
  if (!near) return 'spread'; const [c, s, k] = ending0(), p = nums(c)[s], kd = kindOf(p), n = bits(p); if (s && here()?.open) return 'right';
  if (landscape()) return BOOK.ideas?.some(i => i.page === p) ? (s ? 'idea' : 'idea0') : s && kd === 's' ? 'both' : s ? 'right' : 'left';
  if (SC?.halves && n === 1) return (s ? ['first', 'second'] : ['first0', 'second0'])[k]; if (!s) return n ? ['leftAll', 'first0', 'second0'][k] : 'left';
  return !n ? 'right' : kd === 's' ? [(BOOK.titles?.[p]?.[0] || 0) > .42 ? 'textWide' : 'text', 'pic'][k] : ['right', 'first', 'second'][k];
}
function press(e, p) {                                                   // a press on a page brings it close; pages and brass go on as before
  const up = lifted.i; lifted.i = null; clearTimeout(lifted.timer); lifted.want = null; lifted.gone = -1e4; if (lifted.el) { lifted.el.style.transition = 'none'; lifted.el.style.visibility = 'hidden'; lifted.el.classList.remove('up'); } hot(null); if (near && !pressed) { if (zoom > 1.05) eased(); else { const w = worldPer(), q = [(e.clientX - vw / 2) * w, (e.clientY - uh / 2) * w]; zoom = 1.9; panX = q[0] * .47; panY = -q[1] * .47; bounds(); } draw(); return; }
  if (near) return release0(); pressed = near = true; side = p % 2; bit = 0; if (!landscape() && bits(p)) { const x = pointOf({ page: p }, e)[0]; bit = Math.min(bits(p), bits(p) === 1 ? +(x > (SC.halves ? (p % 2 ? .66 : .34) : .55)) : 1 + +(x > .5)); }
  eye.pos = null; if (up && nearK < .1) nearK = .56;                       // the page is already half way up: go on from there
  label(); films_(); draw();
}
function release0() { if (!pressed) return; pressed = near = false; eased(); label(); films_(); draw(); }
function lookSoon() { clearTimeout(leaning); closerWord(); if (SC && !near && !whole && canLean()) leaning = setTimeout(() => { if (turn || grab || zoom > 1.05) return; lean = true; closerWord(); draw(); }, calm ? 0 : 2600); }
function closerWord() { if (!SC) return; const b = $('eye'); b.hidden = near || !canLean(); b.textContent = lean ? 'Both pages' : 'Closer'; }
const seat = v => (K > 1 ? cam.setViewOffset(cw, ch, sx, sy - v * ch + 9, vw, vh) : cam.setViewOffset(cw, ch, 0, 8 + SH, vw, vh), RISE < 1 && lens());   // looks at book v, with room for the page numbers under it

// ---------- three books: a long table, as wide as the window. size 1: the open book fills the width. sx, sy: how far the table has moved
let size = 1, sx = 0, sy = 0, slide = null;
const LINE = 30, SHAPE = .296;                                           // the row of page numbers under a book, and the height of an open book for its width
const least = () => clamp((uh / K - LINE) / SHAPE / vw, .2, 1), most = () => Math.max(4, 3000 / vw), pageWide = () => Math.max(1.9, 900 / vw * 1.9);
function sized() { size = clamp(size, least(), most()); cw = vw * size; ch = cw * SHAPE + LINE; hold(); }
function hold() { const w = cw - vw, h = ch * K - uh; sx = w <= 0 ? w / 2 : clamp(sx, 0, w); sy = h <= 0 ? h / 2 : clamp(sy, 0, h); }
function resize(to, x = vw / 2, y = uh / 2) {                            // the point under the finger stays under the finger
  const v = clamp(Math.floor((y + sy) / ch), 0, K - 1), u = (x + sx) / cw, t = (y + sy - v * ch) / ch; size = to; slide = null; sized();
  sx = u * cw - x; sy = (v + t) * ch - y; plan(); row(); draw();
}
function moveTo(x, y) { slide = [cw <= vw ? (cw - vw) / 2 : clamp(x, 0, cw - vw), ch * K <= uh ? (ch * K - uh) / 2 : clamp(y, 0, ch * K - uh)]; if (calm) { [sx, sy] = slide; slide = null; } draw(); }
const toBook = v => moveTo(sx, v * ch - Math.max(0, (uh - ch) / 2));     // book v in the middle of the window
const inMiddle = () => clamp(Math.floor((sy + uh / 2) / ch), 0, K - 1);
function closer(e) {                                                     // a tap on the page: one page as wide as the window, and back
  if (size > 1.05) return resize(1, e.clientX, e.clientY); const v = bookAt(e), right = e.clientX + sx > cw / 2; resize(pageWide(), e.clientX, e.clientY);
  const u = clamp((e.clientX + sx) / cw * 2 - (right ? 1 : 0)); sx = cw / 2 < vw * 1.08 ? (right ? cw - vw - cw * .02 : cw * .02) : cw / 2 * ((right ? 1 + (u < .5 ? 2 / 7 : 5 / 7) : .5)) - vw / 2; sy = v * ch - Math.max(0, (uh - ch) / 2); if (ch > uh) sy = v * ch + (ch - uh) / 2; hold(); draw(); }
function row() {                                                         // A, B, C and the sizes, in the row of controls
  if (K === 1) return; const all = ch * K <= uh + 1; $('to').hidden = all; const m = inMiddle(); [...$('to').querySelectorAll('button')].forEach((b, i) => b.setAttribute('aria-pressed', i === m));
  $('small').disabled = size <= least() * 1.01; $('large').disabled = size >= most() * .99;
}
let sideK = 1, rough = false, slowed = 0, settle;                         // three books are drawn at double sharpness; a slow computer does so only when they rest
function sharp(r) { rough = r; const f = r ? Math.min(SC ? 1.4 : 1, devicePixelRatio) : K > 1 && vw * vh < 4e6 ? 2 : Math.min(devicePixelRatio, 2); if (gl.getPixelRatio() !== f || canvas.width !== Math.floor(vw * f) || canvas.height !== Math.floor(vh * f)) { gl.setPixelRatio(f); gl.setSize(vw, vh, false); } }
let shaded = '';
function look(a) { if (!ROOM || a.z) { RISE = 1; return look0(a); } RISE = turn && turn.a === 0 ? smooth(clamp(turn.t / .8)) : cur === 0 ? 0 : 1; if (RISE >= 1) return look0({ ...a, o: 1, real: a.o }); look0({ ...a, o: 1, real: a.o }); rise(a.o); }
function look0({ o, z, fold, real = o }) {
  const lean = f => { if (!SC || !SC.lean) return f.pos; const d = f.pos.distanceTo(f.target); return f.target.clone().add(new THREE.Vector3(0, -Math.cos(SC.lean) * d, Math.sin(SC.lean) * d)); };
  if (SC && SC.low) { const e = o * (1 - z), a = SC.low, b = SC.sun; sun.position.set(mix(a[0], b[0], e), mix(a[1], b[1], e), mix(a[2], b[2], e)); }   // a lower sun on the closed book: a longer shadow
  const up0 = turn ? Math.sin(PI * clamp(turn.t)) : 0; if (SC && SC.low) table.material.opacity = mix(.62, .4, o * (1 - z)) * (1 - .45 * up0);
  const pos = new THREE.Vector3(), tg = new THREE.Vector3(), up = turn ? Math.sin(PI * clamp(turn.t)) : 0;
  const page = { pos: shots.left.pos.clone().lerp(shots.right.pos, sideK), target: shots.left.target.clone().lerp(shots.right.target, sideK) };
  if (SC) { const g = shots[goal()]; if (!eye.pos || nearK < .002 || calm) { eye.pos = g.pos.clone(); eye.target = g.target.clone(); } page.pos = eye.pos.clone(); page.target = eye.target.clone(); { const dz = C + mix(heapOf(-1, LEAF), heapOf(1, LEAF), sideK) - (C + T * .7); page.pos.z += dz; page.target.z += dz; } }
  if (SC) { const pin = near && innerWidth < 700, a = shots.front, b = pin ? shots.front : shots.flat; dcam.position.copy(a.pos).lerp(b.pos, o).lerp(shots.back.pos, z); tg.copy(a.target).lerp(b.target, o).lerp(shots.back.target, z); dcam.lookAt(tg); dcam.updateMatrixWorld(); deskAt.copy(tg); apart = smooth(clamp(o * 1.35)) * (1 - z * .95); }
  const k = smooth(nearK) * (1 - (SC ? .22 : .92) * smooth(up * 1.25)) * o * (1 - z);
  pos.copy(lean(shots.front)).lerp(shots.spread.pos, o).lerp(lean(shots.back), z).lerp(page.pos, k);
  tg.copy(shots.front.target).lerp(shots.spread.target, o).lerp(shots.back.target, z).lerp(page.target, k);
  pos.sub(tg).multiplyScalar((1 + (SC ? 0 : .03) * up) / zoom); tg.x += panX + fold * o * (1 - z); tg.y += panY;   // the fold stays in the middle
  cam.position.copy(pos.add(tg)); cam.lookAt(tg); cam.updateMatrixWorld(); if (INPAGE && !o && !z) { const a = new THREE.Vector3(-W / 2 - OV, -H / 2 - OV, 0).project(cam), b = new THREE.Vector3(W / 2 + OV, -H / 2 - OV, 0).project(cam); self.shut = [(1 + a.x) / 2 * vw, (1 + b.x) / 2 * vw, (1 - a.y) / 2 * vh]; } if (SC) { garnish(); const s = smooth(clamp(real * 2 - 1)) * (1 - z); under.visible = s > .01; under.material.opacity = s * .9; { const q = clamp(1 - real * 2.4) + clamp(z * 2.4 - 1.4); lies.visible = q > .01; lies.material.opacity = clamp(q) * .95; } if (BAN) { v3.set(0, H / 2, C + T).project(cam); const q = $('band'), a = clamp(((1 - v3.y) / 2 * vh - BAN * .8) / (BAN * .2) + 1) * clamp(1 - (zoom - 1) * 6); q.style.opacity = a * .999; q.style.visibility = a ? '' : 'hidden'; q.classList.toggle('shut', INPAGE && o < .5); } }
}

const goal2 = () => (SC ? goal() + zoom.toFixed(2) + (brass.next?.visible || '') + (brass.open?.visible || '') : '');
function layers() {                                                       // the desk, then the book, then the brass
  if (!SC) return gl.render(scene, cam); const need = gl.shadowMap.needsUpdate; gl.shadowMap.needsUpdate = false; gl.clear(); RISE < 1 ? gl.render(roomS, cam) : gl.render(deskS, dcam); gl.clearDepth(); gl.shadowMap.needsUpdate = need; const k = SC.banner ? smooth(DEEP()) : 0; LEDGE = k > .002 ? Math.max(0, mix(vh, shots.floor, k) - SH) : 1e9; { const d = DEEP() > .03; if (d && !wasDeep && SH > 0) scrollTo({ top: BH, behavior: 'smooth' }); wasDeep = d; } v3.set(0, -H / 2 - OV, 0).project(cam); if (k > .002 && (1 - v3.y) / 2 * vh > LEDGE + 3) { gl.setScissor(0, vh - LEDGE, vw, LEDGE); gl.setScissorTest(true); } gl.render(scene, cam); gl.setScissorTest(false); if (RISE < 1) { over(); still(); } gl.clearDepth(); gl.render(brassS, dcam);
  if (SC.banner) { v3.set(0, -H / 2 - OV, 0).project(cam); const l = $('ledge').style; l.opacity = k > .5 && (1 - v3.y) / 2 * vh > LEDGE + 3 ? (k - .5) * 2 : 0; l.top = Math.min(vh, LEDGE) + 'px'; document.documentElement.classList.toggle('deep', zoom > 1.02); }
}
function fabric() { if (!SC?.banner || K !== 1) return; const open = clothAt.open, low = ROOM ? frame0().low : open, rest = ROOM && cur === 0 && !turn && RISE === 0, way = Math.round((rest ? low : open) + clothAt.f - vh), at = rest ? 0 : Math.round((low - open) * (1 - RISE)); if (way !== clothAt.way) { clothAt.way = way; document.documentElement.style.setProperty('--way', way + 'px'); } if (at !== clothAt.at) { clothAt.at = at; $('foot').style.transform = at ? `translateY(${at}px)` : ''; } }
function show3() {                                                       // the same book and the same turn, once for each version
  look(pose()); fabric(); brassy.more = SC && SC.arrows && brassy(); const at = turn || brassy.more ? '' : cur + '/' + cw + '/' + goal2(); if (!at || peek || at !== shaded) gl.shadowMap.needsUpdate = true; shaded = at; gl.clear();
  for (let v = 0; v < K; v++) { const y = v * ch - sy; if (K > 1 && (y > vh + ch * .3 || y < -ch * 1.3)) { marks(v, true); continue; } gl.clearDepth(); seat(v); dress(v); layers(); marks(v); }
  if (K > 1) { seat(1); row(); } arrow();
}
let told = null;
function arrow() {                                                       // the row under the book: back, Beginning, Contents, forward
  if (INPAGE && told !== (want > 0)) { told = want > 0; parent.postMessage({ book: told ? 'open' : 'closed' }, '*'); if (!told) scrollTo(0, 0); setTimeout(() => { plan(); draw(); }, 0); }
  $('prev').disabled = $('first').disabled = want === 0; $('next').disabled = want === LAST; $('nextWord').textContent = want === 0 ? 'Open the book' : 'Next page'; document.documentElement.classList.toggle('closed', want === 0); $('toc').disabled = want === placeOf(TOC);
}
// ---------- drawing, only while something moves
let then = 0, asked = false;
const draw = () => { if (!asked) { asked = true; requestAnimationFrame(frame); } };
function frame(now) {
  asked = false; if (!shots) return;
  const dt = Math.min(.05, (now - then) / 1000 || .016);
  if (K > 1) { clearTimeout(settle); if (then && now - then > 45) slowed++; else if (then) slowed = Math.max(0, slowed - .25); if (slowed > 3 && !rough) sharp(true); }
  then = now; let more = false;
  if (turn && !turn.held) {
    const speed = turn.a === 0 && ROOM ? .4 : turn.a === 0 || turn.b === LAST ? .75 : want !== turn.goal ? 1.7 : .92;
    turn.t = calm ? turn.to : turn.to ? Math.min(1, turn.t + dt * speed) : Math.max(0, turn.t - dt * speed);
    more = true;
    if (turn.t === turn.to) { cur = turn.to ? turn.b : turn.a; turn = null; if (near) { const n = nums(cur); side = aimSide ?? (turnedBack ? 1 : 0); if (!n[side]) side = 1 - side; } aimSide = null; if (SC) bit = turnedBack ? bits() : 0; land(); }
  }
  const glide = (v, t) => (calm || Math.abs(t - v) < .002 ? t : (more = true, v + (t - v) * (1 - Math.exp(-dt * 7))));
  if (SC) { const g = goal(), to = g === 'spread' ? 0 : 1, soft = (v, t, r) => (calm || Math.abs(t - v) < .002 ? t : (more = true, v + (t - v) * (1 - Math.exp(-dt * r)))); nearK = soft(nearK, to, 7);
    if (eye.pos && to) { const a = 1 - Math.exp(-dt * 4.5), s = shots[g]; if (eye.pos.distanceTo(s.pos) > .01) more = true; eye.pos.lerp(s.pos, a); eye.target.lerp(s.target, a); } }
  else nearK = glide(nearK, near ? 1 : 0); sideK = glide(sideK, side);
  for (const f of films) {
    f.k = glide(f.k, f.shown ? 1 : 0); if (f.g !== f.open) { f.g = calm ? f.open : clamp(f.g + (f.open ? dt : -dt) / 1.3); more = true; }
    if (!f.open && !f.g && f.closed && f.shown) { f.shown = false; more = true; }
  }
  lifted.k = glide(lifted.k || 0, lifted.i ? 1 : 0);
  if (slide) { const k = 1 - Math.exp(-dt * 9); sx += (slide[0] - sx) * k; sy += (slide[1] - sy) * k; if (Math.hypot(slide[0] - sx, slide[1] - sy) < .6) { [sx, sy] = slide; slide = null; keepPlace(); } more = true; }
  if (push && !grab) { sx -= push[0] * dt; sy -= push[1] * dt; hold(); const k = Math.exp(-dt * 4); push = [push[0] * k, push[1] * k]; if (Math.hypot(...push) < 12) { push = null; keepPlace(); } more = true; }
  show3(); tools(); self.wordsMove?.();
  if (!peeked && SC && cur === 0 && !turn) setTimeout(hello, 900); if (more || brassy.more) draw(); else { then = 0; if (rough) settle = setTimeout(() => { if (turn || grab) return; sharp(false); show3(); tools(); slowed = 3; }, 300); }
}
function marks(v = 0, away) {                                                     // page numbers on the table under each page
  const show = !SC && !away && !turn && nearK < .3 && zoom < 1.05 && cur > 0 && cur < LAST, n = nums(cur);
  [['nl', 0, -W / 2], ['nr', 1, SPLIT ? 0 : W / 2]].forEach(([id, i, x]) => {
    const el = document.querySelectorAll('.' + id)[v]; el.style.opacity = show && n[i] ? 1 : 0; if (!show) return;
    el.textContent = !n[i] ? '' : !BOOK.versions?.[n[i]] ? n[i] : n[i] + (v && BOOK.versions[n[i]][v - 1] ? 'ABC'[v] : 'A'); v3.set(x, -H / 2 - OV, 0).project(cam);
    el.style.left = (v3.x + 1) / 2 * vw + 'px'; el.style.top = (1 - v3.y) / 2 * vh + (K > 1 ? 2 : 6) + 'px';
  });
}

// ---------- turning
let turnedBack = false, aimSide = null;                                  // which page to come close to after a turn
const need = s => [...new Set(Array.from({ length: K }, (_, v) => [L(s, v), R(s, v)]).flat())].filter(Boolean);
const eased = () => { zoom = 1; panX = panY = 0; };
async function begin(b, held) {                                          // one turn from cur to b
  busy = true; const a = cur;
  const slow = setTimeout(() => { $('wait').textContent = 'Loading pages'; $('wait').style.opacity = 1; }, 400);
  await Promise.all([...need(a), ...need(b)].map(pic));
  clearTimeout(slow); $('wait').style.opacity = 0; busy = false;
  hot(null); hush(); turnedBack = b < a; if (!SC) eased(); if (SC) { clearTimeout(leaning); lean = false; }
  turn = { a: Math.min(a, b), b: Math.max(a, b), t: b > a ? 0 : 1, to: b > a ? 1 : 0, goal: want, held };
  draw();
}
function step() {                                                        // covers always open and close by themselves
  if (turn || busy || cur === want) return;
  let b = want;
  if (cur === 0) b = 1; else if (cur === LAST) b = LAST - 1; else if (want === 0 && cur !== 1) b = 1; else if (want === LAST && cur !== LAST - 1) b = LAST - 1;
  begin(b);
}
const EMPTY = K > 1 && P.length % 2;                                     // three books: the empty back of the last page is passed over
function go(s) { if (EMPTY && s === LAST - 1) s = s > want ? LAST : LAST - 2; want = clamp(s, 0, LAST); label(); step(); }
function land() {
  if (EMPTY && cur === want && cur === LAST - 1) want = turnedBack ? LAST - 2 : LAST;
  if (SC && pressed && (cur === 0 || cur === LAST) && cur === want) { pressed = near = false; eased(); } label(); if (cur !== want) return step();
  const keep = new Set([BOOK.front, BOOK.back, BOOK.spine]);
  for (const s of [cur, cur + 1, cur - 1, cur + 2]) if (s >= 0 && s <= LAST) need(s).forEach(n => { keep.add(n); pic(n); });
  tidy(keep); films_(); keepPlace(); if (SC) { lookSoon(); voiceHere(); soundWords(); } try { history.replaceState(null, '', cur ? '#page-' + (nums(cur)[1] || nums(cur)[0] || 'end') : '#cover'); } catch {}
}
function forward() { if (SC && near && !turn && cur === want && bit < bits()) { bit++; if (!pressed) eased(); draw(); return; } if (SC) bit = 0; if (near && !turn && side === 0 && nums(cur)[1]) { side = 1; eased(); label(); films_(); draw(); } else go(want + 1); }
function backward() { if (SC && near && !turn && bit > 0) { bit--; if (!pressed) eased(); draw(); return; } if (near && !turn && side === 1 && nums(cur)[0]) { side = 0; eased(); label(); films_(); draw(); } else go(want - 1); }
function setNear(on, s) { if (K > 1 || SC) return; near = on; if (s !== undefined) side = nums(cur)[s] ? s : 1 - s; eased(); label(); films_(); draw(); }
function label() {
  const n = nums(want).filter(Boolean), one = near && want === cur && nums(cur)[side];
  $('where').textContent = want === 0 ? 'Front cover' : want === LAST ? 'Back cover' : one ? 'Page ' + one : n.length > 1 ? `Pages ${n[0]} and ${n[1]}` : n.length ? 'Page ' + n[0] : 'Inside the cover';
  canvas.style.cursor = SC ? 'default' : K > 1 ? 'pointer' : near ? 'zoom-out' : 'zoom-in';
}

// ---------- hands: arrows, keys, drag a page over, tap to come closer, pinch or wheel to zoom
// full size: the whole screen where the browser allows it. In a side panel, the same book in a window of its own (book.json: address)
const full = $('full'); let canFull = document.fullscreenEnabled; const wide = () => !!document.fullscreenElement;
function fullness() { const own = !canFull && !INPAGE && /^https:/.test(BOOK.address || ''); full.hidden = !canFull && !own; if (own) { full.href = BOOK.address; full.target = '_blank'; full.rel = 'noopener'; } else full.removeAttribute('href'); full.title = own ? 'Opens the book in its own window' : ''; full.textContent = wide() ? 'Leave full screen' : own ? 'Open large' : 'Full screen'; }
full.onclick = async e => { if (full.href) return; e.preventDefault(); try { if (wide()) return await document.exitFullscreen(); const before = innerWidth * innerHeight; await document.documentElement.requestFullscreen(); await new Promise(r => setTimeout(r, 700));
  if (innerWidth * innerHeight < before * 1.08 && screen.availWidth * screen.availHeight > before * 1.3) { canFull = false; if (wide()) await document.exitFullscreen(); fullness(); }   // the app said yes and stayed small
  } catch { canFull = false; fullness(); } };
document.addEventListener('fullscreenchange', fullness); fullness();
$('next').onclick = forward; $('prev').onclick = backward; $('first').onclick = () => { if (aloud && !aloud.paused) pauseVoice(); if (scrollY > 2) scrollTo({ top: 0, behavior: 'smooth' }); while (zoom > 1.02) $('small').click(); go(0); }; $('toc').onclick = () => goPage(TOC);
function goPage(p) { aimSide = p % 2; go(p ? placeOf(p) : 0); if (cur === want && near) { side = p % 2; label(); films_(); draw(); } }
let typed = '', typing;                                                  // a page number typed on the keyboard opens that page
addEventListener('keydown', e => {
  if (popped) { if (e.key === 'Escape') popDown(); return; }
  if (read) { const f = { Escape: readShut, ArrowRight: () => readTurn(1), PageDown: () => readTurn(1), ArrowLeft: () => readTurn(-1), PageUp: () => readTurn(-1), '+': () => $('more2').click(), '=': () => $('more2').click(), '-': () => $('less').click(), a: () => K > 1 && $('abc').children[0].click(), b: () => K > 1 && $('abc').children[1].click(), c: () => K > 1 && $('abc').children[2].click() }[e.key]; if (f && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); f(); } return; }
  if (e.target.matches('select,input') || (e.key === ' ' && e.target.matches('button')) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^\d$/.test(e.key) && !e.target.closest?.('#vote')) { typed = (typed + e.key).slice(-3); clearTimeout(typing); typing = setTimeout(() => { const p = +typed; typed = ''; goPage(clamp(p, 0, P.length)); }, 900); return; }
  const k = { ArrowRight: forward, PageDown: forward, ArrowLeft: backward, PageUp: backward, Home: () => go(0), End: () => go(LAST), Escape: () => (K > 1 ? size > 1.05 && resize(1) : votes?.close() || (SC ? pressed ? release0() : (eased(), draw()) : setNear(false))),
    ...(K > 1 && { ArrowDown: () => moveTo(sx, (slide?.[1] ?? sy) + ch * .5), ArrowUp: () => moveTo(sx, (slide?.[1] ?? sy) - ch * .5), ' ': () => toBook((inMiddle() + 1) % K), a: () => toBook(0), b: () => toBook(1), c: () => toBook(2), '+': () => $('large').click(), '=': () => $('large').click(), '-': () => $('small').click() }) }[e.key];
  if (k) { e.preventDefault(); k(); }
});
// ---------- sound. book.json music: { src }. voice: { 13: { file, pages: { 13: second at which page 13 starts, 15: ... } } }, one file for each chapter. titles: { 13: [right edge of the title, color, top, bottom] }
function duduk(src, full = .8, rise = 2, fall = 3) {
  let a, ctx, gain, on = false, low = false, timer;
  const go = (v, s) => {                         // gain node, because iPhones ignore audio.volume
    const t = ctx.currentTime, g = gain.gain, now = g.value;
    g.cancelScheduledValues(t); g.setValueAtTime(now, t); g.linearRampToValueAtTime(v, t + s);
  };
  const level = () => low ? full * .3 : full;
  const m = {
    get on() { return on; }, onchange: null,
    toggle() { on ? m.stop() : m.play(); },
    play() {
      if (!a) {
        a = new Audio(src); a.loop = true;
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        gain = ctx.createGain(); gain.gain.value = 0;
        ctx.createMediaElementSource(a).connect(gain).connect(ctx.destination);
      }
      clearTimeout(timer); on = true; ctx.resume();
      const p = a.play(); if (p) p.catch(() => { on = false; m.onchange && m.onchange(false); });
      go(level(), rise); m.onchange && m.onchange(true);
    },
    stop() {
      if (!on) return; on = false; go(0, fall);
      timer = setTimeout(() => a.pause(), fall * 1000 + 100); m.onchange && m.onchange(false);
    },
    under(v) { low = v; if (on) go(level(), 1); },
    get _() { return { a, gain }; }
  };
  return m;
}

const tune = duduk(BOOK.music?.src), voice = new Audio(), VOICE = BOOK.voice || {}; let aloud = null, fading = 0; voice.preload = 'none';
const playing = () => !!aloud && !aloud.paused || tune.on, chapterOf = p => Object.values(VOICE).find(c => c.pages[p] !== undefined), titled = () => nums(cur).find(p => p && BOOK.titles?.[p] && chapterOf(p) && inView(p));
tune.onchange = soundWords;
function soundWords() { $('tune').setAttribute('aria-pressed', tune.on); $('tune').setAttribute('aria-label', tune.on ? 'Stop the music' : 'Play the music'); const q = $('aloud'); const r = !!aloud && !aloud.paused, from = readFrom(); q.hidden = !Object.keys(VOICE).length; q.disabled = !r && !from; q.setAttribute('aria-pressed', r); q.setAttribute('aria-label', r ? 'Pause the reading' : aloud && goesOn() ? 'Go on reading' : 'Read this chapter aloud'); q.title = r ? 'Pause' : 'Read aloud'; $('tune').title = tune.on ? 'Stop the music' : 'Music'; sayIcon(); }
// the page where the voice begins: the open page itself, or the chapter it belongs to. The cover reads the first chapter; the Appendix and the back cover have nothing to read
const firstOf = c => Math.min(...Object.keys(c.pages).map(Number)), goesOn = () => cur < 1 || nums(cur).some(p => p && aloud.c.pages[p] !== undefined);
function readFrom() {
  const all = Object.values(VOICE).sort((a, b) => firstOf(a) - firstOf(b)); if (!all.length || cur >= LAST) return 0; if (cur < 1) return firstOf(all[0]);
  const [l, r] = nums(cur), own = [near && side === 0 ? l : r, l, r].find(p => p && chapterOf(p)); if (own) return own; const p = r || l, last = BOOK.chapters?.findLast?.(c => c.page <= p)?.title; if (last === 'Appendix') return 0;
  return firstOf(all.findLast(c => firstOf(c) <= p) || all[0]);
}
const spokenAt = () => +Object.entries(aloud.c.pages).filter(([, t]) => t <= voice.currentTime + .05).sort((a, b) => b[1] - a[1])[0]?.[0] || 0, sameSpread = () => { const q = spokenAt(); return cur < 1 || nums(cur).some(n => n && (n === q || n === (q ^ 1) && aloud.c.pages[n] === undefined)); };
function readHere() { if (aloud && (!aloud.paused || goesOn() && sameSpread())) return pauseVoice(); const p = readFrom(); if (!p) return; aloud = null; if (!nums(cur).includes(p)) goPage(p); say(p); }
const reading = p => !!aloud && (aloud.p | 1) === (p | 1);              // the two facing pages belong together
function say(p) {                                                        // a tap on a title or its speaker: reads from there to the end of the chapter. The same tap again: stops
  const c = chapterOf(p); if (!c) return; if (reading(p)) return pauseVoice(); const t = p % 2 && c.pages[p - 1] !== undefined ? c.pages[p - 1] : c.pages[p], first = Math.min(...Object.values(c.pages)) === t;
  clearInterval(fading); voice.volume = 1; const same = aloud?.c === c; aloud = { c, p }; if (!same) { voice.src = c.url || c.file; voice.load(); } const mine = aloud;
  const to = () => { if (aloud !== mine) return; if (voice.seekable.length && voice.seekable.end(0) >= t) voice.currentTime = first ? 0 : t; else if (!c.url) fetch(c.file).then(r => r.blob()).then(b => { c.url = URL.createObjectURL(b); if (aloud === mine) { voice.src = c.url; voice.onloadedmetadata = () => { voice.onloadedmetadata = null; voice.currentTime = t; }; voice.play().catch(hushVoice); } }); };
  if (!first || same) { if (voice.readyState > 0) to(); else voice.onloadedmetadata = () => { voice.onloadedmetadata = null; to(); }; }
  voice.play().catch(e => { if (e.name !== 'AbortError') hushVoice(); }); tune.under(true); clearTimeout(leaning); lean = !near && canLean() && !whole; closerWord(); soundWords(); draw();
}
function fadeVoice() { let n = 9; clearInterval(fading); fading = setInterval(() => { voice.volume = Math.max(0, --n / 9); if (n <= 0) { clearInterval(fading); voice.pause(); } }, 50); }   // counted, because iPads ignore audio.volume
function hushVoice() { if (!aloud) return; aloud = null; tune.under(false); soundWords(); fadeVoice(); }
function pauseVoice() {                                                  // pause, and on again from the same word
  if (!aloud) return; aloud.paused = !aloud.paused; tune.under(!aloud.paused);
  if (aloud.paused) fadeVoice(); else { clearInterval(fading); voice.volume = 1; voice.play().catch(e => { if (e.name !== 'AbortError') hushVoice(); }); }
  soundWords();
}
voice.onended = () => { aloud = null; tune.under(false); soundWords(); };
voice.ontimeupdate = () => {                                             // the pages turn along with the voice
  if (!aloud || aloud.paused || turn || voice.seeking) return; const e = Object.entries(aloud.c.pages).map(([p, t]) => [+p, t]).sort((a, b) => a[1] - b[1]), now = voice.currentTime, i = Math.max(0, e.findLastIndex(x => x[1] - 1.5 <= now)), p = e[i][0];
  if (p > aloud.p) { const with_ = nums(cur).some(reading); aloud.p = p; if (with_) { bit = 0; goPage(p); } soundWords(); return; }   // the book turns along only while the reader is on the page being read
  if (near && kindOf(p) === 's' && nums(cur)[side] === p) { const end = e[i + 1]?.[1] || voice.duration || 1e9, b = (now - e[i][1]) / (end - e[i][1]) > .6 ? 1 : 0; if (b && !aloud.shown) { aloud.shown = p; bit = 1; draw(); } if (aloud.shown !== p) aloud.shown = 0; }
};
function voiceHere() { if (!aloud) return; if (nums(cur).some(reading) && !aloud.paused && !near && canLean()) { lean = !whole; closerWord(); } soundWords(); }   // the reader may turn anywhere: the voice goes on until pause or another chapter
function sayIcon() {
  const el = $('say'), p = 0; el.hidden = !p; if (!p) return; const [r, color, t = .25, b = .2875, l = .1428] = BOOK.titles[p], d = { page: p }, A = onCard(d, l, t), B = onCard(d, r, b), h = B[1] - A[1], g = h * .42, s = h * 1.12;
  if (A[0] > vw || B[0] + g + s < 0) { el.hidden = true; return; }
  el.style.cssText = `left:${A[0]}px;top:${A[1] - h * .35}px;width:${B[0] - A[0] + g + s + h * .3}px;height:${h * 1.7}px;color:${color};--s:${s}px;--g:${h * .3}px`; el.setAttribute('aria-pressed', reading(p) && !aloud.paused);
  el.setAttribute('aria-label', (reading(p) ? aloud.paused ? 'Go on reading ' : 'Pause ' : 'Read aloud: ') + ((BOOK.chapters || []).filter(c => c.page <= p).at(-1)?.title || 'this page'));
}
if (SC) {
  if (SC.arrows) { $('openBar').onclick = $('goNext').onclick = forward; window.openBook = () => { document.querySelectorAll('.gmenu[open]').forEach(m => m.open = false); if (scrollY > 2) scrollTo({ top: 0, behavior: 'smooth' }); if (cur === 0 && !turn) forward(); }; $('goPrev').onclick = backward; }
  if (SC.title === false) $('name').style.display = 'none';
  if (SC.banner && K === 1) { const s = document.createElement('style'); s.textContent = SC.banner.css; document.head.append(s); $('band').innerHTML = SC.banner.html; const g = $('band').querySelector('.gmenu'); if (g) { for (const a of g.querySelectorAll('a')) { a.target = INPAGE || /(^|\.)10xdubai\.org$/.test(location.hostname) ? '_top' : '_blank'; a.rel = 'noopener'; a.onclick = () => { g.open = false; }; } for (const k of ['keydown', 'pointerdown', 'wheel']) g.addEventListener(k, e => { if (g.open) e.stopPropagation(); }, { passive: true }); } $('band').hidden = $('foot').hidden = false; }
  $('eye').onclick = () => { clearTimeout(leaning); lean = !lean; whole = !lean; eased(); closerWord(); draw(); };
  $('sizes').hidden = false; $('closer').hidden = true; const zoomTo = z => { clearTimeout(leaning); if (z < .99 && zoom < 1.02 && pressed) return release0(); zoom = clamp(z, 1, 5); if (zoom < 1.02) eased(); bounds(); draw(); }; $('large').onclick = () => zoomTo(zoom * 1.3); $('small').onclick = () => zoomTo(zoom / 1.3);
  $('tune').hidden = !BOOK.music; $('aloud').onclick = readHere; 
  $('tune').onclick = () => tune.toggle(); $('say').onclick = () => { const p = titled(); if (p) say(p); };
  $('sound').addEventListener('click', () => { if (sound) { tune.stop(); if (aloud && !aloud.paused) pauseVoice(); } });
  document.documentElement.classList.add('desk'); $('name').textContent = SC.name || '10X Dubai'; soundWords();
}
if (K > 1) {
  $('to').hidden = $('sizes').hidden = false; [...$('to').querySelectorAll('button')].forEach((b, i) => b.onclick = () => toBook(i));
  $('large').onclick = () => resize(size < .99 && size * 1.3 > 1 ? 1 : size * 1.3); $('small').onclick = () => resize(size > 1.01 && size / 1.3 < 1 ? 1 : size / 1.3);
}
const fingers = new Map(); let push = null, grab = null, pinch = null;
const worldPer = () => 2 * cam.position.z * Math.tan(cam.fov * PI / 360) / ch;
const bounds = () => { panX = clamp(panX, -W, W); panY = clamp(panY, -H / 2, H / 2); };
canvas.onpointerdown = e => {
  canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: zoom, s: size, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; if (grab?.turning && turn) release(); grab = null; }
  else if (fingers.size === 1) grab = { x: e.clientX, y: e.clientY, px: panX, py: panY, sx, sy, at: performance.now() }; slide = push = null;
};
canvas.onpointermove = e => {
  if (!fingers.has(e.pointerId)) { if (e.clientY > LEDGE) { hot(null); canvas.style.cursor = 'default'; return; } hover(e); const l = linkAt(e); hot(l, e); canvas.classList.toggle('link', !!l?.press); canvas.style.cursor = SC ? 'default' : l || onCheck(e) || onIdea(e) || pictureAt(e) ? 'pointer' : K > 1 ? 'pointer' : near ? 'zoom-out' : 'zoom-in'; return; } fingers.set(e.pointerId, e);
  if (pinch && fingers.size === 2) { if (K > 1) { const [a, b] = [...fingers.values()], x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2; sx -= x - pinch.x; sy -= y - pinch.y; pinch.x = x; pinch.y = y; resize(pinch.s * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.d, x, y); return; } const [a, b] = [...fingers.values()]; zoom = clamp(pinch.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.d, 1, 5); draw(); return; }
  if (!grab) return;
  const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
  if (zoom > 1.05 && !grab.turning) { if (Math.hypot(dx, dy) > 4) grab.moved = true; const w = worldPer(); panX = grab.px - dx * w; panY = grab.py + dy * w; bounds(); draw(); return; }
  if (K > 1 && !grab.turning) {                                          // up and down moves the table. Sideways turns the pages, and moves the table when the book is wider than the window
    if (!grab.pan && Math.hypot(dx, dy) > 6 && (size > 1.01 || Math.abs(dy) > Math.abs(dx))) grab.pan = grab.moved = true;
    if (grab.pan) { const t = performance.now(), d = Math.max(1, t - (grab.t || grab.at)), k = Math.min(1, d / 60), g = grab; g.v = [mix(g.v?.[0] || 0, (dx - (g.dx || 0)) / d * 1000, k), mix(g.v?.[1] || 0, (dy - (g.dy || 0)) / d * 1000, k)]; g.t = t; g.dx = dx; g.dy = dy; sx = g.sx - dx; sy = g.sy - dy; hold(); canvas.style.cursor = 'grabbing'; draw(); return; }
  }
  if (!grab.moved && Math.abs(dx) > 12) {
    grab.moved = true;
    const b = cur + (dx < 0 ? 1 : -1);
    if (!turn && !busy && cur === want && b >= 0 && b <= LAST) { grab.turning = true; grab.go = b; want = b; begin(b, true).then(() => { if (!grab?.turning && turn?.held) turn.held = false, draw(); }); }
  }
  if (grab.turning && turn?.held) { const k = clamp(Math.abs(dx) / Math.min(vw * .62, 900)); const fwd = grab.go > cur; turn.t = (fwd ? dx < 0 : dx > 0) ? (fwd ? k : 1 - k) : (fwd ? 0 : 1); draw(); }
};
function release() {
  if (!turn) return; const fwd = turn.a === cur, done = fwd ? turn.t : 1 - turn.t, quick = performance.now() - grab.at < 350;
  if (done < .3 && !quick) { turn.to = fwd ? 0 : 1; want = cur; turn.goal = want; label(); } else label();
  turn.held = false; draw();
}
canvas.onpointerup = canvas.onpointercancel = e => {
  fingers.delete(e.pointerId); if (pinch) { if (!fingers.size) pinch = null; grab = null; return; }
  const g = grab; if (!g) return; if (!g.moved && !g.turning && !g.pan && e.clientY > LEDGE) { grab = null; return; }
  if (g.pan) { grab = null; canvas.style.cursor = 'pointer'; if (!calm && performance.now() - g.t < 60 && Math.hypot(...g.v) > 80) push = g.v; else keepPlace(); draw(); return; }
  if (g.turning) release();
  else if (!g.moved && e.type === 'pointerup') {
    const r = e.clientX + (K > 1 ? sx : 0) > cw / 2 ? 1 : 0;
    const link = linkAt(e), picture = link || onCheck(e) || onIdea(e) ? null : pictureAt(e); hot(null);
    if (link) { grab = null; return follow(link); } if (picture && (!SC || picture.video)) { grab = null; return popUp(picture); }
    if (SC && cur > 0 && cur < LAST) { grab = null; const t = onCheck(e), p = pageAt(e), up = riseAt(e, true); if (t) return votes.tick(t.id); if (!p) { drop(); return release0(); } if (e.pointerType !== 'mouse' && !near && up && lifted.i !== up) { drop(); return raise(up); } return press(e, p); }
    const p = cur > 0 && cur < LAST && pageAt(e); if (p && !onCheck(e) && !onIdea(e) && (K > 1 || (!BOOK.ideas?.some(i => i.page === p) && zoom < 1.05))) { grab = null; return K > 1 ? closer(e) : readOpen(bookAt(e), p); }   // a tap on the text: read it large
    if (K > 1) { grab = null; return r || cur === 0 ? forward() : backward(); }
    const idea = onIdea(e), check = onCheck(e), rise = riseAt(e, true); if (lifted.i && !rise) { drop(); } else if (rise && !check) { if (lifted.i !== rise) { drop(); raise(rise); } } else if (check) votes.tick(check.id); else if (idea) votes.open(idea.id); else if (cur === 0) go(1); else if (cur === LAST) go(LAST - 1); else if (zoom > 1.05) { eased(); draw(); } else setNear(!near, near ? side : r);
  }
  grab = null;
};
canvas.onpointerleave = e => { hot(null); if (e.pointerType !== 'mouse' || e.relatedTarget?.closest?.('#lift,#say,#words,#ask')) return; drop(); };
if (K > 1) canvas.addEventListener('wheel', e => {                         // the wheel moves the table, with Ctrl or a pinch on a trackpad it changes the size
  const u = e.deltaMode ? 30 : 1; if (e.ctrlKey || e.metaKey) { e.preventDefault(); return resize(size * Math.exp(-clamp(e.deltaY * u, -120, 120) * .006), e.clientX, e.clientY); }
  const x = sx, y = sy; push = slide = null; sx += (e.shiftKey ? e.deltaY : e.deltaX) * u; sy += (e.shiftKey ? 0 : e.deltaY) * u; hold(); if (x === sx && y === sy) { if (!INPAGE) e.preventDefault(); return; } e.preventDefault(); draw(); clearTimeout(resting); resting = setTimeout(keepPlace, 300);
}, { passive: false });
let resting;
if (K === 1) canvas.addEventListener('wheel', e => { const u = e.deltaMode ? 30 : 1; if (e.ctrlKey || e.metaKey || !SC?.banner) { e.preventDefault(); if (turn) return; zoom = clamp(zoom * Math.exp(-clamp(e.deltaY * u, -120, 120) * (e.ctrlKey ? .006 : .0015)), 1, 5); if (zoom < 1.02) eased(); draw(); return; }
  if (zoom > 1.05) { e.preventDefault(); const w = worldPer(); panX += (e.shiftKey ? e.deltaY : e.deltaX) * u * w; panY -= (e.shiftKey ? 0 : e.deltaY) * u * w; bounds(); draw(); } }, { passive: false });
if (K === 1) addEventListener('scroll', () => { if (!shots || !SC?.banner || Math.round(scrollY) === Math.round(GONE)) return; drop(); plan(); draw(); }, { passive: true });
addEventListener('resize', () => { if (popped) popDown(); if (!shots) return; const x = (sx + vw / 2) / cw, y = (sy + uh / 2) / ch; if (K > 1) { vw = innerWidth; vh = innerHeight; uh = vh - BAR; sized(); sx = x * cw - vw / 2; sy = y * ch - uh / 2; } plan(); draw(); });
const fromHash = () => { const m = /^#page-(\d+)$/.exec(location.hash); const i = ideaHash(); return i ? placeOf(i.page) : m ? placeOf(clamp(+m[1], 1, BOOK.pages.length)) : 0; };
const ideaHash = () => { const m = /^#idea-(\d+)$/.exec(location.hash); return m && votes?.idea(+m[1]); };   // #idea-57 opens its page and its vote
addEventListener('hashchange', () => go(fromHash()));

// ---------- start
// book.json open: { page, id } turns the reader's book to that page, once for each id. After that the book opens where it was left.
const kept = (() => { try { return JSON.parse(localStorage.getItem('place')); } catch { return null; } })(), sent = BOOK.open?.id;
const opened = () => (BOOK.open.page ? placeOf(BOOK.open.page) : 0);     // page 0 is the front cover
const s0 = sent && kept?.sent !== sent ? opened() : fromHash() || (location.hash !== '#cover' && kept?.at > 0 && kept.at < LAST ? kept.at : 0), asked0 = ideaHash();
const art = await Promise.all([BOOK.front, BOOK.back, BOOK.spine].map(pic)); await Promise.all(need(s0).map(pic));
if (K > 1) { vw = innerWidth; vh = innerHeight; uh = vh - BAR; if (kept?.size && !(sent && kept.sent !== sent)) size = kept.size; sized(); if (kept?.look && !(sent && kept.sent !== sent)) { sx = kept.look[0] * cw - vw / 2; sy = kept.look[1] * ch - uh / 2; } hold(); }
if (SC) { await furnish(); await settle0(); } makeCase(art); plan(); cur = want = s0; label(); land(); $('wait').style.opacity = 0; draw(); if (asked0) { side = asked0.page % 2; tools(); votes.open(asked0.id); }
if (K === 1 && !SC && (sent && kept?.sent !== sent ? BOOK.open.zoom : kept?.zoom && kept.at === s0)) { const fresh = kept?.sent !== sent, p = fresh ? BOOK.open.page : nums(s0)[kept.zoom[1]]; readOpen(fresh ? 0 : clamp(kept.zoom[0], 0, K - 1), p || undefined); }   // open: { zoom: true } starts large; a book left large opens large
const saved = self.claude?.hot; saved?.snapshot?.(() => ({ at: cur, sent })); saved?.ready?.(d => { if (!d?.at) return; if (sent && d.sent !== sent) go(opened()); else if (d.at !== cur) go(d.at); });
// an open book looks for a newer save and loads it by itself, once for each save; the place in the book is kept
async function newer() {
  if (document.hidden || read || turn || busy || grab || popped || !$('vote').hidden || films.some(f => f.state === 'playing') || playing()) return;
  try {
    const r = await fetch('book.json', { cache: 'no-store' }), now = r.ok ? await r.text() : asLoaded; if (now === asLoaded || turn || busy) return; JSON.parse(now);
    let h = 5381; for (let i = 0; i < now.length; i++) h = (h * 33 + now.charCodeAt(i)) | 0;
    if (sessionStorage.getItem('newer') === String(h)) return; sessionStorage.setItem('newer', h); location.reload();
  } catch {}
}
setInterval(newer, 20000); document.addEventListener('visibilitychange', newer); addEventListener('focus', newer);
if (location.hostname === 'localhost') self.bookTest = {                 // for test pictures only
  go: s => { want = cur = s; turn = null; return Promise.all(need(s).map(pic)).then(() => { label(); land(); show3(); draw(); }); },
  at: async (a, b, t) => { await Promise.all([...need(a), ...need(b)].map(pic)); cur = want = a; turn = { a, b, t, to: 1, held: true, goal: b }; show3(); },
  toEnd: t => { const f = films[0], v = f.reels[0].v; v.currentTime = v.duration - t; },
  spot: (p, u, v, k) => seated(k, () => onPage({ page: p }, u, v)),  link: (x, y) => linkAt({ clientX: x, clientY: y })?.url,
  near: (n, s) => { near = n; side = sideK = s; nearK = n ? 1 : 0; }, voice, goal: () => goal(), state: () => ({ size, sx, sy, cw, ch, vw, uh, cur, want, near, side, zoom, turning: !!turn, sound, films: films.map(f => ({ page: f.page, state: f.state, g: f.g, part: f.part, k: f.k, time: f.reels?.[0].v.currentTime, muted: f.reels?.[0].v.muted })) }) };
  if (K === 1 && !SPLIT && self.Words) { const inside = () => (turn || cur !== want || cur < 1 || cur >= LAST || popped ? null : nums(cur).filter(p => p));
    self.ASK = { title: "10X Dubai", place: () => { const s = document.getSelection(), l = s.anchorNode?.parentElement?.line; return l ? 'page ' + l[0] : ''; }, url: () => 'https://10xdubai.org/text/' + (document.getSelection().anchorNode?.parentElement?.line ? '#page-' + document.getSelection().anchorNode.parentElement.line[0] : '') };
    self.Words('words.json', { canvas, pages: inside, card: () => (near || turn ? null : lifted.i || performance.now() - (lifted.gone || -1e4) < 390 && lifted.old || null), at: (p, u, v) => onCard({ page: p }, u, v) }).then(draw); }
})();
