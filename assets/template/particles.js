// polar = 方位角、离轴距离、相对高度、类别。每个顶点另存尺寸、亮度和两个独立随机数。
Evergreen.particles = function (canvas) {
  const { random, TAU, clamp, config, colors, mix } = Evergreen;
  const rand = random(0xdec25);
  const total = Math.max(
    1000,
    Math.round(config.count * (matchMedia('(pointer:coarse)').matches ? 0.65 : 1))
  );
  const buffer = [];
  function add(azimuth, distance, y, kind, size, value) {
    buffer.push(azimuth, distance, y, kind, size, value, rand(), rand());
  }
  // 轮生枝由主枝、交替的小枝和末端的亮叶构成。每一层下缘微微外翻。
  for (let level = 0; level < 12; level++) {
    const t = (level + 1) / 12,
      n = 10 + 2 * level;
    const reach = 0.018 + 0.365 * t;
    for (let j = 0; j < n; j++) {
      const direction = ((j + 0.36 * rand()) * TAU) / n + level * 0.67;
      const branch = reach * (0.87 + 0.17 * rand()),
        dy = 0.038 + 0.067 * t;
      const root = t * 0.986 - 0.494 - dy + rand() * 0.023;
      const shade = 0.52 + 0.48 * rand();
      const count = Math.ceil((total * 0.67 * t ** 0.7) / (7.51 * n));
      for (let k = 0; k < count; k++) {
        const s = rand() ** 0.67;
        const gap = (rand() - 0.5) * Math.min(0.8, 8.7 / n) * (1.16 - 0.79 * s);
        const d = branch * (s + 0.05 * rand());
        const y =
          root + dy * (s * 1.39 - 0.49 * s ** 6) - (0.007 + 0.02 * t) * rand() + Math.abs(gap) * t * 0.16;
        const ice = rand() > 0.685,
          light = rand() ** 2;
        add(
          direction + gap,
          d,
          y,
          ice ? 1 : 0,
          0.66 + rand() ** 2 * 1.75,
          shade * (0.1 + 0.96 * light) * (0.47 + s * 0.58)
        );
      }
    }
  }
  for (let i = 0; i < total * 0.16; i++) {
    const f = rand() ** 0.73,
      a = rand() * TAU,
      r = (0.03 + 0.354 * f) * (0.7 + 0.38 * rand());
    add(a, r, f * 0.96 - 0.49, rand() < 0.73 ? 1 : 0, 0.72 + rand() ** 2 * 2.3, 0.24 + rand() * 0.7);
  }
  // 两束绕行的细金丝，一束间断的灯珠。
  const length = Math.ceil(total * 0.117);
  for (let i = 0; i < length; i++) {
    const f = i / length,
      u = Math.sqrt(f * 0.79 + 0.021) * 1.32 - 0.19;
    const a = TAU * (u * 4.75 - 0.14),
      strand = i % 4;
    const y = u * 0.954 - 0.485 + 0.023 * Math.sin(a * 2 + 0.55) * u;
    const diff = strand === 3 ? 0.021 * Math.sin(5 * a) * u : strand === 2 ? 0.026 : 0;
    const width = strand === 3 ? 0.022 : 0.004;
    add(
      a,
      0.039 + u * 0.373 + width * rand(),
      y + diff + width * (rand() - 0.5),
      2,
      0.6 + rand() * 1.21,
      0.45 + 0.5 * rand()
    );
  }
  for (let i = 0; i < 210; i++) {
    const u = Math.sqrt((i / 210) * 0.96 + 0.04) * 1.25 - 0.25;
    const a = TAU * (u * 4.75 - 0.14);
    add(
      a,
      0.042 + u * 0.373,
      u * 0.954 - 0.485 + 0.023 * Math.sin(a * 2 + 0.55) * u,
      3,
      1.5 + rand() * 3.2,
      0.85 + rand() * 0.33
    );
  }
  for (let i = 0; i < 360; i++) {
    const u = 0.025 + rand() ** 0.69 * 0.95;
    add(
      i * 2.8,
      0.028 + (0.335 + 0.047 * rand()) * u,
      u - 0.495,
      3,
      1.5 + rand() ** 3 * 4.9,
      0.55 + 0.5 * rand()
    );
  }
  for (let i = 0; i < 92; i++) {
    const u = 0.09 + 0.86 * Math.sqrt((i + 0.2) / 92);
    add(i * 2.4, 0.047 + 0.345 * u, u - 0.5, 3, (5 + rand() ** 3 * 8) * (0.85 + 0.23 * u), 1);
  }
  // 装饰球为可选项，亮点与球面使用不同的片元着色方式。
  const ornaments = Math.max(0, Math.floor(config.ornaments || 0));
  for (let i = 0; i < ornaments; i++) {
    const t = 0.12 + 0.82 * Math.sqrt((i + 0.25) / ornaments);
    add(i * 2.4, 0.044 + 0.352 * t, t - 0.5, i % 3 ? 4 : 5, (7 + rand() * 8) * (0.7 + 0.4 * t), 1);
  }
  const { data: points, count: treeCount, total: pointCount } = Evergreen.stardust(buffer);
  const intensity = clamp(config.dustGlow ?? 1, 0, 2);
  buffer.length = 0;
  const vertex = `
    precision highp float;
    attribute vec4 polar, detail, path, optics;
    uniform vec2 resolution, origin, eye;
    uniform float t, size, ratio, az, phase, open, charge, pulse, motion, intensity;
    uniform vec3 fir, gold, light, ornament;
    varying vec3 tint;
    varying float kind, strength, spark;
    void main() {
      spark=open;
      float grain=detail.z, track=detail.w;
      float yaw=polar.x-az;
      float p=smoothstep(.025+.155*grain,.78+.22*track,open);
      float wave=sin(p*3.141593)*motion;
      vec3 home=vec3(cos(yaw)*polar.y,polar.z,sin(yaw)*polar.y);
      home.y+=.002*sin(t*1.8+15.*track);
      home*=1.-.11*charge;
      // 绽放以视口比例投影。镜头前后成簇的粒子共用方位变化。
      float a=path.x-az-phase*path.w;
      float z=sin(a)*path.y*1.16;
      vec2 dest=vec2(cos(a)*path.y,path.z)*resolution;
      float travel=1.-(1.-p)*(1.-p);
      float rush=wave*(.35+.56*grain);
      vec2 xy=mix(size*home.xy,dest*(1.+rush),travel);
      xy.y-=motion*size*.11*wave*(1.-p);
      float depth=mix(home.z,z,p)+wave*.39*track;
      float lens=1./(1.-depth*.48);
      vec2 screen=origin+(xy-eye*depth)*lens;
      gl_Position=vec4((screen/resolution*2.-1.)*vec2(1.,-1.),0.,1.);

      // 聚合时保留枝叶的亮暗分布，飞离树身后由独立的色温、焦距和脉动决定亮度。
      float flicker=.5+.5*cos(t*(1.4+grain*2.)+track*231.);
      float glimmer=pow(flicker,6.);
      float near=smoothstep(-.22,.21,home.z);
      kind=polar.w;
      tint=kind<.5?mix(fir,light,.24*grain*grain):kind<1.5?mix(gold,light,grain):kind<3.5?mix(gold,light,glimmer*.64):kind<4.5?ornament:gold;
      if(kind>1.5 && kind<3.5) tint*=vec3(1.,.87,.66);
      strength=detail.y*(.21+1.04*near)*(.64+.62*flicker+glimmer*.37);
      if(kind<.5) strength*=.94;
      float tip=1.-smoothstep(.31,.54,polar.z+.51);
      strength*=1.+.28*tip+.4*step(.11,polar.y);
      if(kind>1.5 && kind<2.5) strength*=.36+.73*near;
      if(kind>3.5) strength=.45+near*.57;
      strength*=1.+.37*charge+pulse;
      float dotSize=detail.x*clamp(size/510.,.81,1.65);
      float bloom=kind>3.5?1.2:kind>2.5?6.9:kind>1.5?2.55:2.;
      float diameter=dotSize*bloom;

      if(open>0.) {
        float extra=1.-step(0.,kind);
        float release=smoothstep(0.,.54,p);
        float front=smoothstep(-.7,.81,depth);
        float portrait=1.-smoothstep(.61,1.38,resolution.x/resolution.y);
        float focus=clamp(sqrt(resolution.x*resolution.y/690000.),.92,1.72);
        float twinkle=.60+.55*flicker+.29*glimmer;
        float energy=optics.z*(.67+.58*front)*twinkle*mix(.86,1.055,portrait);
        energy*=mix(1.,smoothstep(.11,.79,open),extra*.72);
        float ignition=(1.-smoothstep(.16,.65,open))*motion;
        vec3 warm=clamp(mix(vec3(1.),gold,1.59),.06,1.);
        vec3 cold=clamp(mix(vec3(1.),fir,1.84),.06,1.);
        vec3 dust=mix(vec3(1.,.988,.96),optics.y<0.?cold:warm,abs(optics.y));
        dust=mix(dust,warm,.37*ignition);
        dust=mix(dust,light,.14*glimmer);
        float endSize=optics.x*focus*(optics.w>.5?1.:1.12);
        if(optics.w>.5) {
          energy*=.62+.37*flicker+.82*glimmer;
          endSize*=.81+.29*glimmer;
        }
        if(extra>.5) {
          strength=0.;
          diameter=endSize;
        }
        if(optics.w>.5)kind=3.;
        else if(extra>.5||release>.96)kind=1.;
        tint=mix(tint,dust,release);
        tint=mix(tint,light,ignition*.29);
        strength=mix(strength,energy*mix(.83,1.,intensity),release);
        diameter=mix(diameter,endSize,release);
      }
      gl_PointSize=max(1.,diameter*lens*ratio);
    }`;
  const fragment = `
    precision mediump float;
    varying vec3 tint;
    varying float kind, strength, spark;
    void main() {
      vec2 uv=gl_PointCoord*2.-1.;
      float r=dot(uv,uv);
      if(r>1.)discard;
      if(kind>3.5) {
        vec3 normal=vec3(uv,sqrt(1.-r));
        float shine=max(0.,dot(normal,normalize(vec3(-.42,-.54,.76))));
        vec3 enamel=tint*(.24+.7*shine+.65*pow(r,3.));
        enamel+=vec3(1.,.94,.78)*(.98*pow(shine,49.)+.28*pow(shine,9.));
        float edge=1.-smoothstep(.73,1.,r);
        gl_FragColor=vec4(clamp(enamel*strength,0.,1.)*edge,edge);
      } else {
        float lum=exp(-r*5.3)+.08*(1.-r);
        if(kind>2.5) {
          float axis=min(abs(uv.x),abs(uv.y));
          float narrow=pow(max(0.,1.-axis*30.),2.)*pow(1.-r,5.);
          float flare=exp(-axis*40.)*pow(1.-sqrt(r),2.);
          float lens=.075*exp(-6.*r)+.62*flare+.58*exp(-46.*r)+1.88*exp(-166.*r);
          lum=mix(.117*exp(-6.*r)+.87*narrow+1.6*exp(-132.*r),lens,smoothstep(.02,.65,spark));
        }
        // 画布使用预乘透明度，发光像素也需要覆盖率，否则合成时会消失。
        vec3 radiance = clamp(tint*lum*strength,0.,1.);
        gl_FragColor = vec4(radiance, max(radiance.r, max(radiance.g, radiance.b)));
      }
    }`;

  function gpu(gl) {
    const prog = gl.createProgram();
    for (const [type, code] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(prog, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const stars = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, stars);
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    const attributes = ['polar', 'detail', 'path', 'optics'].map((name) => gl.getAttribLocation(prog, name));
    function bindStars() {
      gl.useProgram(prog);
      gl.enable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, stars);
      attributes.forEach((a, i) => {
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 64, i * 16);
      });
    }
    let glow,
      available = intensity > 0;
    const u = {};
    for (const name of [
      't',
      'origin',
      'eye',
      'motion',
      'resolution',
      'size',
      'ratio',
      'az',
      'phase',
      'open',
      'charge',
      'pulse',
      'intensity',
    ])
      u[name] = gl.getUniformLocation(prog, name);
    for (const [k, rgb] of Object.entries({
      fir: colors.pine,
      gold: colors.gold,
      light: colors.light,
      ornament: colors.bead,
    })) {
      gl.uniform3fv(
        gl.getUniformLocation(prog, k),
        rgb
          .slice(1)
          .match(/../g)
          .map((s) => parseInt(s, 16) / 255)
      );
    }
    return ({
      cx,
      cy,
      size,
      width,
      height,
      ratio,
      time,
      angle,
      orbit,
      spread,
      gather,
      pulse,
      eyeX,
      eyeY,
    }) => {
      let filter = false;
      if (available && spread > 0.01) {
        try {
          glow ??= Evergreen.bloom(gl);
          filter = glow.begin();
          available = filter;
        } catch {
          available = false;
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }
      }
      bindStars();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.origin, cx, cy);
      gl.uniform2f(u.eye, eyeX, eyeY);
      gl.uniform1f(u.motion, Evergreen.motion.matches ? 0 : 1);
      gl.uniform2f(u.resolution, width, height);
      gl.uniform1f(u.size, size);
      gl.uniform1f(u.ratio, ratio);
      gl.uniform1f(u.t, time);
      gl.uniform1f(u.az, angle);
      gl.uniform1f(u.phase, orbit);
      gl.uniform1f(u.open, spread);
      gl.uniform1f(u.charge, gather);
      gl.uniform1f(u.pulse, pulse);
      gl.uniform1f(u.intensity, intensity);
      // 星点叠加亮度，装饰球按覆盖率遮挡后方的星点。
      const visible = spread > 0 ? pointCount : treeCount;
      gl.blendFunc(gl.ONE, gl.ONE);
      if (!ornaments) {
        gl.drawArrays(gl.POINTS, 0, visible);
      } else {
        const start = treeCount - ornaments;
        gl.drawArrays(gl.POINTS, 0, start);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.POINTS, start, ornaments);
        if (visible > treeCount) {
          gl.blendFunc(gl.ONE, gl.ONE);
          gl.drawArrays(gl.POINTS, treeCount, visible - treeCount);
        }
      }
      if (filter) glow.end(Math.min(1, spread * 1.42) * intensity, ratio, cx / width, 1 - cy / height);
    };
  }

  function canvasRenderer() {
    const c = canvas.getContext('2d');
    const palette = [colors.pine, colors.light, colors.gold, colors.light, colors.bead, colors.gold];
    return ({ cx, cy, size, width, height, ratio, time, angle, orbit, spread, gather, eyeX, eyeY }) => {
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, width, height);
      c.globalCompositeOperation = 'lighter';
      const travel = 1 - (1 - spread) ** 2;
      const drift = Evergreen.motion.matches ? 0 : Math.sin(Math.PI * spread);
      const step = Math.max(1, Math.ceil(treeCount / 6700));
      for (let i = 0; i < (spread ? pointCount : treeCount) * 16; ) {
        const a = points[i] - angle,
          k = points[i + 3],
          r = points[i + 1],
          v = points[i + 6],
          grain = points[i + 7];
        const phi = points[i + 8] - angle - orbit * points[i + 11];
        const t = points[i + 9];
        const depth = mix(r * Math.sin(a), Math.sin(phi) * t * 1.16, spread) + 0.39 * grain * drift;
        const lens = 1 / (1 - depth * 0.48);
        const home = size * (1 - 0.11 * gather);
        const impulse = 1 + drift * (0.31 + 0.48 * v);
        const x =
          cx +
          lens * (mix(Math.cos(a) * r * home, Math.cos(phi) * t * impulse * width, travel) - depth * eyeX);
        const y =
          cy + lens * (mix(points[i + 2] * home, points[i + 10] * impulse * height, travel) - depth * eyeY);
        const star = points[i + 15] > 0;
        const base = points[i + 4] * clamp(size / 580, 0.61, 1.45);
        const d = mix(base, star ? 3 : points[i + 12] * 0.66, spread) * lens;
        const brightness = k < 0 ? 0 : points[i + 5] * (0.72 + 0.38 * depth + 0.14 * Math.sin(time + v * 31));
        c.globalAlpha = clamp(
          mix(
            brightness,
            points[i + 14] * mix(0.64, 1, intensity) * (0.6 + 0.26 * Math.sin(time * 2 + v * 23)),
            spread
          )
        );
        c.fillStyle =
          spread > 0.38
            ? points[i + 13] > 0.35
              ? colors.gold
              : points[i + 13] < -0.35
                ? colors.pine
                : colors.light
            : palette[Math.max(0, k)];
        if (k > 2 || star) {
          c.beginPath();
          c.arc(x, y, d / 2, 0, TAU);
          c.fill();
          if (star && spread > 0.45) {
            c.fillRect(x - 0.5, y - 2 * d, 1, 4 * d);
            c.fillRect(x - 2 * d, y - 0.5, 4 * d, 1);
          }
        } else c.fillRect(x, y, d, d);
        i += 16 * (k < 2 ? step : 1);
      }
    };
  }
  let render;
  function fallback() {
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas = fresh;
    render = canvasRenderer();
  }
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    powerPreference: 'low-power',
  });
  if (gl) {
    try {
      render = gpu(gl);
      canvas.addEventListener('webglcontextlost', fallback, { once: true });
    } catch (error) {
      console.warn(error);
      fallback();
    }
  } else render = canvasRenderer();
  return {
    resize(w, h, dpr) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    },
    render(s) {
      render(s);
    },
  };
};
