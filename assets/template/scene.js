// 尺寸采用 CSS 像素。树的高度是三维场景中一个长度单位。
const Evergreen = (() => {
  const el = (id) => document.getElementById(id);
  const config = JSON.parse(el('settings').textContent);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
  function random(seed) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  const palettes = {
    gold: {
      gold: '#ffd595',
      light: '#fff6e0',
      pine: '#b7c8ff',
      bead: '#c2372c',
      sky: '#030519',
      haze: '#20296d',
      mist: '#753965',
      ink: '#462809',
    },
    ice: {
      gold: '#a9e6ff',
      light: '#f7fbff',
      pine: '#58aaff',
      bead: '#9d80ff',
      sky: '#03091c',
      haze: '#205596',
      mist: '#176974',
      ink: '#062345',
    },
    rose: {
      gold: '#ffbbbd',
      light: '#fff1e1',
      pine: '#c094f5',
      bead: '#ff4584',
      sky: '#14051c',
      haze: '#593166',
      mist: '#882549',
      ink: '#42122b',
    },
  };
  const colors = { ...(palettes[config.palette] || palettes.gold), ...config.colors };
  for (const [k, v] of Object.entries(colors)) document.documentElement.style.setProperty('--' + k, v);
  const TAU = Math.PI * 2;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  return { el, config, colors, clamp, mix, smooth, random, TAU, motion };
})();

