// Scenes for the featured themes, in the same spirit as the winter decorations: something hanging
// along the top, gentle moving details, a ground band and an illustration in each bottom corner.
// Everything is decorative only (hidden from screen readers, never clickable). seasonal-decor.mjs
// puts the markup on the page; hub.css styles and animates it and stops the motion for people who
// prefer reduced motion.
const SVG = 'http://www.w3.org/2000/svg';
const W = 1600, SWAG = 200;
const f = n => n.toFixed(1);
function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];
const sag = (depth = 20, top = 12) => x => top + depth * Math.sin(Math.PI * ((((x % SWAG) + SWAG) % SWAG) / SWAG));
const swagPath = y => { let d = `M-10 ${f(y(-10))}`; for (let x = -6; x <= W + 10; x += 4) d += ` L${x} ${f(y(x))}`; return d; };
const band = (inner, defs = '') => `<div class="decor-top"><svg class="decor-garland" viewBox="0 0 ${W} 80" preserveAspectRatio="xMidYMin slice" xmlns="${SVG}" aria-hidden="true"><defs>${defs}</defs>${inner}</svg></div>`;
const corner = (side, viewBox, inner, extra = '') => `<svg class="decor-corner decor-${side} ${extra}" viewBox="${viewBox}" xmlns="${SVG}" aria-hidden="true">${inner}</svg>`;

// ---------- Moving details ----------
// Each <i> is positioned and animated by CSS; the numbers here just make every one a little different.
function particles(kind, count, make) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const s = make(i);
    out += `<i class="${s.cls || ''}" style="${Object.entries(s.style).map(([k, v]) => `${k}:${v}`).join(';')}"></i>`;
  }
  return `<div class="decor-fx decor-${kind}">${out}</div>`;
}
const r = (a, b) => a + Math.random() * (b - a);
const falling = (kind, count, size, extra = () => ({})) => particles(kind, count, () => {
  const d = r(14, 26);
  return { style: { left: `${f(r(-5, 100))}%`, width: `${f(size * r(.7, 1.3))}px`, height: `${f(size * r(.5, .8))}px`, 'animation-duration': `${f(d)}s`, 'animation-delay': `${f(-r(0, d))}s`, '--drift': `${f(r(-120, 120))}px`, '--sway': `${f(r(20, 60))}px`, '--spin': `${f(r(-540, 540))}deg`, opacity: f(r(.6, 1)), ...extra() } };
});
const rising = (kind, count, min, max) => particles(kind, count, () => {
  const d = r(12, 26), size = r(min, max);
  return { style: { left: `${f(r(0, 100))}%`, width: `${f(size)}px`, height: `${f(size)}px`, 'animation-duration': `${f(d)}s`, 'animation-delay': `${f(-r(0, d))}s`, '--sway': `${f(r(-40, 40))}px`, '--o': f(r(.45, .95)) } };
});
const twinkles = (kind, count, min, max, area = [0, 100]) => particles(kind, count, () => {
  const size = r(min, max);
  return { style: { left: `${f(r(0, 100))}%`, top: `${f(r(...area))}%`, width: `${f(size)}px`, height: `${f(size)}px`, 'animation-duration': `${f(r(2.4, 5))}s`, 'animation-delay': `${f(-r(0, 5))}s` } };
});
// Something that travels across the screen (clouds, birds, fish, butterflies, a plane).
const traveller = (cls, svg, { top, duration, delay = 0, scale = 1, reverse = false }) =>
  `<div class="decor-travel ${reverse ? 'decor-reverse' : ''}" style="top:${top}%;animation-duration:${duration}s;animation-delay:${-delay}s"><div class="${cls}" style="--scale:${scale}">${svg}</div></div>`;

