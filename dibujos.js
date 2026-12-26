// Un dibujo por ramo, hecho con su propia matemática.
// Cada función recibe el contexto, el tamaño y el tiempo en segundos.
const DIBUJOS = {
  // Números complejos: cada z del círculo unitario unido con z^m
  algebra1(c, w, h, t) {
    const R = Math.min(w, h) * .44, x = w / 2, y = h / 2, m = 3 + Math.sin(t * .35) * 1.2, n = 96;
    c.globalAlpha = .4; c.beginPath();
    c.moveTo(x - R * 1.35, y); c.lineTo(x + R * 1.35, y); c.moveTo(x, y - R * 1.1); c.lineTo(x, y + R * 1.1); c.stroke();
    c.globalAlpha = .55; c.lineWidth = 1; c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      c.moveTo(x + R * Math.cos(a), y - R * Math.sin(a));
      c.lineTo(x + R * Math.cos(a * m), y - R * Math.sin(a * m));
    }
    c.stroke();
    c.globalAlpha = 1; c.lineWidth = 2; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke();
  },

  // Lanzamiento de proyectil: misma rapidez, distintos ángulos
  fisica1(c, w, h, t) {
    const L = Math.min(w * .84, h * 1.72), x0 = (w - L) / 2, y0 = h * .93;
    const alto = (x, a) => x * Math.tan(a) - x * x / (2 * L * Math.cos(a) ** 2);
    c.globalAlpha = .5; c.beginPath(); c.moveTo(0, y0); c.lineTo(w, y0); c.stroke();
    const p = (t * .3 + .34) % 1 * .86 + .04;
    for (let g = 15; g <= 75; g += 10) {
      const a = g * Math.PI / 180, fin = L * Math.sin(2 * a), fuerte = g === 55;
      c.globalAlpha = fuerte ? 1 : .42; c.lineWidth = fuerte ? 2.5 : 1.3;
      c.setLineDash(fuerte ? [] : [5, 5]); c.beginPath();
      for (let i = 0; i <= 50; i++) { const x = fin * i / 50; c.lineTo(x0 + x, y0 - alto(x, a)); }
      c.stroke();
      if (fuerte) {
        const x = fin * p, px = x0 + x, py = y0 - alto(x, a), vx = L * .16, vy = vx * (Math.tan(a) - x / (L * Math.cos(a) ** 2));
        c.setLineDash([]); c.lineWidth = 2;
        flecha(c, px, py, px + vx, py); flecha(c, px, py, px, py - vy); flecha(c, px, py, px + vx, py - vy);
        c.beginPath(); c.arc(px, py, 7, 0, 7); c.fill();
      }
    }
  },

  // Transformación lineal: la cuadrícula y sus vectores base
  algebra2(c, w, h, t) {
    const s = (1 - Math.cos(t * .8 + 1.9)) / 2, e = Math.max(22, Math.min(w, h) / 7), x = w * .46, y = h * .58;
    const a = 1 + .35 * s, b = .75 * s, d = -.28 * s, k = 1 + .15 * s;
    const P = (u, v) => [x + e * (a * u + b * v), y - e * (d * -u + k * v)];
    const N = Math.ceil(Math.max(w, h) / e) + 3;
    c.globalAlpha = .38; c.lineWidth = 1.2; c.beginPath();
    for (let i = -N; i <= N; i++) { c.moveTo(...P(i, -N)); c.lineTo(...P(i, N)); c.moveTo(...P(-N, i)); c.lineTo(...P(N, i)); }
    c.stroke();
    c.globalAlpha = .28; c.beginPath(); for (const q of [[0, 0], [2, 0], [2, 2], [0, 2]]) c.lineTo(...P(...q)); c.fill();
    c.globalAlpha = 1; c.lineWidth = 3;
    flecha(c, ...P(0, 0), ...P(2, 0)); flecha(c, ...P(0, 0), ...P(0, 2));
  },

  // Un programa que se escribe línea a línea
  progra(c, w, h, t) {
    const L = [[0, 5, 9], [1, 6, 4, 7], [1, 3, 8], [2, 5, 6, 3], [2, 9], [3, 4, 7], [1, 6, 5], [0, 7, 3, 4]];
    const alto = h / (L.length + 1.6), u = Math.min(w / 26, 17), g = Math.min(alto * .42, 11), x0 = w * .1;
    const total = L.reduce((n, l) => n + l.length - 1, 0), van = t ? (t * 5) % (total + 8) : total;
    let k = 0, cx = x0, cy = alto;
    L.forEach((l, i) => {
      const y = alto * (i + 1); let x = x0 + u * 2.2 + l[0] * u * 2;
      c.globalAlpha = .4; c.fillRect(x0, y, u * .8, g);
      for (const n of l.slice(1)) {
        if (k++ >= van) return;
        c.globalAlpha = [.95, .6, .8][k % 3]; c.beginPath(); c.roundRect(x, y, n * u * .8, g, g / 2); c.fill();
        x += n * u * .8 + u * .6; cx = x; cy = y;
      }
    });
    if (Math.floor(t * 2) % 2 === 0) { c.globalAlpha = 1; c.fillRect(cx, cy - g * .35, 3, g * 1.7); }
  },

  // Superficie z = f(x, y) girando
  calculo3(c, w, h, t) {
    const n = 26, e = Math.min(w / 7.2, h / 3.9), g = .7 + t * .16, q = .42;
    const P = (i, j) => {
      const x = (i / n - .5) * 6.4, y = (j / n - .5) * 6.4, r = Math.hypot(x, y);
      const z = 1.35 * Math.cos(r * 1.7 - t * .9) * Math.exp(-r * .3);
      return [w / 2 + e * (x * Math.cos(g) - y * Math.sin(g)) * .84, h * .54 + e * ((x * Math.sin(g) + y * Math.cos(g)) * q - z * .9)];
    };
    c.lineWidth = 1.2;
    for (let i = 0; i <= n; i++) {
      c.globalAlpha = i % 2 ? .45 : .85;
      c.beginPath(); for (let j = 0; j <= n; j++) c.lineTo(...P(i, j)); c.stroke();
      c.beginPath(); for (let j = 0; j <= n; j++) c.lineTo(...P(j, i)); c.stroke();
    }
  },

  // Líneas de campo eléctrico de un dipolo
  electro(c, w, h, t) {
    const d = Math.min(w * .2, h * .42) * (1 + .12 * Math.sin(t * .9)), y0 = h / 2, xa = w / 2 - d, xb = w / 2 + d, n = 18;
    c.lineWidth = 1.5; c.globalAlpha = .7;
    for (const s of [1, -1]) for (let k = 0; k < n; k++) {
      const a = (k + .5) / n * Math.PI * 2;
      let x = (s > 0 ? xa : xb) + 11 * Math.cos(a), y = y0 + 11 * Math.sin(a);
      c.setLineDash([9, 5]); c.lineDashOffset = -s * t * 16; c.beginPath(); c.moveTo(x, y);
      for (let i = 0; i < 150; i++) {
        const ax = x - xa, bx = x - xb, dy = y - y0, ra = Math.hypot(ax, dy) ** 3, rb = Math.hypot(bx, dy) ** 3;
        const ex = ax / ra - bx / rb, ey = dy / ra - dy / rb, m = Math.hypot(ex, ey) || 1;
        x += s * ex / m * 5; y += s * ey / m * 5; c.lineTo(x, y);
        if (Math.hypot(x - (s > 0 ? xb : xa), y - y0) < 10 || x < -60 || x > w + 60 || y < -60 || y > h + 60) break;
        if (s < 0 && Math.abs(x - w / 2) < 3) break; // el resto ya viene desde la carga positiva
      }
      c.stroke();
    }
    c.setLineDash([]); c.globalAlpha = 1;
    for (const [x, mas] of [[xa, 1], [xb, 0]]) {
      c.beginPath(); c.arc(x, y0, 13, 0, 7); c.fill();
      c.save(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 3; c.beginPath();
      c.moveTo(x - 6, y0); c.lineTo(x + 6, y0); if (mas) { c.moveTo(x, y0 - 6); c.lineTo(x, y0 + 6); }
      c.stroke(); c.restore();
    }
  },

  // Derivada: la recta tangente recorre la curva
  calculo1(c, w, h, t) {
    const f = x => h * (.52 - .3 * Math.sin(x / w * 7.2 + .4) * (1 - x / w * .35)), x = w * (.5 + .38 * Math.sin(t * .5 - .6));
    c.globalAlpha = .4; c.beginPath(); c.moveTo(0, h * .9); c.lineTo(w, h * .9); c.moveTo(w * .08, 0); c.lineTo(w * .08, h); c.stroke();
    c.globalAlpha = 1; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i <= w; i += 3) c.lineTo(i, f(i)); c.stroke();
    const m = (f(x + 1) - f(x - 1)) / 2, u = w * .2 / Math.hypot(1, m);
    c.lineWidth = 2; c.beginPath(); c.moveTo(x - u, f(x) - u * m); c.lineTo(x + u, f(x) + u * m); c.stroke();
    c.globalAlpha = .55; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(x, f(x)); c.lineTo(x, h * .9); c.stroke();
    c.globalAlpha = 1; c.beginPath(); c.arc(x, f(x), 6.5, 0, 7); c.fill();
  },

  // Integral: sumas de Riemann cada vez más finas
  calculo2(c, w, h, t) {
    const f = x => h * (.5 - .26 * Math.sin(x / w * 5.4 + .3)), y0 = h * .92, a = w * .1, b = w * .9;
    const n = Math.round(14 + 10 * Math.sin(t * .6)), d = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const x = a + i * d, y = f(x + d / 2);
      c.globalAlpha = .3; c.fillRect(x, y, d, y0 - y); c.globalAlpha = .8; c.lineWidth = 1; c.strokeRect(x, y, d, y0 - y);
    }
    c.globalAlpha = 1; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i <= w; i += 3) c.lineTo(i, f(i)); c.stroke();
    c.globalAlpha = .5; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, y0); c.lineTo(w, y0); c.stroke();
  },

  // Para los demás ramos de física: ondas que se superponen
  onda(c, w, h, t) {
    for (let k = 0; k < 9; k++) {
      c.globalAlpha = k === 4 ? 1 : .4; c.lineWidth = k === 4 ? 2.5 : 1.2; c.beginPath();
      for (let x = 0; x <= w; x += 4) c.lineTo(x, h * (.5 + (k - 4) * .045) + h * .24 * Math.sin(x / w * 11 - t * 1.4 + k * .16) * Math.sin(x / w * Math.PI));
      c.stroke();
    }
  },

  // Para los demás ramos: curva paramétrica
  curva(c, w, h, t) {
    const R = Math.min(w * .42, h * .44);
    for (let k = 0; k < 7; k++) {
      c.globalAlpha = k ? .38 : 1; c.lineWidth = k ? 1.2 : 2.4; c.beginPath();
      for (let i = 0; i <= 240; i++) { const a = i / 240 * Math.PI * 2; c.lineTo(w / 2 + R * 1.3 * Math.sin(3 * a + t * .3 + k * .12 + .6), h / 2 + R * Math.sin(2 * a)); }
      c.stroke();
    }
  },

  // Campo de direcciones y curvas solución
  edo(c, w, h, t) {
    const e = 46, f = (x, y) => Math.sin(x * 1.15 + t * .25) * 1.15 - y * .32, Y = p => (h / 2 - p) / e, paso = 27;
    c.globalAlpha = .5; c.lineWidth = 1.5; c.beginPath();
    for (let x = paso / 2; x < w; x += paso) for (let y = paso / 2; y < h; y += paso) {
      const a = Math.atan(f(x / e, Y(y))), u = Math.cos(a) * 8, v = Math.sin(a) * 8;
      c.moveTo(x - u, y + v); c.lineTo(x + u, y - v);
    }
    c.stroke();
    c.globalAlpha = 1; c.lineWidth = 2.5;
    [.12, .4, .72, .95].forEach((k, i) => {
      let y = Y(h * k); const punto = ((t * .09 + i * .27 + .2) % 1) * w;
      let py = 0; c.beginPath();
      for (let x = 0; x <= w; x += 3) { c.lineTo(x, h / 2 - y * e); if (x <= punto) py = h / 2 - y * e; y += f(x / e, y) * 3 / e; }
      c.stroke(); c.beginPath(); c.arc(punto, py, 5.5, 0, 7); c.fill();
    });
  },
};

