// 相框使用同一个相机模型。屏幕坐标的单位是 CSS 像素，正深度朝向观察者。
Evergreen.frames = (() => {
  const { config, clamp, mix, smooth, TAU } = Evergreen;
  const glass = config.frame !== 'paper';

  // 分组只在换图时重算。缩略图、翻页与大图返回均读取同一组边界。
  function partition(total) {
    const limit = Math.max(1, Math.floor(config.perPage));
    const count = Math.ceil(total / limit),
      cuts = [0];
    for (let group = 0; group < count; group++) {
      const width = config.grouping === 'fixed' ? limit : Math.ceil((total - cuts[group]) / (count - group));
      cuts.push(Math.min(total, cuts[group] + width));
    }
    return cuts;
  }

  function layout(items, state, safe) {
    const w = innerWidth,
      h = innerHeight;
    const cx = w / 2,
      cy = h * 0.493;
    const span = Math.max(64, Math.min(cy - safe.top, safe.bottom - cy));
    const scale = clamp(state.zoom, 0.82, 1.15) * clamp(config.frameScale ?? 1, 0.55, 1.25);
    const size = Math.min(w * 0.166, span * 0.367, Math.sqrt((w * span) / items.length) * 0.55, 175) * scale;
    const horizontal = Math.max(28, w * 0.47 - size * 0.66);
    const vertical = Math.max(
      12,
      Math.min(horizontal * 0.5, Math.max(52, horizontal * 0.25, size * 0.72 + 10), span * 0.49)
    );
    const k = state.spread;
    for (const [j, f] of items.entries()) {
      // 星尘先抵达外圈，相框依次显影，最后一张也在同一时刻稳定下来。
      const delay = 0.25 + (0.103 * j) / items.length;
      const u = smooth((k - delay) / (0.985 - delay));
      const kick = Math.sin(u * Math.PI) * (Evergreen.motion.matches ? 0 : 1);
      const a = state.angle + state.orbit + (TAU * (j + 0.25)) / items.length - 0.47 * kick;
      const z = Math.cos(a),
        side = Math.sin(a);
      const lens = 1 / (1 - 0.216 * z);
      const near = (z + 1) * 0.5;
      const width = size * lens * u * (state.aim === f.i ? 1.069 : 1);
      const height = width * (glass ? 1.04 : 1.125);
      // 横竖屏都绕竖轴公转。只对窗口和追踪窗做约束，交会时由深度决定遮挡。
      const margin = 0.63 * Math.max(width, height) + 5;
      const px = side * horizontal * lens - state.eyeX * z * size * 0.12;
      const py = z * (vertical - state.eyeY * size * 0.093) * lens;
      f.x = clamp(cx + px * u, margin, w - margin);
      f.y = clamp(
        cy + py * u + kick * size * 0.48 * Math.sin(2.4 * j),
        safe.top + margin,
        safe.bottom - margin
      );
      if (safe.panel) {
        const panel = safe.panel;
        const blend = smooth((f.x + margin - panel.left) / (margin + 18));
        f.y = Math.min(safe.bottom - margin, f.y + Math.max(0, panel.bottom + margin - f.y) * blend);
      }
      f.z = z;
      f.width = width;
      f.height = height;
      f.opacity = smooth(u * 3) * mix(0.55, 1, smooth(near * 1.5));
      f.roll = 0.075 * Math.sin(j * 3.7 + a) + kick * 0.45 * Math.sin(j + 1);
      f.yaw = side * 0.36 + 0.09 * Math.sin(2 * a + j) + 0.8 * kick * Math.cos(1.7 * j);
      f.pitch = 0.11 * Math.cos(a + j * 2) + 0.35 * kick;
      f.shine = 50 + 61 * Math.sin(a * 2 + 0.35 * j + state.time * 0.36);
      f.rim = glass ? clamp(width * 0.058, 2, 9) : 0.045 * width;
    }
  }

  function paint(node, f, zoom = 0) {
    const css = node.style;
    css.width = f.width + 'px';
    css.height = f.height + 'px';
    css.opacity = f.opacity;
    css.setProperty('--rim', f.rim + 'px');
    css.setProperty('--glint', f.shine + '%');
    css.setProperty('--angle', f.roll * 30 + f.yaw * 44 + 122 + 'deg');
    css.setProperty('--edge', f.yaw * f.rim * 0.96 + 'px');
    css.setProperty('--curve', clamp(f.rim * 1.52, 4, 18) + 'px');
    const distance = Math.max(320, f.width * 3.8);
    f.distance = distance;
    // 先定位相框中心，再在自身坐标系内旋转，让点击区域与屏幕上的投影一致。
    css.left = f.x - f.width / 2 + 'px';
    css.top = f.y - f.height / 2 + 'px';
    css.transform =
      'perspective(' +
      distance +
      'px) rotateZ(' +
      f.roll +
      'rad) rotateY(' +
      f.yaw +
      'rad) rotateX(' +
      f.pitch +
      'rad)';
    // 纸框下沿额外留白，靠近时逐渐展开至照片本来的宽高比。
    if (node.id === 'viewer') {
      const img = node.querySelector('img');
      img.style.height = glass ? '' : mix(f.width * 0.9, f.height - 2 * f.rim, zoom) + 'px';
    }
  }

  // 与 CSS 透视变换互逆。先撤销平面自转，再求视线与照片所在平面的交点。
  function outside(f, x, y) {
    const dx = x - f.x,
      dy = y - f.y;
    const u = dx * Math.cos(f.roll) + dy * Math.sin(f.roll);
    const v = dy * Math.cos(f.roll) - dx * Math.sin(f.roll);
    const cos = Math.cos(f.yaw),
      sin = Math.sin(f.yaw);
    const a = cos - (u * sin) / f.distance,
      b = Math.sin(f.pitch) * (sin + (u * cos) / f.distance);
    const c = (-v * sin) / f.distance,
      d = Math.cos(f.pitch) + (v * cos * Math.sin(f.pitch)) / f.distance;
    const det = a * d - b * c;
    if (Math.abs(det) < 0.001) return Infinity;
    const localX = Math.abs((u * d - b * v) / det),
      localY = Math.abs((a * v - u * c) / det);
    return Math.max(localX - f.width / 2, localY - f.height / 2);
  }

  function pick(items, x, y, soft) {
    let front = null,
      close = null,
      gap = Infinity;
    for (const f of items) {
      if (f.button.hidden || !f.distance) continue;
      const delta = outside(f, x, y);
      if (delta <= 0 && (!front || f.z > front.z)) front = f;
      if (delta > 0 && delta < gap && delta <= Math.max(soft ? 17 : 2, (44 - f.width) / 2)) {
        close = f;
        gap = delta;
      }
    }
    // 真实照片优先；星核附近忽略扩大过的触摸和手势热区。
    if (front) return front.i;
    if (
      Math.hypot(x - innerWidth * 0.5, y - innerHeight * 0.493) <
      clamp(Math.min(innerHeight, innerWidth) * 0.069, 22, 48)
    )
      return -1;
    return close?.i ?? -1;
  }

  function enlarge(node, source, ratio, k, safe, state) {
    const top = state.immersive ? 20 : safe.top;
    const bottom = state.immersive ? innerHeight - 20 : safe.bottom;
    const rim = clamp(Math.min(innerWidth, innerHeight) * 0.018, 6, 15);
    const w = Math.min(innerWidth * 0.87, Math.max(42, bottom - top - 2 * rim - 10) * ratio);
    const h = w / ratio;
    const f = {
      x: mix(source.x, innerWidth / 2, k),
      y: mix(source.y, (top + bottom) / 2, k),
      width: mix(source.width, w + 2 * rim, k),
      height: mix(source.height, h + 2 * rim, k),
      rim: mix(source.rim, rim, k),
      opacity: mix(source.opacity, 1, k),
      yaw: source.yaw * (1 - k),
      pitch: source.pitch * (1 - k),
      roll: source.roll * (1 - k),
      shine: mix(source.shine, 47 + 54 * Math.sin(state.time * 0.34), k),
    };
    paint(node, f, k);
  }
  return { partition, layout, paint, pick, enlarge };
})();
