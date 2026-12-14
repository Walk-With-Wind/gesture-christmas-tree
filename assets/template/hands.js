// 手部关键点使用摄像头坐标。先还原像素比例，再以手掌为尺度。
Evergreen.pose = function (points, aspect, pinching) {
  const distance = (a, b) => Math.hypot((points[a].x - points[b].x) * aspect, points[a].y - points[b].y);
  const unit = Math.max(0.025, (distance(0, 9) + distance(5, 17)) * 0.5);
  let long = 0,
    folded = 0;
  for (const end of [8, 12, 16, 20]) {
    const reach = distance(end, end - 3),
      back = distance(end, 0) - distance(end - 2, 0);
    if (reach > unit * 0.58 && back > 0.13 * unit) long++;
    if (back < 0.01 * unit || reach < 0.48 * unit) folded++;
  }
  if (folded === 4 && distance(8, 5) < unit * 0.61) return 'fist';
  const gap = distance(4, 8) / unit;
  if (gap < (pinching ? 0.49 : 0.31) && (long > 0 || distance(8, 5) > unit * 0.51)) return 'pinch';
  if (long === 4 && gap > 0.5) return 'open';
  if (folded >= 3 && !long && distance(8, 0) < unit * 1.45) return 'fist';
  return '';
};

// 迟滞区分松开与捏合。第一次靠拢时记下照片，防止合指时目标漂移。
Evergreen.gestureInput = function (actions) {
  let pending = '',
    confirmed = '',
    start = 0,
    previous = -Infinity,
    anchor = -1;
  let x = 0,
    y = 0;
  function reset() {
    if (confirmed === 'pinch') actions.release();
    previous = -Infinity;
    pending = confirmed = '';
    anchor = -1;
    actions.clear();
  }
  function feed(points, aspect, now) {
    if (points?.length !== 21) {
      if (now - previous > 360) reset();
      return '请伸出一只手';
    }
    const dt = now - previous;
    previous = now;
    const k = 1 - Math.exp(-dt / 55);
    x += k * (Evergreen.clamp(0.5 + (0.5 - points[8].x) * 1.45) - x);
    y += k * (Evergreen.clamp(0.5 + (points[8].y - 0.5) * 1.36) - y);
    const hit = actions.aim(x, y);
    const pose = Evergreen.pose(points, aspect, confirmed === 'pinch' || pending === 'pinch');
    if (pose !== pending || dt > 300) {
      pending = pose;
      start = now;
      anchor = pose === 'pinch' ? hit : -1;
    }
    const stable = now - start >= (pose === 'pinch' ? 105 : 155);
    if (stable && confirmed !== pose) {
      const old = confirmed;
      confirmed = pose;
      if (old === 'pinch') actions.release();
      if (pose === 'open') actions.open();
      if (pose === 'fist') actions.fold();
      if (pose === 'pinch' && anchor >= 0) actions.grab(anchor);
    }
    if (confirmed === 'pinch') return anchor >= 0 ? '松开放回' : '请先瞄准照片';
    if (hit >= 0) return '捏合看图';
    if (confirmed === 'fist') return '握拳收拢';
    if (confirmed === 'open') return '张掌展开';
    return '手势已开启';
  }
  return { feed, reset };
};