const CLOUD = `<svg viewBox="0 0 200 90" xmlns="${SVG}"><path d="M30 80 C 6 80 4 52 28 50 C 26 26 62 20 72 38 C 80 10 128 8 134 40 C 156 26 186 40 176 62 C 196 66 192 80 172 80 Z" fill="currentColor"/></svg>`;
const BIRD = `<svg viewBox="0 0 40 20" xmlns="${SVG}"><path class="decor-wings" d="M2 12 Q 10 2 20 12 Q 30 2 38 12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`;
const flock = (top, duration, delay, scale) => traveller('decor-birds', `<div class="decor-bird">${BIRD}</div><div class="decor-bird" style="margin:-6px 0 0 28px">${BIRD}</div><div class="decor-bird" style="margin:-14px 0 0 -18px">${BIRD}</div>`, { top, duration, delay, scale });
const butterfly = (a, b) => `<svg viewBox="0 0 60 50" xmlns="${SVG}"><g class="decor-wing decor-wing-l"><path d="M30 24 C 18 2 0 4 4 18 C 6 26 18 28 30 26 Z" fill="${a}"/><path d="M30 27 C 18 30 8 40 14 46 C 20 50 28 40 30 29 Z" fill="${b}"/><circle cx="13" cy="15" r="3" fill="#fff" opacity=".7"/></g><g class="decor-wing decor-wing-r"><path d="M30 24 C 42 2 60 4 56 18 C 54 26 42 28 30 26 Z" fill="${a}"/><path d="M30 27 C 42 30 52 40 46 46 C 40 50 32 40 30 29 Z" fill="${b}"/><circle cx="47" cy="15" r="3" fill="#fff" opacity=".7"/></g><rect x="28.6" y="16" width="2.8" height="22" rx="1.4" fill="#3a2b44"/><path d="M30 17 q -4 -8 -8 -10 M30 17 q 4 -8 8 -10" stroke="#3a2b44" stroke-width="1.2" fill="none"/></svg>`;
const FISH = (body, fin) => `<svg viewBox="0 0 70 36" xmlns="${SVG}"><path d="M54 18 L 70 6 L 66 18 L 70 30 Z" fill="${fin}"/><ellipse cx="32" cy="18" rx="26" ry="13" fill="${body}"/><path d="M26 6 q 8 -6 16 0" fill="${fin}"/><path d="M40 8 q -6 10 0 20" stroke="#fff" stroke-width="3" fill="none" opacity=".55"/><circle cx="16" cy="15" r="3.4" fill="#fff"/><circle cx="15.4" cy="15" r="1.8" fill="#14202e"/></svg>`;
const STEAM = (x, y) => [0, 1, 2].map(i => `<path class="decor-steam" style="animation-delay:${i * 1.1}s" d="M${x + i * 14} ${y} c -8 -10 8 -18 0 -28 c -8 -10 8 -18 0 -28" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round"/>`).join('');

// ---------- Cloud: bunting, drifting clouds and birds, a hot-air balloon and a kite ----------
function sky() {
  const y = sag(18, 10), rnd = seeded(11), colours = ['#7cb8ff', '#ffb3c7', '#ffe08a', '#a8e6cf', '#c9b6ff'];
  let flags = '';
  for (let x = 14, i = 0; x < W; x += 34, i++) {
    const top = y(x), c = colours[i % colours.length];
    flags += `<g class="decor-swing" style="transform-origin:${x}px ${f(top)}px;animation-delay:${f(-rnd() * 4)}s"><path d="M${x - 12} ${f(top - 1)} L ${x + 12} ${f(top + 1)} L ${x} ${f(top + 28)} Z" fill="${c}"/><path d="M${x - 12} ${f(top - 1)} L ${x} ${f(top + 28)} L ${x - 3} ${f(top + 1)} Z" fill="#fff" opacity=".25"/></g>`;
  }
  const top = band(`<path d="${swagPath(y)}" stroke="#8a93a6" stroke-width="1.6" fill="none"/>${flags}`);
  const clouds = [[8, 90, 0, 1.2], [22, 120, 40, .8], [54, 105, 70, 1], [68, 140, 20, .7], [36, 160, 110, .9]].map(([t, d, del, s]) => traveller('decor-cloud', CLOUD, { top: t, duration: d, delay: del, scale: s })).join('');
  const birds = flock(18, 46, 8, .9) + flock(40, 60, 34, .7);
  const balloon = corner('left', '0 0 200 280', `
    <defs><linearGradient id="bal" x1="0" x2="1"><stop offset="0" stop-color="#ff8fab"/><stop offset=".33" stop-color="#ff8fab"/><stop offset=".33" stop-color="#ffd166"/><stop offset=".66" stop-color="#ffd166"/><stop offset=".66" stop-color="#7cc6fe"/><stop offset="1" stop-color="#7cc6fe"/></linearGradient></defs>
    <g class="decor-bob"><path d="M100 10 C 40 10 26 70 50 110 C 66 136 84 150 88 168 L 112 168 C 116 150 134 136 150 110 C 174 70 160 10 100 10 Z" fill="url(#bal)"/>
    <path d="M100 10 C 76 30 72 120 88 168 M100 10 C 124 30 128 120 112 168" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/>
    <ellipse cx="74" cy="56" rx="10" ry="20" fill="#fff" opacity=".35" transform="rotate(20 74 56)"/>
    <path d="M89 168 L 84 196 M111 168 L 116 196" stroke="#7a5a3a" stroke-width="2"/>
    <rect x="80" y="196" width="40" height="28" rx="5" fill="#b07a4a"/><path d="M80 206 h40 M80 214 h40" stroke="#8a5a32" stroke-width="2"/></g>`, 'decor-small');
  const kite = corner('right', '0 0 200 300', `
    <path d="M150 300 C 130 230 110 180 96 120" stroke="#8a93a6" stroke-width="1.4" fill="none"/>
    <g class="decor-sway" style="transform-origin:96px 120px"><path d="M96 14 L 150 70 L 96 120 L 52 70 Z" fill="#ff7b7b"/><path d="M96 14 L 96 120 L 52 70 Z" fill="#ffb86b"/><path d="M52 70 L 150 70" stroke="#fff" stroke-width="2" opacity=".7"/>
    <path d="M96 120 q -14 20 0 40 q 14 20 0 40 q -14 20 0 34" stroke="#ff7b7b" stroke-width="2" fill="none"/>
    ${[140, 168, 196].map((v, i) => `<path d="M${90 + (i % 2) * 6} ${v} l 8 -6 l 0 12 z" fill="${colours[i]}"/>`).join('')}</g>`);
  return `${clouds}${birds}${top}<div class="decor-ground"></div>${balloon}${kite}`;
}

