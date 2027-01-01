// Original botanical drawings, made with math: an ink line over a slightly offset color wash.
// Plants grow up from 0,0. The same input always draws the same plant.
const Flora = (() => {
  // [wash, shadow, ink]
  const C = {
    rose: ['#dc9ca6', '#b5596a', '#84404f'], blush: ['#f3d0d1', '#d98c99', '#a05c69'],
    cream: ['#fcf3dc', '#e6c987', '#9a8450'], white: ['#fffcf4', '#d3d3c2', '#85897a'],
    butter: ['#f0d883', '#d29b38', '#8e6926'], lav: ['#bcaed0', '#8570a8', '#5c4b7e'],
    blue: ['#a9c0de', '#6785ba', '#455f8e'], violet: ['#937bb5', '#583f7d', '#3d295d'],
    coral: ['#e3917a', '#b64c3b', '#823128'], leaf: ['#98aa86', '#5d7852', '#40583f'],
    pale: ['#b9c8b4', '#7f9a86', '#56705c'], olive: ['#8b8f58', '#555c32', '#40472a'],
    brown: ['#94704e', '#573b27', '#452f20'], soil: ['#c9b193', '#9a7d5d', '#7c6248'],
  };
  const shape = {
    point: (l, w) => `M0 0C${w} ${-l * .28} ${w * .85} ${-l * .74} 0 ${-l}C${-w * .85} ${-l * .74} ${-w} ${-l * .28} 0 0Z`,
    round: (l, w) => `M0 0C${-w * .5} ${-l * .15} ${-w * 1.1} ${-l * .6} ${-w * .72} ${-l * .85}C${-w * .4} ${-l * 1.05} ${w * .4} ${-l * 1.05} ${w * .72} ${-l * .85}C${w * 1.1} ${-l * .6} ${w * .5} ${-l * .15} 0 0Z`,
    notch: (l, w) => `M0 0C${-w * .4} ${-l * .2} ${-w * 1.1} ${-l * .65} ${-w * .78} ${-l * .9}Q${-w * .5} ${-l * 1.04} ${-w * .28} ${-l * .95}Q0 ${-l * 1.07} ${w * .28} ${-l * .95}Q${w * .5} ${-l * 1.04} ${w * .78} ${-l * .9}C${w * 1.1} ${-l * .65} ${w * .4} ${-l * .2} 0 0Z`,
    heart: (l, w) => `M0 0C${-w * .6} ${-l * .2} ${-w * 1.3} ${-l * .75} ${-w * .7} ${-l * .97}C${-w * .4} ${-l * 1.05} ${-w * .1} ${-l} 0 ${-l * .82}C${w * .1} ${-l} ${w * .4} ${-l * 1.05} ${w * .7} ${-l * .97}C${w * 1.3} ${-l * .75} ${w * .6} ${-l * .2} 0 0Z`,
  };
  const n = (v) => +v.toFixed(1);
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const tidy = (d) => d.replace(/-?\d+\.\d+/g, (v) => n(+v));

  // One petal or leaf.
  const bit = (sh, l, w, x, y, a, c, vein) => {
    const d = tidy(shape[sh](l, w)), [f, s, k] = C[c];
    return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)})"><path d="${d}" fill="${f}" transform="translate(.6 .5) scale(1.05 1.02)"/><path d="${d}" fill="${s}" opacity=".34" transform="scale(.62 .6)"/><path d="${d}" fill="none" stroke="${k}" stroke-width=".65" opacity=".75"/>${vein ? `<path d="M0 0V${n(-l * .78)}" stroke="${k}" stroke-width=".5" opacity=".5"/>` : ''}</g>`;
  };
  const leaf = (p, turn, l, w, c = 'leaf') => bit('point', l, w, p[0], p[1], p[2] + turn, c, 1);
  const dot = (x, y, r, c) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${C[c][0]}" stroke="${C[c][2]}" stroke-width=".5"/>`;
  const speck = (x, y, r, c, i = 1) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${C[c][i]}"/>`;
  const range = (k) => Array.from({ length: k }, (_, i) => i);
  const ring = (k, sh, l, w, c, turn = 0, x = 0, y = 0, jitter = 0, r = rng(k)) =>
    range(k).map((i) => bit(sh, l * (1 + (r() - .5) * jitter), w, x, y, turn + (i * 360) / k + (r() - .5) * jitter * 30, c)).join('');
  const put = (x, y, a, s, g, sy = s) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)}) scale(${s} ${sy})">${g}</g>`;

  const stem = (x0, y0, bx, by, x1, y1, w = 1.7, c = 'leaf') => {
    const q = (a, b, d, t) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * d;
    const at = (t) => {
      const dx = 2 * (1 - t) * (bx - x0) + 2 * t * (x1 - bx), dy = 2 * (1 - t) * (by - y0) + 2 * t * (y1 - by);
      return [q(x0, bx, x1, t), q(y0, by, y1, t), (Math.atan2(dx, -dy) * 180) / Math.PI];
    };
    const d = `M${n(x0)} ${n(y0)}Q${n(bx)} ${n(by)} ${n(x1)} ${n(y1)}`;
    return { at, svg: `<path d="${d}" fill="none" stroke="${C[c][1]}" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${C[c][0]}" stroke-width="${w * .35}" stroke-linecap="round"/>` };
  };

  const five = (c, mid = 'butter', l = 7, w = 3.6, sh = 'round') => ring(5, sh, l, w, c, 10) + dot(0, 0, l * .2, mid);

  // Flower heads, centered on 0,0, about 28 across from center to tip.
  const head = {
    rose: () => ring(5, 'heart', 27, 17, 'rose', 20) + ring(5, 'heart', 21, 14, 'blush', 55) + ring(5, 'round', 15, 10, 'rose', 15) + ring(4, 'round', 9.5, 6.5, 'blush', 50) +
      `<path d="M-3.500 1.500C-4 -4 4 -5 4 0C4 4 -1 4 -1.200 1C-1.200 -1 1.500 -1.200 1.500 .400" fill="none" stroke="${C.rose[2]}" stroke-width=".8"/>`,
    peony: () => ring(9, 'notch', 29, 12, 'blush', 0, 0, 0, .16) + ring(8, 'notch', 23, 10.5, 'rose', 22, 0, 0, .2) + ring(8, 'notch', 17, 8, 'blush', 5, 0, 0, .25) + ring(6, 'notch', 11, 5.5, 'rose', 30, 0, 0, .3) + ring(4, 'notch', 6, 3.4, 'blush', 10),
    cosmos: () => ring(8, 'notch', 28, 9.5, 'blush', 8, 0, 0, .1) + dot(0, 0, 4.8, 'butter') + range(8).map((i) => speck(Math.cos(i * .785) * 3.2, Math.sin(i * .785) * 3.2, .7, 'butter', 2)).join(''),
    sunflower: () => ring(15, 'point', 29, 6, 'butter', 12) + ring(15, 'point', 26, 5.6, 'butter') + dot(0, 0, 11.5, 'brown') + range(34).map((i) => { const a = i * 2.4, r = Math.sqrt(i) * 1.8; return speck(Math.cos(a) * r, Math.sin(a) * r, .75, i % 2 ? 'butter' : 'brown', 1); }).join(''),
    daisy: () => ring(15, 'round', 25, 4.4, 'white', 4, 0, 0, .12) + dot(0, 0, 6.5, 'butter') + range(12).map((i) => speck(Math.cos(i * 2.4) * Math.sqrt(i) * 1.5, Math.sin(i * 2.4) * Math.sqrt(i) * 1.5, .6, 'butter')).join(''),
    poppy: () => ring(3, 'round', 28, 20, 'coral', 20) + ring(3, 'round', 23, 17, 'coral', 80) + range(18).map((i) => { const a = i * .349, r = 7.5 + (i % 3); return `<path d="M0 0L${n(Math.cos(a) * r)} ${n(Math.sin(a) * r)}" stroke="${C.violet[2]}" stroke-width=".5"/>` + speck(Math.cos(a) * r, Math.sin(a) * r, .9, 'violet', 2); }).join('') + dot(0, 0, 3.6, 'olive'),
    lily: () => ring(3, 'point', 32, 9.5, 'cream', 60) + ring(3, 'point', 33, 11, 'white', 0) + range(6).map((i) => { const a = (i * 60 + 28) * Math.PI / 180, x = Math.sin(a) * 15, y = -Math.cos(a) * 15; return `<path d="M0 0Q${n(x * .3)} ${n(y * .8)} ${n(x)} ${n(y)}" fill="none" stroke="${C.leaf[1]}" stroke-width=".7"/><ellipse cx="${n(x)}" cy="${n(y)}" rx="2.200" ry="1.100" transform="rotate(${i * 60 + 28} ${n(x)} ${n(y)})" fill="${C.butter[1]}"/>`; }).join('') + speck(0, 0, 2, 'leaf', 0),
    tulip: () => put(0, 17, 0, 1, bit('point', 39, 13, 0, 0, -15, 'rose') + bit('point', 39, 13, 0, 0, 15, 'rose') + bit('round', 36, 12.5, 0, 0, 0, 'blush', 1)),
    hydrangea: () => { const r = rng(5); return range(30).map((i) => 29 - i).map((i) => { const a = i * 2.4, d = Math.sqrt(i) * 5; return put(Math.cos(a) * d, Math.sin(a) * d * .82, r() * 90, .92, ring(4, 'round', 6.6, 4.3, i % 3 ? (i % 2 ? 'blue' : 'lav') : 'blush', 45) + speck(0, 0, .9, 'cream', 1)); }).join(''); },
    orchid: () => ring(3, 'round', 17, 5.6, 'blush', 0) + bit('round', 18, 12, 0, 0, -78, 'blush', 1) + bit('round', 18, 12, 0, 0, 78, 'blush', 1) + bit('heart', 10, 5, 0, 0, 180, 'rose') + dot(0, 0, 2.2, 'butter'),
    violet: () => bit('round', 15, 8, 0, 0, -28, 'violet') + bit('round', 15, 8, 0, 0, 28, 'violet') + bit('round', 14, 7, 0, 0, -100, 'lav') + bit('round', 14, 7, 0, 0, 100, 'lav') + bit('heart', 16, 9, 0, 0, 180, 'violet') + dot(0, 1, 1.8, 'butter'),
    forget: () => [[-13, 3], [13, 2], [-7, -11], [8, -12], [0, 11], [0, -1], [-19, -7], [19, -8]].map(([x, y], i) => put(x, y, i * 31, 1, five('blue', 'butter', 8, 4.6))).join(''),
    jasmine: () => [[-13, 4], [13, 5], [-8, -12], [10, -11], [0, 0]].map(([x, y], i) => put(x, y, i * 27, 1, ring(5, 'point', 12, 4.2, 'white', 0) + speck(0, 0, 1.3, 'butter'))).join(''),
    cherry: () => [[-12, 6], [12, 4], [-3, -11]].map(([x, y], i) => put(x, y, i * 40, 1, ring(5, 'heart', 13, 7.5, 'blush', 0) + range(5).map((j) => { const a = j * 1.256 + .6; return `<path d="M0 0L${n(Math.cos(a) * 5)} ${n(Math.sin(a) * 5)}" stroke="${C.rose[1]}" stroke-width=".5"/>` + speck(Math.cos(a) * 5, Math.sin(a) * 5, .8, 'butter'); }).join(''))).join(''),
    cornflower: () => ring(11, 'heart', 15, 4.5, 'blue') + ring(7, 'point', 7, 1.8, 'violet'),
  };

  const closed = (c, l = 20, w = 7) => bit('point', l, w, 0, 0, -11, c) + bit('point', l, w, 0, 0, 11, c) + bit('point', l * 1.04, w * .9, 0, 0, 0, c) + bit('point', l * .55, w * .6, 0, 1, -24, 'leaf') + bit('point', l * .55, w * .6, 0, 1, 24, 'leaf');

  // A single flower on a leafy stem.
  const single = (kind, c, { h = 122, leaves = [[.3, 46, 30, 5.5], [.48, -44, 27, 5]], lean = 5, tilt = 0, sc = 1 } = {}) => (open) => {
    const top = open ? -h : -h * .74, s = stem(0, 0, -lean * 1.6, top * .5, lean, top);
    return s.svg + leaves.map(([t, a, l, w, lc]) => leaf(s.at(t), a, open ? l : l * .82, w, lc)).join('') +
      (open ? put(lean, top, tilt, sc, head[kind]()) : put(lean, top + 3, s.at(1)[2], 1, closed(c)));
  };
  const many = (stems, draw) => (open) => stems.map(([x, y, b], i) => { const k = open ? 1 : .72, s = stem(0, 0, b * k, y * .55 * k, x * k, y * k, 1.3); return s.svg + draw(s, i, open); }).join('');

  const grow = {
    rose: single('rose', 'rose', { leaves: [[.28, 52, 24, 8], [.42, -50, 24, 8], [.6, 48, 19, 6.5]] }),
    peony: single('peony', 'rose', { h: 116, leaves: [[.25, 50, 32, 7.5], [.4, -46, 33, 7.5], [.55, 44, 25, 6]] }),
    cosmos: (open) => single('cosmos', 'rose', { leaves: [[.25, 38, 24, 1.8], [.25, 62, 20, 1.6], [.42, -40, 25, 1.8], [.42, -64, 20, 1.6], [.58, 42, 20, 1.6]], sc: .96 })(open),
    sunflower: single('sunflower', 'butter', { h: 124, leaves: [[.3, 58, 30, 12], [.45, -56, 31, 12]], sc: 1.05 }),
    daisy: single('daisy', 'white', { h: 118, leaves: [[.06, 50, 30, 5], [.06, -52, 30, 5], [.35, 36, 17, 3]] }),
    poppy: single('poppy', 'coral', { h: 124, leaves: [[.06, 40, 34, 5], [.08, -44, 34, 5], [.3, 42, 18, 3.5]], lean: 8 }),
    tulip: single('tulip', 'rose', { h: 116, leaves: [[.02, 15, 74, 8], [.02, -19, 62, 8]], lean: 2 }),
    hydrangea: single('hydrangea', 'blue', { h: 112, leaves: [[.38, 62, 32, 12], [.45, -62, 33, 12]], lean: 2, sc: 1.05 }),
    lily: single('lily', 'cream', { h: 120, leaves: [[.18, 40, 32, 4.5], [.3, -38, 32, 4.5], [.44, 40, 27, 4], [.56, -40, 23, 3.6]], tilt: 8 }),
    forget: many([[-20, -98, -4], [2, -122, 2], [22, -92, 4]], (s, i, open) => leaf(s.at(.35), i % 2 ? 42 : -42, 22, 4.5) + (open ? put(...s.at(1).slice(0, 2), 0, .7, head.forget()) : put(...s.at(1), .55, closed('blue')))),
    jasmine: many([[-18, -96, -2], [6, -122, -6], [24, -84, 8]], (s, i, open) => [.3, .5, .7].map((t) => leaf(s.at(t), 54, 15, 4.5) + leaf(s.at(t), -54, 15, 4.5)).join('') + (open ? put(...s.at(1).slice(0, 2), 0, .82, head.jasmine()) : put(...s.at(1), .55, closed('white')))),
    violet: many([[-20, -74, -14], [3, -96, 6], [23, -68, 16]], (s, i, open) => bit('heart', 24, 13, (i - 1) * 9, -2, (i - 1) * 52 + 178 - 180, 'leaf', 1) + (open ? put(...s.at(1).slice(0, 2), (i - 1) * 8, 1, head.violet()) : put(...s.at(1), .6, closed('violet')))),
    orchid: (open) => {
      const k = open ? 1 : .8, s = stem(-6, 0, -22 * k, -118 * k, 30 * k, -126 * k, 1.5);
      return bit('round', 42, 8, -6, 0, -58, 'leaf', 1) + bit('round', 44, 8, -6, 0, 56, 'leaf', 1) + s.svg +
        [.99, .82, .64, .47].map((t, i) => { const p = s.at(t); return open ? put(p[0], p[1] + (i % 2 ? 6 : -3), i * 9 - 10, .86 - (i ? 0 : .2), head.orchid()) : put(p[0], p[1], 150, .36, closed('rose')); }).join('');
    },
    cherry: (open) => {
      const a = stem(-10, 0, -18, -70, 16, -130, 3, 'brown'), b = stem(-9, -58, 2, -80, 34, -86, 1.8, 'brown');
      const spots = [[a, .98], [a, .72], [a, .5], [b, .98], [b, .5]];
      return a.svg + b.svg + leaf(a.at(.86), -50, 15, 4) + leaf(b.at(.75), 40, 14, 4) + leaf(a.at(.3), -44, 14, 4) +
        spots.map(([s, t], i) => { const p = s.at(t); return open ? put(p[0], p[1], i * 50, .78, head.cherry()) : put(p[0], p[1], p[2] + (i % 2 ? 50 : -30), .42, closed('rose')); }).join('');
    },
    lavender: many([[-20, -112, -2], [1, -134, 2], [22, -106, 4]], (s, i, open) => leaf(s.at(.12), 24, 30, 2, 'pale') + leaf(s.at(.16), -26, 30, 2, 'pale') +
      range(open ? 9 : 7).map((j) => { const p = s.at(.58 + j * .05), z = 1 - j * .05, c = open ? (j % 2 ? 'lav' : 'violet') : (j % 3 ? 'pale' : 'lav'); return bit('round', 9 * z, 3.4 * z, p[0], p[1], p[2] + 52, c) + bit('round', 9 * z, 3.4 * z, p[0], p[1], p[2] - 52, open ? 'lav' : 'pale') + bit('round', 8 * z, 3 * z, p[0], p[1], p[2], c); }).join('')),
    olive: (open) => {
      const s = stem(-4, 0, -12, -66, 16, open ? -128 : -98, 1.7, 'brown');
      return s.svg + range(open ? 12 : 7).map((i) => { const p = s.at(.14 + i * (open ? .07 : .115)); return leaf(p, i % 2 ? 46 : -46, 31 - i * 1.1, 5, i % 3 ? 'leaf' : 'pale') + (open && i % 3 === 1 ? dot(p[0] + (i % 2 ? 6 : -6), p[1] + 6, 4.3, 'olive') : ''); }).join('') + leaf(s.at(1), 0, 21, 4.4);
    },
    fern: (open) => {
      const s = stem(0, 0, -14, -70, 12, open ? -134 : -96, 1.5), k = open ? 17 : 11;
      return s.svg + range(k).map((i) => { const t = .12 + i * .84 / k, l = 30 * Math.sin(Math.PI * (.22 + t * .74)) * (open ? 1 : .8); return leaf(s.at(t), 66, l, 3.4) + leaf(s.at(t), -66, l, 3.4, i % 2 ? 'pale' : 'leaf'); }).join('') + leaf(s.at(1), 0, 9, 2.4);
    },
    eucalyptus: (open) => {
      const s = stem(0, 0, -16, -66, 14, open ? -132 : -98, 1.5, 'brown'), k = open ? 9 : 6;
      return s.svg + range(k).map((i) => { const p = s.at(.14 + i * .8 / k), z = 1 - i * .055; return bit('round', 21 * z, 10.5 * z, p[0], p[1], p[2] - 64, i % 3 ? 'pale' : 'leaf', 1) + bit('round', 21 * z, 10.5 * z, p[0], p[1], p[2] + 64, 'pale', 1); }).join('') + bit('round', 13, 6, ...s.at(1), 'pale', 1);
    },
    rosemary: many([[-17, -104, -8], [5, -134, 2], [24, -96, 8]], (s, i, open) => range(open ? 15 : 10).map((j) => { const p = s.at(.12 + j * .058), l = 14 - j * .4; return leaf(p, 44, l, 1.5) + leaf(p, -44, l, 1.5, 'pale') + (open && j % 3 === 2 ? put(p[0] + 3, p[1], 20, .62, five('blue', 'white', 7, 3.4)) : ''); }).join('')),
    babys: (open) => {
      const r = rng(12), main = stem(0, 0, -4, -50, 2, -84, 1.2);
      return main.svg + leaf(main.at(.3), 40, 20, 2.6) + leaf(main.at(.45), -40, 20, 2.6) + range(open ? 11 : 6).map((i) => {
        const k = open ? 11 : 6, a = (-62 + i * 124 / (k - 1)) * Math.PI / 180, l = (open ? 50 : 32) + r() * 12, b = main.at(.72 + (i % 3) * .12), x = b[0] + Math.sin(a) * l * .8, y = b[1] - Math.cos(a) * l, s = stem(b[0], b[1], b[0] + Math.sin(a) * l * .2, b[1] - l * .6, x, y, .7);
        return s.svg + [[0, 0], [-7, 7], [7, 5]].map(([dx, dy], j) => `<path d="M${n(s.at(.7)[0])} ${n(s.at(.7)[1])}L${n(x + dx)} ${n(y + dy)}" stroke="${C.leaf[1]}" stroke-width=".5"/>` + (open ? put(x + dx, y + dy, j * 30, .62, ring(6, 'round', 6, 3.2, 'white') + speck(0, 0, 1.2, 'pale', 1)) : dot(x + dx, y + dy, 1.7, 'pale'))).join('');
      }).join('');
    },
    wild: many([[-23, -98, -4], [3, -130, -4], [25, -88, 8]], (s, i, open) => leaf(s.at(.3), i % 2 ? 40 : -40, 24, 3.4) + leaf(s.at(.5), i % 2 ? -40 : 40, 18, 2.8) + (open ? put(...s.at(1).slice(0, 2), 0, [.66, .78, .95][i], head[['daisy', 'poppy', 'cornflower'][i]]()) : put(...s.at(1), .6, closed(['white', 'coral', 'blue'][i])))),
  };

  const names = { olive: 'Olive branch', rose: 'Rose', cosmos: 'Cosmos', lavender: 'Lavender', sunflower: 'Sunflower', forget: 'Forget-me-not', peony: 'Peony', lily: 'Lily', tulip: 'Tulip', daisy: 'Daisy', cherry: 'Cherry blossom', hydrangea: 'Hydrangea', orchid: 'Orchid', poppy: 'Poppy', jasmine: 'Jasmine', violet: 'Violet', eucalyptus: 'Eucalyptus', babys: 'Baby’s breath', rosemary: 'Rosemary', wild: 'Wildflowers', fern: 'Fern' };

  const mound = `<path d="M-21 3C-15 -5 -6 -7 1 -6C9 -6 16 -3 21 3Z" fill="${C.soil[0]}"/><path d="M-21 3C-15 -5 -6 -7 1 -6C9 -6 16 -3 21 3" fill="none" stroke="${C.soil[2]}" stroke-width=".7" opacity=".7"/>${[[-9, -1], [-2, 1], [7, -2], [12, 1]].map(([x, y]) => speck(x, y, .9, 'soil')).join('')}`;
  const seed = `<path d="M-5 -7C-5 -13 1 -16 5 -15C6 -10 3 -5 -2 -4C-4 -4 -5 -5 -5 -7Z" fill="${C.brown[0]}" stroke="${C.brown[2]}" stroke-width=".7"/><path d="M-3 -6C-1 -9 1 -11 3 -13" fill="none" stroke="${C.cream[0]}" stroke-width=".7"/>`;
  const sprout = () => { const s = stem(0, -4, -4, -20, 1, -34, 1.8); return s.svg + leaf(s.at(1), 52, 19, 6) + leaf(s.at(1), -56, 17, 5.5, 'pale') + leaf(s.at(1), 0, 8, 2.4); };

  /** stage: 0 seed, 1 sprout, 2 bud, 3 bloom */
  const plant = (kind, stage, ground = true) =>
    (stage === 0 ? seed : stage === 1 ? sprout() : grow[kind](stage === 3)) + (ground ? mound : '');
  const svg = (kind, stage, cls = '', ground = true, label = '') =>
    `<svg class="${cls}" viewBox="-46 -162 92 168" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${plant(kind, stage, ground)}</svg>`;

  // A bouquet from real counts, such as { lily: 7, lavender: 5 }. One completion is one stem.
  const sprays = ['lavender', 'olive', 'fern', 'eucalyptus', 'rosemary', 'babys', 'wild', 'cherry', 'orchid', 'tulip'];
  const bouquet = (counts, { ribbon = '#d8a5ad' } = {}) => {
    const all = Object.entries(counts), back = [], front = [];
    // Deal one of each kind in turn, so the flowers are mixed through the bouquet.
    for (let i = 0, more = true; more; i++) { more = false; for (const [k, c] of all) if (i < c) { more = true; (sprays.includes(k) ? back : front).push(k); } }
    const size = Math.min(1, 3.5 / Math.sqrt(front.length + 1)), T = [0, 0];
    let under = '', tops = '', heads = '';
    back.forEach((k, i) => { const u = back.length < 2 ? 0 : i / (back.length - 1) - .5; tops += put(T[0], T[1], u * 82, 1.28 - Math.abs(u) * .25, grow[k](true)); });
    [-58, -44, 44, 58].forEach((a, i) => { tops += bit('point', 84, 9, 0, -14, a, i % 2 ? 'leaf' : 'pale', 1); });
    const spots = front.map((k, i) => { const a = i * 2.39996 + .6, r = Math.sqrt(i + .25) * 25 * size; return { k, i, x: Math.cos(a) * r * 1.1, y: -98 + Math.sin(a) * r * .84 }; }).sort((a, b) => Math.hypot(b.x, b.y + 98) - Math.hypot(a.x, a.y + 98));
    spots.forEach(({ k, i, x, y }) => { under += stem(0, 0, x * .25, y * .5, x, y, 1.5).svg; heads += put(x, y, x * .45 + (i % 3) * 8, +(size * .98).toFixed(2), head[k]()); });
    const ends = range(9).map((i) => stem(0, -4, (i - 4) * 1.5, 24, (i - 4) * 5.5, 52 + (i % 3) * 5, 1.7).svg).join('');
    const bow = `<g fill="${ribbon}" stroke="#84404f" stroke-width=".8"><path d="M-3 2C-12 22 -22 34 -17 60L-11 54L-6 61C-10 40 0 22 3 4Z"/><path d="M3 2C10 20 24 30 21 54L15 50L10 57C12 38 4 20 -2 4Z"/><path d="M0 0C-14 -17 -37 -16 -34 -1C-32 11 -14 9 0 2Z"/><path d="M0 0C14 -17 37 -16 34 -1C32 11 14 9 0 2Z"/></g><path d="M-6 0C-15 -6 -24 -7 -28 -3M6 0C15 -6 24 -7 28 -3" fill="none" stroke="#84404f" stroke-width=".6"/><rect x="-7" y="-6" width="14" height="13" rx="4" fill="${ribbon}" stroke="#84404f" stroke-width=".8"/>`;
    return tops + under + ends + heads + bow;
  };
  return { svg, plant, bouquet, names, kinds: Object.keys(names), colors: C };
})();