Evergreen.scene = function () {
  const { el, colors, clamp, mix, smooth, random, TAU } = Evergreen;
  const dustSpeed = clamp(Evergreen.config.dustSpeed ?? 1, 0, 4);
  const sky = el('scenery').getContext('2d');
  const front = el('glints').getContext('2d');
  let width, height, center, middle, unit, ratio, snow, lights, topper, particles, shown, axisY;

  function halo(c, x, y, r, color, strength, aspect = 1) {
    c.save();
    c.translate(x, y);
    c.scale(1, aspect);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color);
    g.addColorStop(0.38, color + '55');
    g.addColorStop(1, color + '00');
    c.globalAlpha *= strength;
    c.fillStyle = g;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
  }
  function sparkle(c, x, y, r, color) {
    c.save();
    c.translate(x, y);
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      c.moveTo(0, -r);
      c.quadraticCurveTo(r * 0.04, -r * 0.04, 0.78 * r, 0);
      c.lineTo(0, 0);
      c.rotate(Math.PI / 2);
    }
    c.fill();
    c.restore();
  }
  // 前景光点沿视线穿过焦面，越靠近镜头越柔和。缓存光斑以减少每帧的渐变分配。
  const specks = [colors.gold, '#90b8ff', colors.pine, '#ffb286'].map((tint) => {
    const dot = document.createElement('canvas');
    dot.width = dot.height = 72;
    const c = dot.getContext('2d');
    halo(c, 36, 36, 36, tint, 0.36);
    const lens = c.createRadialGradient(36, 36, 0, 36, 36, 24);
    lens.addColorStop(0, '#fffffff6');
    lens.addColorStop(0.25, tint + 'd6');
    lens.addColorStop(0.61, tint + '86');
    lens.addColorStop(0.76, tint + '4a');
    lens.addColorStop(1, tint + '00');
    c.fillStyle = lens;
    c.fillRect(0, 0, 72, 72);
    return dot;
  });
  const dust = random(1549);
  const wakes = Array.from({ length: 320 }, (_, i) => ({
    angle: dust() * TAU,
    level: dust() - 0.5,
    travel: 0.09 + 0.56 * dust(),
    start: dust(),
    rate: 0.075 + 0.145 * dust(),
    sprite: specks[i % specks.length],
  }));
  function flyby(c, state, cx, cy, eyeX, eyeY) {
    if (Evergreen.motion.matches || state.spread <= 0) return;
    const k = state.spread;
    const speed = dustSpeed;
    for (const [i, w] of wakes.entries()) {
      const transient = i < 210;
      if (transient && k >= 1) continue;
      const cycle = transient
        ? clamp((k - w.start * 0.35) / 0.65)
        : (state.time * w.rate * speed + w.start) % 1;
      if (!cycle || cycle >= 1) continue;
      const z = 0.94 * cycle;
      const lens = 1 / (1 - z);
      const a = w.angle - state.angle - state.orbit * speed * (0.6 + 0.7 * w.travel);
      const x = cx + (width * 0.4 * w.travel * Math.cos(a) - eyeX * z) * lens * k;
      const y = cy + (height * 0.54 * w.level - eyeY * z) * lens;
      if (x < -30 || y < -30 || x > width + 30 || y > height + 30) continue;
      const focus = smooth((z - 0.51) * 3);
      const r = Math.min(39, (2.5 + 3.6 * w.travel) * lens * (0.91 + focus * 0.68));
      c.globalAlpha = (transient ? 0.39 : 0.76) * Math.sin(Math.PI * cycle) * k * (0.64 + focus * 0.36);
      c.drawImage(w.sprite, x - r, y - r, 2 * r, 2 * r);
      if (z < 0.47 && i % 4 === 0) sparkle(c, x, y, r * 1.25, colors.light);
    }
    c.globalAlpha = 1;
  }
  // 多尺度噪声在离屏画布中合成星云，旋转树体时背景不跟着转。
  function background() {
    const c = sky,
      rand = random(939);
    const fog = document.createElement('canvas');
    const scale = Math.min(1, 760 / Math.max(width, height));
    const w = (fog.width = Math.ceil(width * scale)),
      h = (fog.height = Math.ceil(height * scale));
    const tex = fog.getContext('2d'),
      px = tex.createImageData(w, h);
    const lut = Float32Array.from({ length: 65536 }, () => rand());
    const sample = (x, y) => lut[(x & 255) + ((y & 255) << 8)];
    function noise(x, y) {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = smooth(x - i),
        v = smooth(y - j);
      return mix(mix(sample(i, j), sample(i + 1, j), u), mix(sample(i, j + 1), sample(i + 1, j + 1), u), v);
    }
    function clouds(x, y) {
      let sum = 0,
        weight = 0.5;
      for (let j = 0; j < 7; j++) {
        sum += weight * noise(x, y);
        const prev = x;
        x = 1.66 * x + 1.32 * y + 21;
        y = 1.66 * y - 1.32 * prev + 5;
        weight *= 0.51;
      }
      return sum;
    }
    const rgb = (code) => code.match(/[0-9a-f]{2}/gi).map((v) => parseInt(v, 16));
    const night = rgb(colors.sky),
      haze = rgb(colors.haze),
      mist = rgb(colors.mist);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const a = x / w - 0.5,
          b = y / h - 0.5,
          u = x / h,
          v = y / h;
        const n = clouds(u * 3.1 + 16, v * 3.2);
        const z = clouds(u * 6.8 + 2 * n, v * 7.2 + n);
        const d = b + 0.43 * a - 0.28 * (n - 0.5) - 0.082 * Math.sin(u * 4.8);
        const light = Math.exp(-d * d * 19) * (0.12 + 0.78 * n);
        const veil = light * (0.24 + z * z * 2.35);
        const band = Math.exp(-Math.abs(d + 0.052) * 9) * Math.max(0, n + z - 0.78) * 1.47;
        const dx = (x - w * 0.5) / (unit * scale),
          dy = (y - middle * scale) / (unit * scale);
        const shade = Math.exp(-((dx / 0.42) ** 2 + (dy / 0.66) ** 2));
        const density = (0.82 - 0.68 * (a * a + b * b)) * (1 - 0.68 * shade);
        const p = 4 * (y * w + x);
        for (let k = 0; k < 3; k++)
          px.data[p + k] = night[k] + density * (0.76 * veil * haze[k] + 0.72 * band * mist[k]);
        px.data[p + 3] = 255;
      }
    tex.putImageData(px, 0, 0);
    c.drawImage(fog, 0, 0, width, height);
    c.globalCompositeOperation = 'screen';
    const extent = Math.min(width, height);
    halo(c, center, middle, unit * 0.7, colors.haze, 0.31, 1.24);
    halo(c, center, middle - unit * 0.51, unit * 0.27, colors.gold, 0.09);
    halo(c, center, middle + unit * 0.51, unit * 0.48, colors.gold, 0.1, 0.26);
    for (let i = 0; i < (width * height) / 92; i++) {
      const x = rand() * width,
        y = rand() * height,
        e = rand() ** 14;
      const tint = i % 4 === 0 ? '#a5c8ff' : i % 6 === 1 ? colors.gold : '#edf2ff';
      c.globalAlpha = (0.15 + rand() * 0.57) * (0.46 + 0.49 * e);
      if (e > 0.71) halo(c, x, y, 3 + 9 * rand(), tint, 0.32);
      c.fillStyle = tint;
      c.beginPath();
      c.arc(x, y, 0.22 + e * 1.17, 0, TAU);
      c.fill();
      if (e > 0.933) sparkle(c, x, y, 2 + rand() ** 2 * 9, colors.light);
    }
    c.globalAlpha = 1;
    const vignette = c.createRadialGradient(
      center,
      middle,
      extent * 0.17,
      center,
      middle,
      Math.hypot(width, height) * 0.54
    );
    vignette.addColorStop(0, '#01050e00');
    vignette.addColorStop(1, '#010512a8');
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = vignette;
    c.fillRect(0, 0, width, height);
    snow = Array.from({ length: Math.round((width * height) / 4300 + 44) }, () => [
      rand(),
      rand(),
      rand(),
      rand(),
    ]);
    lights = Array.from({ length: 800 }, () => [rand() * TAU, rand(), rand()]);
    // 星尖采用数层透明衍射光，中心保留一枚立体的八角星。
    topper = document.createElement('canvas');
    topper.width = topper.height = 768;
    const star = topper.getContext('2d');
    star.translate(384, 384);
    halo(star, 0, 0, 384, colors.gold, 0.27);
    halo(star, 0, 0, 181, colors.gold, 0.64);
    halo(star, 0, 0, 66, colors.light, 1);
    for (let j = 0; j < 8; j++) {
      const r = j % 2 ? 101 : j % 4 ? 352 : 278;
      const beam = star.createLinearGradient(0, 0, 0, -r);
      beam.addColorStop(0, '#ffffff');
      beam.addColorStop(0.25, colors.light + 'b3');
      beam.addColorStop(1, colors.gold + '00');
      for (const width of [2, 6, 16]) {
        star.fillStyle = beam;
        star.globalAlpha = 2 / width;
        star.beginPath();
        star.moveTo(-width, 0);
        star.lineTo(0, -r);
        star.lineTo(width, 0);
        star.fill();
      }
      star.globalAlpha = 1;
      for (const sign of [-1, 1]) {
        star.fillStyle = sign === 1 ? colors.light : '#ffffff';
        star.beginPath();
        star.moveTo(0, 0);
        star.lineTo(15 * sign, -20);
        star.lineTo(0, j % 2 ? -55 : -87);
        star.closePath();
        star.fill();
      }
      star.rotate(TAU / 8);
    }
    halo(star, 0, 0, 38, '#ffffff', 1);
  }

  function resize() {
    width = innerWidth;
    height = innerHeight;
    center = width * 0.5;
    const head = el('headline').getBoundingClientRect().bottom;
    const floor = document.querySelector('footer').getBoundingClientRect().top;
    const space = height < 531 ? 18 : clamp(height * 0.075, 26, 68);
    const top = el('headline').hidden ? height * 0.127 : Math.min(head + space, height * 0.34);
    const bottom = el('headline').hidden ? Math.min(height * 0.839, floor - height * 0.052) : floor - space;
    unit = Math.min(width * 1.028, Math.max(120, bottom - top));
    middle = (top + bottom) * 0.5;
    ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3700000 / (width * height)));
    for (const c of [sky, front]) {
      c.canvas.width = Math.round(width * ratio);
      c.canvas.height = Math.round(height * ratio);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    background();
    if (!particles) particles = Evergreen.particles(el('particles'));
    particles.resize(width, height, ratio);
  }
  function draw(state) {
    const { time, angle, spread, gather, pulse, orbit, zoom } = state;
    const fit = mix(unit, Math.min(width * 1.042, height * 0.765), state.framing);
    const size = (shown = fit * mix(zoom, 1, spread));
    const cx = center,
      cy = (axisY = mix(middle, height * 0.493, Math.max(state.framing, spread)));
    const eyeX = state.eyeX * Math.min(width, height) * 0.061;
    const eyeY = state.eyeY * Math.min(width, height) * 0.058;
    sky.canvas.style.transform = 'translate3d(' + eyeX * 0.13 + 'px,' + eyeY * 0.13 + 'px,0) scale(1.04)';
    const c = front;
    c.clearRect(0, 0, width, height);
    c.globalCompositeOperation = 'screen';
    const base = 1 - smooth(spread * 2.35);
    halo(c, cx, cy + size * 0.505, size * 0.56, colors.gold, 0.29 * base, 0.105);
    halo(c, cx, cy - size * 0.18, size * 0.36, colors.light, 0.056 * (1 - spread), 1.31);
    // 基座绕树体成环，炸开时跟随粒子退场。
    if (base > 0) {
      c.save();
      c.translate(cx, cy + size * 0.504);
      c.scale(size, size);
      c.globalAlpha = 0.32 * base;
      c.strokeStyle = colors.gold;
      for (const radius of [0.338, 0.41, 0.426]) {
        c.lineWidth = 0.75 / size;
        c.beginPath();
        c.ellipse(0, 0, radius, radius * 0.114, 0, 0, TAU);
        c.stroke();
      }
      for (const [theta, r, q] of lights) {
        const a = theta - angle * 0.37;
        c.globalAlpha = base * (0.21 + 0.56 * q);
        const d = 0.215 + 0.27 * r;
        const x = d * Math.cos(a) - (d * Math.sin(a) * eyeX) / size,
          y = d * (0.11 - (eyeY * 0.35) / size) * Math.sin(a) - 0.042 * q ** 6;
        c.fillStyle = colors.gold;
        c.beginPath();
        c.arc(x, y, (0.55 + q ** 3 * 1.15) / size, 0, TAU);
        c.fill();
        if (q > 0.967) sparkle(c, x, y, 5 / size, colors.light);
      }
      c.restore();
    }
    particles.render({
      cx,
      cy,
      size,
      width,
      height,
      ratio,
      time,
      angle,
      orbit: orbit * dustSpeed,
      spread,
      gather,
      pulse,
      eyeX,
      eyeY,
    });
    const heat = 1 + 0.055 * Math.cos(2.7 * time);
    const descend = smooth((state.progress - 0.155) / 0.566);
    const starY = cy - size * (0.52 - 0.055 * gather) * (1 - descend);
    const r = size * heat * mix(0.27, 0.216, spread);
    // 同一颗星从树尖落到公转中心。光雾只围绕星芯，近处相片由上层独立绘制。
    halo(c, cx, starY, size * 0.2, colors.gold, 0.2 - 0.16 * spread);
    c.drawImage(topper, cx - r, starY - r, r * 2, r * 2);
    if (spread > 0) {
      halo(c, cx, cy, size * 0.78, colors.mist, 0.127 * spread);
      halo(c, cx, cy, size * 0.37, colors.gold, 0.077 * spread);
      halo(c, cx, cy, size * 0.082, colors.light, 0.57 * spread);
      halo(c, cx, cy, size * 0.41, colors.light, 0.64 * spread, 0.006);
      flyby(c, state, cx, cy, eyeX, eyeY);
    }
    if (pulse > 0) halo(c, cx, cy, size * 0.71, colors.gold, pulse * 0.52);
    if (state.open && spread > 0 && spread < 0.8 && !Evergreen.motion.matches) {
      const flash = Math.sin((Math.PI * spread) / 0.8);
      halo(c, cx, cy, size * 0.47, colors.gold, 0.41 * flash);
      // 从同一光源分批释放星火。每个光点都沿自己的方向减速，随展开进度淡出。
      c.save();
      for (let j = 0; j < 76; j++) {
        const t = clamp((spread - 0.09 - (j % 9) * 0.017) / 0.54);
        const a = j * 2.29;
        const d = (0.042 + (0.098 * (j % 11)) / 11) * (1 - (1 - t) ** 2) * size;
        c.globalAlpha = 0.73 * Math.sin(t * Math.PI);
        const x = cx + Math.cos(a) * d,
          y = cy + Math.sin(a) * d;
        const w = 4 + 5 * (j % 3);
        c.drawImage(specks[j % specks.length], x - w, y - w, w * 2, w * 2);
        sparkle(c, x, y, 2 + (j % 4), colors.light);
      }
      c.restore();
      halo(c, cx, cy, size * 0.13, colors.light, 0.79 * flash ** 3);
    }
    for (const [a, b, s, l] of snow) {
      const x = width * a + 17 * Math.sin(6 * l + time * 0.35) - eyeX * s,
        y = (((height + 30) * b + time * (1 + 3 * s)) % (height + 30)) - 15 - eyeY * s;
      c.globalAlpha = (0.081 + 0.42 * l) * (0.77 + 0.22 * Math.sin(time + s * 61));
      if (s > 0.94) halo(c, x, y, 6 + s * 6, colors.light, 0.6);
      else {
        c.beginPath();
        c.arc(x, y, 0.55 + 1.4 * s, 0, TAU);
        c.fillStyle = colors.light;
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }
  function contains(x, y, open) {
    if (open) return Math.hypot(x - center, y - height * 0.493) < clamp(unit * 0.2, 54, 140);
    const u = (y - axisY) / shown + 0.5;
    return u > -0.095 && u < 1.1 && Math.abs(x - center) < shown * (0.12 + Math.max(0, u) * 0.37);
  }
  return { resize, draw, contains };
};