// ---------- Blossom: a cherry branch, falling petals, a cherry tree and tulips ----------
const flower = (x, y, size, colour, rot = 0) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="${f(-size * .55)}" rx="${f(size * .42)}" ry="${f(size * .55)}" fill="${colour}" transform="rotate(${a})"/>`).join('')}<circle r="${f(size * .22)}" fill="#ffd166"/><circle r="${f(size * .1)}" fill="#e07a5f"/></g>`;
function blossom() {
  const y = sag(16, 16), rnd = seeded(5);
  let flowers = '', twigs = '';
  for (let x = 4; x < W; x += 9 + rnd() * 16) {
    const cy = y(x), up = rnd() > .5 ? -1 : 1, ox = (rnd() - .5) * 10, oy = up * (4 + rnd() * 10);
    if (rnd() > .7) twigs += `<path d="M${f(x)} ${f(cy)} q ${f(ox)} ${f(oy / 2)} ${f(ox * 1.6)} ${f(oy * 1.4)}" stroke="#6b4a3a" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    if (rnd() > .25) flowers += flower(x + ox, cy + oy, 7 + rnd() * 6, pick(rnd, ['#ffc2d4', '#ffb0c8', '#ffd6e2', '#ff9fbd']), rnd() * 72);
    else flowers += `<circle cx="${f(x + ox)}" cy="${f(cy + oy)}" r="${f(2.5 + rnd() * 2)}" fill="#ff7aa2"/>`;
  }
  const top = band(`<path d="${swagPath(y)}" stroke="#6b4a3a" stroke-width="4" fill="none" stroke-linecap="round"/>${twigs}${flowers}`);
  const petals = falling('petals', 34, 13);
  const t = seeded(9);
  let canopy = '';
  for (let i = 0; i < 60; i++) { const a = t() * Math.PI * 2, d = Math.sqrt(t()) * 70; canopy += `<circle cx="${f(110 + Math.cos(a) * d * 1.25)}" cy="${f(96 + Math.sin(a) * d * .8)}" r="${f(14 + t() * 14)}" fill="${pick(t, ['#ffc2d4', '#ffb0c8', '#ff9fbd', '#ffd6e2'])}"/>`; }
  for (let i = 0; i < 26; i++) canopy += flower(30 + t() * 160, 40 + t() * 110, 6 + t() * 4, '#fff0f5', t() * 72);
  const tree = corner('left', '0 0 230 280', `
    <ellipse cx="110" cy="268" rx="100" ry="12" fill="#ffc2d4" opacity=".7"/>
    <path d="M100 270 C 104 220 96 190 82 150 M104 250 C 110 210 130 180 150 150 M100 200 C 90 180 70 160 52 140" stroke="#6b4a3a" stroke-width="14" fill="none" stroke-linecap="round"/>
    <g class="decor-breathe" style="transform-origin:110px 150px">${canopy}</g>`);
  const tulip = (x, h, c, lean) => `<path d="M${x} 260 q ${lean} ${-h / 2} ${lean * 1.4} ${-h}" stroke="#4f8a3a" stroke-width="4" fill="none"/><path d="M${x + 2} 250 q -22 -20 -6 -46 q 6 20 6 46" fill="#5c9c44"/><g transform="translate(${x + lean * 1.4} ${260 - h})"><path d="M-12 0 C -14 -16 -10 -26 -4 -28 L 0 -20 L 4 -28 C 10 -26 14 -16 12 0 C 8 8 -8 8 -12 0 Z" fill="${c}"/><path d="M-4 -28 L 0 -20 L 4 -28 C 2 -14 -2 -14 -4 -28" fill="#fff" opacity=".3"/></g>`;
  const pot = corner('right', '0 0 200 300', `
    <g class="decor-sway" style="transform-origin:100px 260px">${tulip(70, 120, '#ff6f91', -10)}${tulip(96, 150, '#ffb3c6', 4)}${tulip(122, 130, '#ff8fab', 12)}${tulip(84, 100, '#ffd1dc', -4)}${tulip(110, 96, '#f25c8a', 6)}</g>
    <path d="M52 250 L 148 250 L 136 300 L 64 300 Z" fill="#e07a5f"/><rect x="46" y="240" width="108" height="16" rx="5" fill="#c9634a"/><path d="M70 270 h60" stroke="#fff" stroke-width="3" opacity=".35" stroke-linecap="round"/>`);
  return `${petals}${top}<div class="decor-ground"></div>${tree}${pot}`;
}

// ---------- Matcha: ivy, falling leaves, a steaming tea bowl and bamboo ----------
const leaf = (x, y, size, rot, colour) => `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})" d="M0 0 C ${f(size * .5)} ${f(-size * .45)} ${f(size)} ${f(-size * .2)} ${f(size * 1.2)} 0 C ${f(size)} ${f(size * .2)} ${f(size * .5)} ${f(size * .45)} 0 0 Z" fill="${colour}"/>`;
function matcha() {
  const y = sag(18, 12), rnd = seeded(3), greens = ['#4d7f39', '#5f9446', '#3f6f2e', '#7aa95a'];
  let leaves = '', tendrils = '';
  for (let x = 0; x < W; x += 8 + rnd() * 8) leaves += leaf(x, y(x), 10 + rnd() * 8, (rnd() - .5) * 140 + (rnd() > .5 ? 180 : 0), pick(rnd, greens));
  for (let x = 30; x < W; x += 70 + rnd() * 80) {
    const len = 14 + rnd() * 30, cy = y(x);
    tendrils += `<g class="decor-swing" style="transform-origin:${f(x)}px ${f(cy)}px;animation-delay:${f(-rnd() * 4)}s"><path d="M${f(x)} ${f(cy)} q 4 ${f(len / 2)} 0 ${f(len)}" stroke="#3f6f2e" stroke-width="1.6" fill="none"/>${leaf(x, cy + len * .5, 9, 30, pick(rnd, greens))}${leaf(x, cy + len, 11, 150, pick(rnd, greens))}</g>`;
  }
  const top = band(`<path d="${swagPath(y)}" stroke="#355f27" stroke-width="2.4" fill="none"/>${tendrils}${leaves}`);
  const fall = falling('leaves', 22, 16);
  const bowl = corner('left', '0 0 220 240', `
    <g class="decor-steam-wrap" color="#9fb59a">${STEAM(84, 120)}</g>
    <ellipse cx="110" cy="228" rx="96" ry="10" fill="#000" opacity=".08"/>
    <path d="M30 140 C 30 200 66 226 110 226 C 154 226 190 200 190 140 Z" fill="#e9e3d2"/><path d="M30 140 C 34 170 46 190 66 204 C 50 180 44 162 44 140 Z" fill="#fff" opacity=".5"/>
    <path d="M30 140 C 30 176 50 200 80 214 C 150 222 186 190 190 140 Z" fill="#8a6f4e" opacity=".12"/>
    <ellipse cx="110" cy="140" rx="80" ry="16" fill="#cfc7b0"/><ellipse cx="110" cy="141" rx="72" ry="12" fill="#7fae4a"/><ellipse cx="104" cy="139" rx="40" ry="6" fill="#a9cf72" opacity=".8"/>
    <g transform="translate(176 110) rotate(28)"><rect x="-6" y="-60" width="12" height="44" rx="5" fill="#c8a36a"/><path d="M-14 -16 C -16 10 -8 26 0 30 C 8 26 16 10 14 -16 Z" fill="#e2cfa0"/><path d="M-10 -14 L -4 26 M-4 -16 L -1 28 M2 -16 L 1 28 M8 -14 L 4 26" stroke="#b89a62" stroke-width="1.4"/></g>`);
  const stalk = (x, h, w, d) => { let nodes = ''; for (let yy = 300 - 54; yy > 300 - h; yy -= 54) nodes += `<rect x="${x - 1}" y="${yy}" width="${w + 2}" height="4" rx="2" fill="#5a8a3c"/>`; return `<g class="decor-sway" style="transform-origin:${x}px 300px;animation-delay:${d}s"><rect x="${x}" y="${300 - h}" width="${w}" height="${h}" rx="${w / 2}" fill="#86b35e"/><rect x="${x + 2}" y="${300 - h}" width="${w / 3}" height="${h}" rx="2" fill="#a6cc7c"/>${nodes}${leaf(x + w, 300 - h + 30, 34, -20, '#5f9446')}${leaf(x, 300 - h + 60, 30, 200, '#4d7f39')}${leaf(x + w, 300 - h + 100, 28, 10, '#7aa95a')}</g>`; };
  const bamboo = corner('right', '0 0 200 300', `${stalk(60, 260, 14, 0)}${stalk(100, 300, 16, -1.5)}${stalk(140, 220, 12, -3)}<ellipse cx="100" cy="300" rx="90" ry="10" fill="#4d7f39" opacity=".5"/>`);
  return `${fall}${top}<div class="decor-ground"></div>${bowl}${bamboo}`;
}

