Evergreen.album = function (state, actions) {
  const { el, config, smooth, frames: projection } = Evergreen;
  const editor = el('editor'),
    world = el('world'),
    layer = el('cards'),
    viewer = el('viewer');
  const image = viewer.querySelector('img'),
    fileInput = el('files');
  let cuts;
  document.body.dataset.frame = config.frame === 'paper' ? 'paper' : 'glass';
  let items = [],
    examples,
    page = 0,
    frames = [],
    draft = [],
    operation = 0,
    busy = false;
  let blur = -1;

  function mount(nextPage) {
    page = (nextPage + pages()) % pages();
    layer.replaceChildren();
    state.aim = -1;
    const first = cuts[page];
    frames = items.slice(first, cuts[page + 1]).map((src, j) => {
      const i = first + j;
      const button = document.createElement('button'),
        img = new Image();
      button.className = 'card';
      button.setAttribute('aria-label', '查看第 ' + (i + 1) + ' 张');
      img.alt = '';
      img.draggable = false;
      img.src = src;
      button.append(img);
      layer.append(button);
      button.onclick = (e) => {
        if (!e.detail) actions.inspect(i, false);
      };
      return { button, i, x: 0, y: 0, width: 0, height: 0, tilt: 0, z: 0 };
    });
  }
  function pages() {
    return cuts.length - 1;
  }
  function replace(sources) {
    items = sources.length ? sources : (examples ??= Evergreen.postcards());
    cuts = projection.partition(items.length);
    mount(0);
  }
  replace(config.photos);

  const header = document.querySelector('header'),
    footer = document.querySelector('footer');
  function draw() {
    const visible = state.spread > 0.12;
    const lift = smooth(state.lift);
    layer.hidden = !visible;
    viewer.hidden = !lift;
    if (blur !== lift) {
      world.style.filter = lift ? 'blur(' + lift * 6 + 'px)' : '';
      el('dimmer').style.opacity = lift;
      blur = lift;
    }
    if (!visible) return;
    const panel = el('tracking');
    const safe = {
      top: Math.min(innerHeight * 0.22, header.getBoundingClientRect().bottom + 14),
      bottom: Math.max(innerHeight * 0.71, footer.getBoundingClientRect().top - 14),
      panel: panel.hidden || state.immersive ? null : panel.getBoundingClientRect(),
    };
    projection.layout(frames, state, safe);
    for (const f of frames) {
      const b = f.button;
      b.hidden = f.width < 2 || (f.i === state.focus && lift > 0);
      b.disabled = state.focus >= 0 || !state.open || state.spread < 0.72;
      if (b.hidden) continue;
      projection.paint(b, f);
      b.style.zIndex = Math.round(1000 * (f.z + 1));
      b.classList.toggle('aimed', state.aim === f.i);
    }
    if (!lift) return;
    const anchor = frames.find((f) => f.i === state.focus);
    if (anchor)
      projection.enlarge(
        viewer,
        anchor,
        (image.naturalWidth || 1) / (image.naturalHeight || 1),
        lift,
        safe,
        state
      );
  }
  function hit(x, y, soft = false) {
    if (!state.open || state.spread < 0.72 || state.focus >= 0) return -1;
    return projection.pick(frames, x, y, soft);
  }
  function select(i) {
    const group = cuts.findIndex((end) => end > i) - 1;
    if (group !== page) mount(group);
    image.src = items[i];
    image.alt = '第 ' + (i + 1) + ' 张照片';
  }

  // 文件编辑在临时副本上进行，取消时正在解码的文件也不会写回。
  function refresh() {
    const list = el('list');
    list.replaceChildren();
    el('info').textContent = draft.length
      ? '已选择 ' + draft.length + ' 张，按添加顺序播放。'
      : '未添加照片时，展示五幅冬日插画。';
    for (const [i, src] of draft.entries()) {
      const tile = document.createElement('div'),
        img = new Image(),
        remove = document.createElement('button');
      tile.className = 'thumb';
      img.src = src;
      img.alt = '';
      img.loading = 'lazy';
      remove.innerHTML = '<svg><use href="#close"/></svg>';
      remove.setAttribute('aria-label', '移除第 ' + (i + 1) + ' 张');
      remove.disabled = busy;
      remove.onclick = () => {
        draft.splice(i, 1);
        refresh();
      };
      tile.append(img, remove);
      list.append(tile);
    }
    el('add').disabled = el('apply').disabled = busy;
  }
  function edit() {
    if (editor.open) return;
    actions.pause();
    operation++;
    busy = false;
    draft = items === examples ? [] : items.slice();
    el('importNote').textContent = '可拖入 JPG、PNG 或 WebP。本次添加只在当前页面有效。';
    refresh();
    editor.showModal();
  }
  async function importFiles(files) {
    if (busy || !files.length) return;
    edit();
    const id = operation;
    let skips = 0;
    busy = true;
    refresh();
    for (const [i, file] of files.entries()) {
      if (id !== operation) return;
      el('importNote').textContent = '正在读取 ' + (i + 1) + ' / ' + files.length;
      if (!/^image\/(jpeg|webp|png)$/i.test(file.type)) {
        skips++;
        continue;
      }
      const url = URL.createObjectURL(file);
      try {
        const pic = new Image();
        pic.src = url;
        await pic.decode();
        if (id !== operation) return;
        const c = document.createElement('canvas'),
          factor = Math.min(1, 1920 / Math.max(pic.naturalWidth, pic.naturalHeight));
        c.width = Math.max(1, Math.round(pic.naturalWidth * factor));
        c.height = Math.max(1, Math.round(pic.naturalHeight * factor));
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff9ed';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(pic, 0, 0, c.width, c.height);
        draft.push(c.toDataURL('image/jpeg', 0.91));
      } catch {
        skips++;
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (id !== operation) return;
    busy = false;
    refresh();
    el('importNote').textContent = skips
      ? '跳过了 ' + skips + ' 个无法读取的文件。'
      : '已在本机处理，关闭页面后本次添加会清除。';
  }
  el('photos').onclick = edit;
  el('cancel').onclick = () => editor.close();
  editor.onclose = () => {
    operation++;
    draft = [];
    el('list').replaceChildren();
    actions.resume();
  };
  el('add').onclick = () => fileInput.click();
  fileInput.onchange = () => {
    const files = Array.from(fileInput.files);
    fileInput.value = '';
    importFiles(files);
  };
  el('apply').onclick = () => {
    if (!busy) {
      replace(draft);
      editor.close();
      actions.showAlbum();
    }
  };
  window.addEventListener('dragover', (event) => event.preventDefault());
  window.addEventListener('drop', (event) => {
    event.preventDefault();
    importFiles(Array.from(event.dataTransfer.files));
  });
  return {
    draw,
    hit,
    select,
    pages,
    step: (n) => mount(page + n),
    get page() {
      return page;
    },
    get length() {
      return items.length;
    },
  };
};