Evergreen.hands = function (actions) {
  const { el, config } = Evergreen;
  const button = el('camera'),
    status = el('status'),
    panel = el('tracking');
  const preview = el('skeleton'),
    c = preview.getContext('2d');
  const video = document.createElement('video');
  video.playsInline = true;
  video.muted = true;
  const input = Evergreen.gestureInput(actions);
  let session = 0,
    stream,
    model,
    raf,
    deadline,
    running = false;
  function draw(points, aspect) {
    c.clearRect(0, 0, preview.width, preview.height);
    if (!points) return;
    const xs = points.map((p) => p.x * aspect),
      ys = points.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) * 0.5,
      cy = (Math.min(...ys) + Math.max(...ys)) * 0.5;
    const scale = Math.min(
      145 / (Math.max(...xs) - Math.min(...xs) + 0.01),
      108 / (Math.max(...ys) - Math.min(...ys) + 0.01)
    );
    const coords = points.map((p, i) => [88 + (cx - xs[i]) * scale, 64 + (ys[i] - cy) * scale]);
    c.strokeStyle = '#bfcdee';
    c.lineWidth = 2;
    for (const finger of [
      [0, 1, 2, 3, 4],
      [5, 6, 7, 8],
      [9, 10, 11, 12],
      [13, 14, 15, 16],
      [17, 18, 19, 20],
      [0, 5, 9, 13, 17, 0],
    ]) {
      c.beginPath();
      for (const j of finger) c.lineTo(...coords[j]);
      c.stroke();
    }
    coords.forEach(([x, y], i) => {
      const tip = i === 8 || i === 4;
      c.fillStyle = tip ? Evergreen.colors.gold : '#ffffff';
      c.beginPath();
      c.arc(x, y, tip ? 6 : 2.7, 0, Math.PI * 2);
      c.fill();
    });
  }
  function label(s) {
    if (status.textContent !== s) status.textContent = s;
  }
  function toggle(on) {
    running = on;
    button.setAttribute('aria-pressed', String(on));
    button.lastElementChild.textContent = on ? '关闭手势' : '开启手势';
    panel.hidden = !on;
    actions.change(on);
  }
  function stop(reason) {
    session++;
    clearTimeout(deadline);
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
    video.pause();
    video.srcObject = null;
    stream = null;
    model?.close();
    model = null;
    input.reset();
    draw();
    toggle(false);
    if (reason) actions.message(reason);
  }
  async function createModel() {
    const base = config.visionBase || 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0';
    const path =
      config.handModel ||
      'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
    const { FilesetResolver, HandLandmarker } = await import(base + '/vision_bundle.mjs');
    const files = await FilesetResolver.forVisionTasks(base + '/wasm');
    return HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: path, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.52,
      minHandPresenceConfidence: 0.51,
      minTrackingConfidence: 0.5,
    });
  }
  async function start() {
    if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      actions.message('请用 HTTPS 或本机 localhost 开启摄像头。也可以直接点树。');
      return;
    }
    const id = ++session;
    let loading = false;
    toggle(true);
    preview.hidden = true;
    label('等待摄像头权限');
    try {
      const local = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      if (id !== session) {
        local.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = local;
      const track = stream.getVideoTracks()[0];
      track.onended = () => {
        if (id === session) stop('摄像头已断开，仍可点按或拖动。');
      };
      video.srcObject = stream;
      deadline = setTimeout(() => {
        if (id === session) stop('手势启动超时，请检查网络后重试。');
      }, 40000);
      await video.play();
      if (id !== session) return;
      loading = true;
      label('正在加载手势模型');
      const task = await createModel();
      if (id !== session) {
        task.close();
        return;
      }
      model = task;
      clearTimeout(deadline);
      preview.hidden = false;
      label('请伸出一只手');
      let last = -1,
        frameTime = -1,
        received = performance.now();
      function read(now) {
        if (session !== id) return;
        raf = requestAnimationFrame(read);
        if (now - last < 60) return;
        last = now;
        if (el('editor').open) {
          received = now;
          label('正在编辑');
          input.reset();
          draw();
          return;
        }
        if (video.readyState < 2 || !video.videoWidth || video.currentTime === frameTime) {
          if (now - received > 650) input.reset();
          if (now - received > 7000) stop('摄像头画面中断，可再次开启。');
          return;
        }
        frameTime = video.currentTime;
        received = now;
        try {
          const points = task.detectForVideo(video, now).landmarks[0],
            aspect = video.videoWidth / video.videoHeight;
          draw(points, aspect);
          label(input.feed(points, aspect, now));
        } catch (error) {
          console.warn(error);
          stop('手势识别中断，可以继续点按。');
        }
      }
      raf = requestAnimationFrame(read);
    } catch (error) {
      if (id !== session) return;
      const reason = loading
        ? '手势模型加载失败，请检查网络。'
        : error.name === 'NotAllowedError'
          ? '未获得摄像头权限。'
          : '摄像头暂时不可用。';
      stop(reason + '仍可点按或拖动，点「开启手势」重试。');
    }
  }
  button.hidden = !config.hands;
  button.onclick = () => (running ? stop() : start());
  window.addEventListener('pagehide', () => {
    if (running) stop();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && running) stop();
  });
};