// ---------- Sunrise: paper lanterns, glowing motes, hills, a rising sun and a coffee ----------
function sunrise() {
  const y = sag(16, 10), colours = ['#ff8c61', '#ffb347', '#ff6f69', '#ffd166'];
  let lanterns = '';
  for (let x = 26, i = 0; x < W; x += 52, i++) {
    const cy = y(x), drop = 8 + (i % 3) * 7, c = colours[i % colours.length];
    lanterns += `<g class="decor-swing" style="transform-origin:${x}px ${f(cy)}px;animation-delay:${f(-(i % 5) * .7)}s"><line x1="${x}" y1="${f(cy)}" x2="${x}" y2="${f(cy + drop)}" stroke="#7a5a48" stroke-width="1.2"/><rect x="${x - 4}" y="${f(cy + drop)}" width="8" height="3" fill="#5a4034"/><ellipse class="decor-light" style="animation-delay:${(i % 6) * .5}s" cx="${x}" cy="${f(cy + drop + 14)}" rx="12" ry="12" fill="${c}" filter="url(#lantern-glow)" opacity=".7"/><ellipse cx="${x}" cy="${f(cy + drop + 14)}" rx="10" ry="11.5" fill="${c}"/><path d="M${x - 9} ${f(cy + drop + 10)} h18 M${x - 10} ${f(cy + drop + 15)} h20 M${x - 9} ${f(cy + drop + 20)} h18" stroke="#fff" stroke-width="1" opacity=".35"/><rect x="${x - 4}" y="${f(cy + drop + 25)}" width="8" height="3" fill="#5a4034"/></g>`;
  }
  const top = band(`<path d="${swagPath(y)}" stroke="#7a5a48" stroke-width="1.6" fill="none"/>${lanterns}`, '<filter id="lantern-glow"><feGaussianBlur stdDeviation="4"/></filter>');
  const motes = rising('motes', 26, 3, 7);
  const birds = flock(24, 54, 10, .8);
  const sun = corner('right', '0 0 260 260', `
    <defs><radialGradient id="sun-g"><stop offset="0" stop-color="#fff3c4"/><stop offset=".55" stop-color="#ffc857"/><stop offset="1" stop-color="#ff8c42"/></radialGradient><radialGradient id="sun-halo"><stop offset=".4" stop-color="#ffc857" stop-opacity=".55"/><stop offset="1" stop-color="#ffc857" stop-opacity="0"/></radialGradient></defs>
    <circle cx="140" cy="170" r="125" fill="url(#sun-halo)"/>
    <g class="decor-spin" style="transform-origin:140px 170px">${Array.from({ length: 16 }, (_, i) => `<path d="M140 170 L ${f(140 + Math.cos(i * Math.PI / 8 - .06) * 118)} ${f(170 + Math.sin(i * Math.PI / 8 - .06) * 118)} L ${f(140 + Math.cos(i * Math.PI / 8 + .06) * 118)} ${f(170 + Math.sin(i * Math.PI / 8 + .06) * 118)} Z" fill="#ffd27a" opacity=".45"/>`).join('')}</g>
    <circle cx="140" cy="170" r="62" fill="url(#sun-g)"/>
    <path d="M0 214 C 60 186 120 196 170 212 C 210 224 240 214 260 204 L 260 260 L 0 260 Z" fill="#f2a07b"/><path d="M0 236 C 70 214 150 222 260 236 L 260 260 L 0 260 Z" fill="#e07a5f"/>`, 'decor-wide');
  const mug = corner('left', '0 0 200 240', `
    <g class="decor-steam-wrap" color="#e3b79a">${STEAM(76, 112)}</g>
    <ellipse cx="100" cy="230" rx="80" ry="9" fill="#000" opacity=".08"/>
    <path d="M150 140 C 186 140 186 196 146 196" stroke="#e07a5f" stroke-width="12" fill="none"/>
    <path d="M44 124 L 156 124 L 148 222 C 148 228 52 228 52 222 Z" fill="#ff8c61"/><path d="M52 132 L 62 216" stroke="#fff" stroke-width="6" opacity=".3" stroke-linecap="round"/>
    <ellipse cx="100" cy="124" rx="56" ry="9" fill="#5a3a2a"/><ellipse cx="96" cy="123" rx="22" ry="3" fill="#c48a5a" opacity=".7"/>
    <path d="M86 170 c -8 -10 4 -18 14 -8 c 10 -10 22 -2 14 8 l -14 14 z" fill="#fff" opacity=".85"/>`);
  return `${motes}${birds}${top}<div class="decor-ground"></div>${sun}${mug}`;
}

