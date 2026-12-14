(() => {
  const { el, config, clamp, smooth, motion } = Evergreen;
  const stage = el('stage'),
    title = document.querySelector('h1'),
    knob = el('toggle');
  const tracker = el('aim'),
    hint = el('hint'),
    body = document.body;
  const state = {
    open: false,
    immersive: !!config.immersive,
    framing: config.immersive ? 1 : 0,
    eyeX: 0,
    eyeY: 0,
    progress: 0,
    spread: 0,
    gather: 0,
    pulse: 0,
    orbit: 0,
    angle: 0,
    zoom: 1,
    focus: -1,
    lift: 0,
    returning: false,
    held: false,
    aim: -1,
    time: 0,
  };
  let live = false,
    paused = false,
    hideTimer,
    noticeTimer,
    last = 0,
    velocity = 0;
  let pointerUntil = 0,
    handUntil = 0;
  const pointers = new Map();
  const look = { x: 0, y: 0 };
  function gaze(x = innerWidth / 2, y = innerHeight / 2) {
    look.x = clamp((2 * x) / innerWidth - 1, -1, 1);
    look.y = clamp((2 * y) / innerHeight - 1, -1, 1);
  }
  let drag = null;
  title.textContent = config.title;
  title.hidden = !config.title;
  title.classList.toggle('han', /[一-龥]/.test(config.title));
  el('caption').textContent = config.caption;
  el('headline').hidden = !config.title && !config.caption;
  document.title = config.title || '冬日相册';
  const scene = Evergreen.scene();
  document.querySelector('.line').hidden = !config.title;

  // 主动进入纯景时继续响应场景交互，移动鼠标只改变视角。
  function immerse(value, notify = true) {
    state.immersive = value;
    clearTimeout(hideTimer);
    clearTimeout(noticeTimer);
    el('notice').hidden = true;
    body.classList.toggle('immersive', value);
    body.classList.toggle('quiet', value);
    el('restore').hidden = !value;
    if (value) {
      if (notify) message('轻点空白处或按 H 退出沉浸', 1900);
    } else wake();
  }
  el('immerse').onclick = () => immerse(true);
  el('restore').onclick = () => immerse(false);
  function wake(delay = 3200) {
    if (state.immersive) return;
    clearTimeout(hideTimer);
    body.classList.remove('quiet');
    hideTimer = setTimeout(() => {
      const hovering =
        matchMedia('(hover:hover)').matches &&
        document.querySelector('header button:hover,footer button:hover');
      if (!paused && !document.querySelector('button:focus-visible') && !hovering)
        body.classList.add('quiet');
    }, delay);
  }
  function message(text, timeout = 4200) {
    wake();
    const n = el('notice');
    clearTimeout(noticeTimer);
    n.textContent = text;
    n.hidden = false;
    noticeTimer = setTimeout(() => (n.hidden = true), timeout);
  }
  const album = Evergreen.album(state, {
    inspect,
    pause() {
      paused = true;
      clearAim();
      pointers.clear();
      drag = null;
      wake();
    },
    resume() {
      paused = false;
      wake();
    },
    showAlbum() {
      drop();
      state.open = true;
      sync();
    },
  });
  function sync() {
    const viewing = state.focus >= 0;
    body.classList.toggle('open', state.open || viewing);
    body.classList.toggle('inspect', viewing);
    el('normal').hidden = viewing;
    el('viewControls').hidden = !viewing;
    el('previous').hidden = el('next').hidden = album.length < 2;
    knob.lastElementChild.textContent = state.open ? '收拢成树' : '展开相册';
    const more = el('more');
    more.hidden = album.pages() <= 1 || !state.open;
    more.firstElementChild.textContent = '下一组 ' + (album.page + 1) + '/' + album.pages();
    hint.textContent = viewing
      ? state.focus +
        1 +
        ' / ' +
        album.length +
        (state.held ? '　松开放回' : album.length > 1 ? '　左右滑动翻看' : '')
      : live
        ? '张掌展开　·　捏合看图　·　握拳收拢'
        : state.open
          ? '点照片放大　·　点星核收拢'
          : matchMedia('(pointer:coarse)').matches
            ? '轻触树身展开　·　双指缩放'
            : '轻点树身展开　·　拖动旋转';
  }
  function clearAim() {
    tracker.hidden = true;
    state.aim = -1;
    handUntil = pointerUntil = 0;
  }
  // 特写保持索引直到回程动画结束，确保飞回当前分组。
  function drop() {
    state.focus = -1;
    state.lift = 0;
    state.returning = false;
    state.held = false;
    clearAim();
  }
  function unfold(value) {
    if (paused || state.open === value) return;
    if (!value && state.focus >= 0) putBack();
    state.open = value;
    clearAim();
    sync();
    wake(value ? 5400 : 2800);
  }
  function inspect(i, held = false) {
    if (!state.open || state.spread < 0.72 || paused || i < 0 || i >= album.length) return;
    state.focus = i;
    state.held = held;
    state.returning = false;
    clearAim();
    album.select(i);
    sync();
    wake();
  }
  function turn(direction) {
    if (state.focus >= 0) {
      if (!state.returning) inspect((state.focus + direction + album.length) % album.length, state.held);
    } else if (state.open && album.pages() > 1) {
      album.step(direction);
      sync();
    }
    wake();
  }
  function putBack() {
    if (state.focus < 0) return;
    state.returning = true;
    state.held = false;
  }
  function aim(x, y, hand = false) {
    if (!paused && state.focus < 0) gaze(x, y);
    if (state.focus >= 0 || !state.open || paused) return -1;
    const i = album.hit(x, y, hand);
    state.aim = i;
    if (hand) {
      handUntil = performance.now() + 395;
      tracker.hidden = false;
      tracker.style.left = x + 'px';
      tracker.style.top = y + 'px';
      tracker.classList.toggle('locked', i >= 0);
    } else pointerUntil = performance.now() + 1500;
    return i;
  }
  Evergreen.hands({
    open: () => unfold(true),
    fold: () => unfold(false),
    grab: (i) => inspect(i, true),
    release: () => {
      if (state.held) putBack();
    },
    clear: () => {
      if (!tracker.hidden) {
        clearAim();
        gaze();
      }
    },
    aim: (x, y) => aim(x * innerWidth, y * innerHeight, true),
    change: (on) => {
      live = on;
      if (!on) gaze();
      sync();
      wake();
    },
    message,
  });

  knob.onclick = () => unfold(!state.open);
  el('more').onclick = el('next').onclick = () => turn(1);
  el('previous').onclick = () => turn(-1);
  el('back').onclick = putBack;
  const gap = () => {
    const [a, b] = [...pointers.values()];
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  };
  stage.onpointerdown = (e) => {
    if (e.button !== 0 || paused) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stage.setPointerCapture(e.pointerId);
    if (state.focus < 0 && pointers.size === 1) gaze(e.clientX, e.clientY);
    if (pointers.size === 1) {
      drag = {
        x: e.clientX,
        y: e.clientY,
        last: e.clientX,
        moved: false,
        over: album.hit(e.clientX, e.clientY),
        onPicture: !el('viewer').hidden && el('viewer').contains(e.target),
      };
      velocity = 0;
    } else if (drag) {
      drag.moved = true;
      drag.pinch = gap();
      drag.zoom = state.zoom;
    }
  };
  stage.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && performance.now() > handUntil) aim(e.clientX, e.clientY);
      return;
    }
    if (!drag) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      if (state.focus < 0) state.zoom = clamp((drag.zoom * gap()) / drag.pinch, 0.68, 1.42);
      return;
    }
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) drag.moved = true;
    if (drag.moved && state.focus < 0 && !drag.pinch) {
      gaze(e.clientX, e.clientY);
      const delta = ((e.clientX - drag.last) * 4.8) / Math.max(innerWidth, 360);
      state.angle += delta;
      velocity = clamp(delta * 19, -2.5, 2.5);
      clearAim();
    }
    drag.last = e.clientX;
  };
  function finish(e) {
    if (!pointers.delete(e.pointerId) || pointers.size || !drag) return;
    if (e.pointerType !== 'mouse') gaze();
    const action = drag;
    drag = null;
    if (e.type !== 'pointerup' || action.pinch) return;
    const dx = e.clientX - action.x,
      dy = e.clientY - action.y;
    if (state.focus >= 0) {
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) turn(dx < 0 ? 1 : -1);
      else if (!action.moved && !action.onPicture) putBack();
      else wake();
      return;
    }
    if (action.moved) return;
    if (action.over >= 0) {
      inspect(action.over);
      return;
    }
    if (scene.contains(e.clientX, e.clientY, state.open)) unfold(!state.open);
    else if (state.immersive) immerse(false);
    else if (body.classList.contains('quiet')) wake();
    else body.classList.add('quiet');
  }
  stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = finish;
  stage.onpointerleave = () => {
    if (!drag) gaze();
  };
  stage.onwheel = (e) => {
    if (state.focus >= 0 || paused) return;
    e.preventDefault();
    state.zoom = clamp(state.zoom * Math.exp(-e.deltaY * 0.001), 0.68, 1.42);
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !drag) wake();
  });
  addEventListener('pointerdown', (e) => {
    if (e.target.closest('button,dialog')) wake();
  });
  addEventListener('keydown', (e) => {
    if (paused || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.toLowerCase() === 'h') {
      if (!e.repeat) immerse(!state.immersive);
      return;
    }
    wake();
    if (e.key === 'Escape') {
      if (state.focus >= 0) putBack();
      else if (state.immersive) immerse(false);
      else if (state.open) unfold(false);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') turn(e.key === 'ArrowRight' ? 1 : -1);
    else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')) {
      e.preventDefault();
      if (!e.repeat) {
        if (state.focus >= 0) putBack();
        else unfold(!state.open);
      }
    } else if (e.key === '0') state.zoom = 1;
  });

  let pendingResize = 0;
  function resize() {
    cancelAnimationFrame(pendingResize);
    pendingResize = requestAnimationFrame(() => {
      scene.resize();
      last = 0;
    });
  }
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    last = 0;
    pointers.clear();
    drag = null;
  });
  // 树和相册共享一条可逆时间轴。前 18% 蓄力，后段才进入飞散。
  function update(dt, now) {
    const calm = motion.matches,
      target = state.open || state.focus >= 0;
    const framing = state.immersive ? 1 : 0;
    state.framing += (framing - state.framing) * (calm ? 1 : 1 - Math.exp(-dt * 9));
    const gain = calm || state.focus >= 0 || pointers.size > 1 ? 0 : clamp(config.parallax ?? 1, 0, 2);
    const ease = calm ? 1 : state.aim >= 0 ? 0 : 1 - Math.exp(-dt * 6);
    state.eyeX += (gain * look.x - state.eyeX) * ease;
    state.eyeY += (gain * look.y - state.eyeY) * ease;
    const duration = calm ? 0.23 : target ? config.unfold : config.fold;
    state.progress = clamp(state.progress + (target ? dt : -dt) / duration);
    const p = state.progress;
    const flight = clamp((p - 0.18) / 0.82);
    state.gather = calm ? 0 : smooth(p / 0.18) * (1 - smooth(flight / 0.18));
    state.pulse = calm || !target ? 0 : smooth((p - 0.12) / 0.06) * (1 - smooth(flight / 0.33));
    state.spread = calm ? smooth(p) : 1 - (1 - flight) ** 2.35;
    if (state.focus >= 0) {
      state.lift = clamp(state.lift + (state.returning ? -dt : dt) / (calm ? 0.13 : config.focus));
      if (state.returning && state.lift === 0) {
        drop();
        sync();
        wake(4100);
      }
    }
    if (now > handUntil && now > pointerUntil && state.aim !== -1) clearAim();
    if (now > handUntil) tracker.hidden = true;
    if (!calm) {
      state.time += dt;
      if (!drag && state.aim === -1) {
        state.angle += velocity * dt;
        state.angle += dt * config.spin * (1 - state.spread);
        state.orbit += dt * config.orbit * state.spread * (1 - 0.75 * state.lift);
      }
    }
    velocity *= Math.exp(-5 * dt);
  }
  function tick(now) {
    const dt = last ? clamp((now - last) / 1000, 0, 0.12) : 0;
    last = now;
    if (!paused) {
      update(dt, now);
      scene.draw(state);
      album.draw();
    }
    requestAnimationFrame(tick);
  }
  immerse(state.immersive, false);
  sync();
  scene.resize();
  wake(4500);
  requestAnimationFrame(tick);
})();