function flecha(c, x1, y1, x2, y2) {
  const l = Math.hypot(x2 - x1, y2 - y1); if (l < 6) return;
  const a = Math.atan2(y2 - y1, x2 - x1), p = Math.min(11, l * .5);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - Math.cos(a) * p * .6, y2 - Math.sin(a) * p * .6); c.stroke();
  c.beginPath(); c.moveTo(x2, y2);
  c.lineTo(x2 - p * Math.cos(a - .45), y2 - p * Math.sin(a - .45)); c.lineTo(x2 - p * Math.cos(a + .45), y2 - p * Math.sin(a + .45)); c.fill();
}

// Pone un dibujo en un canvas. Se anima siempre, o solo al pasar sobre `zona`.
const dibujoDe = (id, area) => DIBUJOS[id] ? id : {fisica: 'onda', info: 'progra'}[area] || 'curva';

function lienzo(ramo, zona) {
  const id = dibujoDe(ramo.id, ramo.clase);
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  const quieto = matchMedia('(prefers-reduced-motion:reduce)');
  cv.setAttribute('aria-hidden', 'true');
  let t = 0, antes = 0, andando = false, w = 0, h = 0;
  const pintar = () => {
    if (!w || !h) return;
    c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    c.clearRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 1.5; c.lineJoin = c.lineCap = 'round'; c.globalAlpha = 1; c.setLineDash([]);
    DIBUJOS[id](c, w, h, t);
  };
  const cuadro = ahora => {
    if (!andando || !cv.isConnected) { andando = false; return; }
    t += Math.min(.05, (ahora - antes) / 1000); antes = ahora; pintar(); requestAnimationFrame(cuadro);
  };
  const andar = () => { if (andando || quieto.matches) return; andando = true; antes = performance.now(); requestAnimationFrame(cuadro); };
  const parar = () => { andando = false; };
  const ro = new ResizeObserver(() => {
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; pintar();
    if (!zona) andar();
  });
  ro.observe(cv);
  if (zona) {
    zona.addEventListener('pointerenter', andar); zona.addEventListener('pointerleave', parar);
    zona.addEventListener('focus', andar); zona.addEventListener('blur', parar);
  }
  return cv;
}