// ---------- Iris: a flower garland, butterflies and sparkles, irises and lavender ----------
function iris() {
  const y = sag(16, 14), rnd = seeded(17);
  let items = '';
  for (let x = 0; x < W; x += 10 + rnd() * 10) {
    const cy = y(x) + (rnd() - .5) * 10;
    items += rnd() > .45 ? flower(x, cy, 6 + rnd() * 5, pick(rnd, ['#8f7cf0', '#b5a6ff', '#c9b6ff', '#7a5ee0', '#e0d4ff']), rnd() * 72) : leaf(x, cy, 9 + rnd() * 6, rnd() * 360, pick(rnd, ['#6aa36f', '#86bb7c']));
  }
  const top = band(`<path d="${swagPath(y)}" stroke="#5c8f5e" stroke-width="2" fill="none"/>${items}`);
  const sparkles = twinkles('sparkles', 34, 6, 13);
  const flies = [[30, 34, 0, '#a78bfa', '#f0abfc'], [58, 42, 18, '#7dd3fc', '#c4b5fd'], [14, 50, 30, '#f9a8d4', '#fcd34d'], [76, 38, 9, '#c4b5fd', '#a5b4fc']]
    .map(([t, d, del, a, b], i) => traveller('decor-butterfly', butterfly(a, b), { top: t, duration: d, delay: del, scale: .9 + (i % 2) * .3, reverse: i % 2 === 1 })).join('');
  const irisFlower = (x, h, c, lean) => `<path d="M${x} 280 q ${lean} ${-h / 2} ${lean} ${-h}" stroke="#4f8a4a" stroke-width="4" fill="none"/><path d="M${x - 4} 280 q -16 -60 -4 -${h * .7}" stroke="#5c9c54" stroke-width="7" fill="none" stroke-linecap="round"/><g transform="translate(${x + lean} ${280 - h})"><path d="M0 0 C -26 -6 -30 18 -10 22 C -4 14 -2 8 0 0 Z" fill="${c}"/><path d="M0 0 C 26 -6 30 18 10 22 C 4 14 2 8 0 0 Z" fill="${c}"/><path d="M0 2 C -10 -20 -6 -34 0 -38 C 6 -34 10 -20 0 2 Z" fill="${c}" opacity=".85"/><path d="M-12 12 q 4 -6 10 -8 M12 12 q -4 -6 -10 -8" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/></g>`;
  const irises = corner('left', '0 0 220 290', `<ellipse cx="110" cy="282" rx="100" ry="9" fill="#7a5ee0" opacity=".2"/><g class="decor-sway" style="transform-origin:110px 280px">${irisFlower(60, 150, '#7a5ee0', -8)}${irisFlower(110, 190, '#9b87f5', 4)}${irisFlower(160, 140, '#b5a6ff', 10)}</g>`);
  const t = seeded(21);
  let lav = '';
  for (let i = 0; i < 9; i++) { const x = 40 + i * 16, h = 130 + t() * 110, lean = (t() - .5) * 40; lav += `<path d="M100 290 Q ${x} ${290 - h / 2} ${f(x + lean)} ${f(290 - h)}" stroke="#6f8f5a" stroke-width="2.4" fill="none"/>`; for (let k = 0; k < 7; k++) lav += `<ellipse cx="${f(x + lean + (k % 2 ? 3 : -3))}" cy="${f(290 - h + k * 7)}" rx="3.6" ry="5" fill="${pick(t, ['#8f7cf0', '#a78bfa', '#7a5ee0'])}"/>`; }
  const lavender = corner('right', '0 0 200 300', `<g class="decor-sway" style="transform-origin:100px 290px;animation-delay:-2s">${lav}</g><path d="M56 260 L 144 260 L 134 300 L 66 300 Z" fill="#c9b6ff"/><rect x="50" y="252" width="100" height="14" rx="5" fill="#b5a6ff"/>`);
  return `${sparkles}${flies}${top}<div class="decor-ground"></div>${irises}${lavender}`;
}

