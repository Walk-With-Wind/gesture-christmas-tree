// 每颗星保留树上的位置。张掌时才绘制额外的细尘，回收时沿同一条轨迹返回。
Evergreen.stardust = function (tree) {
  const { random, config, TAU, clamp } = Evergreen;
  const count = tree.length / 8;
  const density = clamp(config.dustDensity ?? 1, 0, 2.5);
  const total = count + Math.round(1.95 * count * density);
  const data = new Float32Array(total * 16);
  const rand = random(120731);
  const bell = () => rand() + rand() + rand() - 1.5;

  // 共用空间朝向和角速度的一簇粒子在公转时不会散成均匀的雾。
  const beams = Array.from({ length: 50 }, (_, i) => {
    const angle = i * TAU * 0.381966 + rand() * 0.32;
    const y = (i + rand()) / 25 - 1;
    return {
      angle,
      y,
      flat: Math.sqrt(1 - y * y),
      length: 0.16 + 0.23 * rand(),
      width: 0.011 + 0.063 * rand() ** 2,
      knot: 0.45 + 0.54 * rand(),
      speed: 0.78 + 0.43 * rand(),
      power: 0.3 + 1.15 * rand() ** 1.45,
      hue: rand() - 0.425,
    };
  });
  // 每行包含树坐标、闪烁种子、公转参数、光学参数四组数据。
  for (let i = 0; i < total; i++) {
    const offset = 16 * i,
      extra = i >= count;
    const src = (extra ? Math.floor(rand() * count) : i) * 8;
    for (let k = 0; k < 8; k++) data[offset + k] = tree[src + k];
    if (extra) {
      data[offset + 3] = -1;
      data[offset + 6] = rand();
      data[offset + 7] = rand();
    }
    const group = rand(),
      hot = rand();
    let angle, level, radius, rate, flux, tone, diameter;
    const spike = hot < 0.00265;
    if (group < 0.51) {
      // 外围保留细小的冷暖光点，有一部分穿出画幅，避免沿边缘围成轮廓。
      angle = tree[src] + bell() * 0.45;
      radius = 0.15 + 0.61 * Math.sqrt(rand());
      level = (rand() - 0.5) * 1.08 + tree[src + 2] * 0.22;
      rate = 0.38 + 0.38 * rand();
      flux = 0.245 + 0.6 * rand() ** 1.55;
      tone = rand() * 1.86 - 0.79;
      diameter = 1.3 + rand() ** 2 * 1.76;
    } else if (group < 0.73) {
      // 中层形成松散的球体，让星束之间仍有可见的独立微粒。
      angle = tree[src] + 0.22 * bell();
      const lat = 2 * rand() - 1;
      const reach = 0.042 + 0.38 * rand() ** 0.76;
      level = lat * reach;
      radius = reach * Math.sqrt(1 - lat * lat);
      rate = 0.62 + rand() * 0.55;
      flux = 0.25 + rand() * 0.56;
      tone = rand() * 1.72 - 0.78;
      diameter = 1.32 + 1.42 * rand() ** 2;
    } else {
      // 星束中段略疏，在不同距离形成亮结。横向抖动随距离增大，避免直线和实心光带。
      const jet = beams[Math.floor(rand() * beams.length)];
      const knot = rand() < 0.22;
      const along = jet.length * (knot ? jet.knot + 0.127 * bell() : 0.11 + 0.96 * rand() ** 0.83);
      const scatter = (0.0055 + along * jet.width) * (knot ? 0.81 : 1);
      const x = Math.cos(jet.angle) * jet.flat * along + bell() * scatter;
      const z = Math.sin(jet.angle) * jet.flat * along + bell() * scatter;
      angle = Math.atan2(z, x);
      radius = Math.hypot(x, z);
      level = jet.y * along + bell() * scatter;
      rate = jet.speed;
      flux = jet.power * (0.26 + 0.67 * rand());
      tone = clamp(jet.hue + bell() * 0.89, -1, 1);
      diameter = 1.38 + rand() * 1.36;
    }
    data[offset + 8] = angle;
    data[offset + 9] = radius;
    data[offset + 10] = level;
    data[offset + 11] = rate;
    data[offset + 12] = spike ? 20 + rand() ** 2 * 31 : diameter;
    data[offset + 13] = tone;
    data[offset + 14] = spike ? 0.7 + 0.7 * rand() : flux;
    data[offset + 15] = spike ? 1 : 0;
  }
  return { data, count, total };
};