// ---------- Graphite: fairy lights, a city skyline with lit windows, a passing plane ----------
function city() {
  const y = sag(22, 8);
  let bulbs = '';
  for (let x = 10, i = 0; x < W; x += 22, i++) bulbs += `<circle class="decor-light" style="animation-delay:${f((i % 9) * .33)}s" cx="${x}" cy="${f(y(x) + 4)}" r="3.2" fill="${i % 4 === 0 ? '#9fd3ff' : '#ffe2a3'}"/>`;
  const top = band(`<path d="${swagPath(y)}" stroke="#5b5f6a" stroke-width="1.2" fill="none"/><g filter="url(#fairy-glow)" opacity=".9">${bulbs}</g>${bulbs}`, '<filter id="fairy-glow"><feGaussianBlur stdDeviation="3"/></filter>');
  const rnd = seeded(29);
  let buildings = '', windows = '';
  for (let x = 0; x < W;) {
    const w = 40 + rnd() * 70, h = 50 + rnd() * 130, top = 200 - h;
    buildings += `<rect x="${f(x)}" y="${f(top)}" width="${f(w)}" height="${f(h)}"/>`;
    if (rnd() > .7) buildings += `<rect x="${f(x + w / 2 - 2)}" y="${f(top - 18)}" width="4" height="18"/><circle class="decor-blink" cx="${f(x + w / 2)}" cy="${f(top - 20)}" r="2.6" fill="#ff6b6b"/>`;
    for (let wy = top + 10; wy < 192; wy += 14) for (let wx = x + 7; wx < x + w - 10; wx += 12) {
      if (rnd() > .62) windows += `<rect ${rnd() > .85 ? `class="decor-window" style="animation-delay:${f(-rnd() * 14)}s"` : ''} x="${f(wx)}" y="${f(wy)}" width="5" height="7" rx="1"/>`;
    }
    x += w + 2 + rnd() * 6;
  }
  const skyline = `<svg class="decor-city" viewBox="0 0 ${W} 200" preserveAspectRatio="xMidYMax slice" xmlns="${SVG}" aria-hidden="true"><g class="decor-city-back" transform="translate(-60 30) scale(1.08 .9)">${buildings}</g><g class="decor-city-front">${buildings}</g><g class="decor-city-windows">${windows}</g></svg>`;
  const plane = `<div class="decor-travel" style="top:12%;animation-duration:70s;animation-delay:-20s"><div class="decor-plane"><svg viewBox="0 0 60 16" xmlns="${SVG}"><path d="M4 8 L 48 6 Q 58 8 48 10 Z M22 7 L 30 0 L 34 0 L 30 7 Z M22 9 L 30 16 L 34 16 L 30 9 Z M6 8 L 2 3 L 6 3 L 12 7 Z" fill="currentColor"/><circle class="decor-blink" cx="30" cy="1" r="1.8" fill="#ff6b6b"/><circle class="decor-blink" style="animation-delay:.6s" cx="30" cy="15" r="1.8" fill="#6bffb0"/></svg></div></div>`;
  const dust = twinkles('dust', 30, 2, 4, [0, 70]);
  return `${dust}${plane}${top}${skyline}`;
}

// ---------- Deep sea: a wave surface, bubbles, fish, a jellyfish and seaweed ----------
function ocean() {
  const wave = (amp, len, yy) => { let d = `M0 0 L0 ${yy}`; for (let x = 0; x <= W * 2; x += len) d += ` q ${len / 4} ${amp} ${len / 2} 0 q ${len / 4} ${-amp} ${len / 2} 0`; return `${d} L ${W * 2} 0 Z`; };
  const top = `<div class="decor-top decor-waves"><svg class="decor-wave decor-wave-back" viewBox="0 0 ${W * 2} 60" preserveAspectRatio="none" xmlns="${SVG}"><path d="${wave(10, 160, 38)}"/></svg><svg class="decor-wave decor-wave-front" viewBox="0 0 ${W * 2} 60" preserveAspectRatio="none" xmlns="${SVG}"><path d="${wave(8, 120, 28)}"/></svg></div>`;
  const rays = `<div class="decor-rays">${[8, 26, 47, 66, 84].map((x, i) => `<b style="left:${x}%;animation-delay:${-i * 1.7}s"></b>`).join('')}</div>`;
  const bubbles = rising('bubbles', 34, 5, 16);
  const fish = [[30, 48, 0, '#ffb347', '#ff7b54', false], [62, 64, 22, '#5fd4f5', '#2aa9d2', true], [46, 56, 40, '#ffd166', '#f4a259', true], [78, 70, 12, '#c9a7ff', '#8f7cf0', false]]
    .map(([t, d, del, a, b, rev], i) => traveller('decor-fish', FISH(a, b), { top: t, duration: d, delay: del, scale: .7 + (i % 3) * .25, reverse: rev })).join('');
  const jelly = `<div class="decor-jelly"><svg viewBox="0 0 80 120" xmlns="${SVG}"><path d="M8 44 C 8 6 72 6 72 44 Q 64 40 56 46 Q 48 40 40 46 Q 32 40 24 46 Q 16 40 8 44 Z" fill="#f0a6ff" opacity=".85"/><path d="M20 22 q 10 -10 24 -8" stroke="#fff" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>${[18, 30, 42, 54, 64].map((x, i) => `<path class="decor-tentacle" style="animation-delay:${-i * .3}s" d="M${x} 46 q 6 16 0 32 q -6 16 0 34" stroke="#f0a6ff" stroke-width="2.4" fill="none" opacity=".7" stroke-linecap="round"/>`).join('')}</svg></div>`;
  const weed = (x, h, c, d) => `<path class="decor-weed" style="animation-delay:${d}s" d="M${x} 300 C ${x - 20} ${300 - h * .3} ${x + 20} ${300 - h * .6} ${x} ${300 - h} C ${x + 12} ${300 - h * .6} ${x - 8} ${300 - h * .3} ${x + 10} 300 Z" fill="${c}"/>`;
  const coral = (x, c) => `<path d="M${x} 300 L ${x} 250 M${x} 270 L ${x - 18} 240 L ${x - 22} 220 M${x - 18} 240 L ${x - 6} 226 M${x} 262 L ${x + 20} 236 L ${x + 18} 214 M${x + 20} 236 L ${x + 32} 228" stroke="${c}" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const left = corner('left', '0 0 220 300', `${weed(40, 220, '#2f9e7a', 0)}${weed(66, 160, '#3cb48c', -1)}${coral(130, '#ff7b8a')}${weed(180, 190, '#2f9e7a', -2)}<circle cx="110" cy="290" r="10" fill="#f6d6a8"/>`);
  const right = corner('right', '0 0 220 300', `${weed(50, 180, '#3cb48c', -.5)}${coral(110, '#ffb347')}${weed(160, 240, '#2f9e7a', -1.5)}${weed(190, 150, '#3cb48c', -2.5)}<path d="M70 300 C 70 276 104 276 104 300 Z" fill="#ffd6e0"/><path d="M76 300 L 87 280 L 98 300 M87 280 L 87 300" stroke="#e8a0b4" stroke-width="2" fill="none"/>`);
  return `${rays}${bubbles}${fish}${jelly}${top}<div class="decor-ground"></div>${left}${right}`;
}

// ---------- Velvet night: hanging stars and moons, twinkling stars, shooting stars, the moon ----------
const STAR_PATH = (x, y, s) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? s * .45 : s; d += `${i ? 'L' : 'M'}${f(x + Math.cos(a) * rr)} ${f(y + Math.sin(a) * rr)}`; } return `${d}Z`; };
function night() {
  const rnd = seeded(23);
  let mobile = '';
  for (let x = 30, i = 0; x < W; x += 46 + rnd() * 30, i++) {
    const len = 14 + rnd() * 40, moon = i % 4 === 2, s = 7 + rnd() * 5;
    const shape = moon ? `<path d="M${f(x + s)} ${f(len - s)} A ${f(s * 1.2)} ${f(s * 1.2)} 0 1 0 ${f(x + s)} ${f(len + s * 1.2)} A ${f(s)} ${f(s)} 0 1 1 ${f(x + s)} ${f(len - s)} Z" fill="#ffe08a"/>` : `<path d="${STAR_PATH(x, len + s, s)}" fill="${pick(rnd, ['#ffe08a', '#ffd166', '#fff3c4', '#e9d8ff'])}"/>`;
    mobile += `<g class="decor-swing" style="transform-origin:${f(x)}px 0px;animation-delay:${f(-rnd() * 5)}s"><line x1="${f(x)}" y1="0" x2="${f(x)}" y2="${f(len)}" stroke="#b9a6e0" stroke-width="1" opacity=".7"/>${shape}</g>`;
  }
  const top = band(`<g filter="url(#star-glow)" opacity=".7">${mobile}</g>${mobile}`, '<filter id="star-glow"><feGaussianBlur stdDeviation="2.5"/></filter>');
  const stars = twinkles('stars', 70, 2, 5);
  const shooting = [0, 1, 2].map(i => `<b class="decor-shooting" style="top:${8 + i * 14}%;left:${30 + i * 25}%;animation-delay:${i * 4.5 + 2}s"></b>`).join('');
  const moon = corner('right', '0 0 240 280', `
    <defs><radialGradient id="moon-halo"><stop offset=".35" stop-color="#fff3c4" stop-opacity=".5"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient><radialGradient id="moon-g" cx=".35" cy=".35"><stop offset="0" stop-color="#fffbe6"/><stop offset="1" stop-color="#ffe08a"/></radialGradient></defs>
    <circle class="decor-breathe" style="transform-origin:130px 110px" cx="130" cy="110" r="110" fill="url(#moon-halo)"/>
    <path d="M150 40 A 70 70 0 1 0 150 180 A 56 56 0 1 1 150 40 Z" fill="url(#moon-g)"/>
    <circle cx="104" cy="92" r="7" fill="#f2d27a" opacity=".6"/><circle cx="92" cy="130" r="5" fill="#f2d27a" opacity=".6"/>
    <path d="M96 116 q 6 5 12 0" stroke="#8a6d3b" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <g class="decor-bob" color="#cbbdf0"><path d="M30 250 C 10 250 12 226 34 226 C 36 204 70 202 80 220 C 92 200 130 206 128 230 C 150 228 156 250 138 250 Z" fill="currentColor" opacity=".55"/><path d="M110 276 C 94 276 96 258 112 258 C 116 242 146 242 150 258 C 170 254 178 276 160 276 Z" fill="currentColor" opacity=".4"/></g>`);
  const scope = corner('left', '0 0 220 260', `
    <path d="M0 260 C 40 220 140 214 220 250 L 220 260 Z" fill="#2d2347"/>
    <path d="M110 170 L 76 246 M110 170 L 144 246 M110 170 L 110 250" stroke="#8f84ad" stroke-width="5" stroke-linecap="round"/>
    <g transform="rotate(-32 110 160)"><rect x="54" y="146" width="120" height="28" rx="8" fill="#c7a4ff"/><rect x="166" y="140" width="22" height="40" rx="6" fill="#a582f0"/><rect x="40" y="152" width="18" height="16" rx="4" fill="#8f84ad"/><rect x="92" y="146" width="8" height="28" fill="#ffe08a"/></g>
    <circle cx="110" cy="168" r="7" fill="#6b5f8a"/>`);
  return `${stars}${shooting}${top}<div class="decor-ground"></div>${moon}${scope}`;
}

export const SCENES = { sky, blossom, matcha, sunrise, iris, city, ocean, night };
