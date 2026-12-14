// 默认相册。按需在本地绘制一套方形冬日版画。
Evergreen.postcards = function () {
  const { random, TAU } = Evergreen;
  const scenes = [
    ['#154060', '#75ced8', '#ffdfa0', '#0e4863'],
    ['#331f4a', '#c25d68', '#ffd699', '#461f37'],
    ['#06435d', '#1f9c95', '#acd9c5', '#103d4c'],
    ['#1d255a', '#695394', '#d4a7ab', '#18264b'],
    ['#582133', '#b04032', '#ffb16d', '#5a222c'],
  ];
  return scenes.map(([navy, sky, low, dark], i) => {
    const rand = random(i * 33 + 41),
      paper = '#fff3d9';
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 800;
    const c = canvas.getContext('2d');
    c.scale(1.6, 1.6);
    function path(fill, d) {
      c.fillStyle = fill;
      c.fill(new Path2D(d));
    }
    function line(color, w, d) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke(new Path2D(d));
    }
    function rect(color, x, y, w, h) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
    function circle(color, x, y, r) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    function pine(x, y, h, fill) {
      c.save();
      c.translate(x, y);
      c.scale(h / 100, h / 100);
      path(fill, 'M-2 0V-12L-25-8L-10-37L-19-32L-7-60L-13-55L0-100L13-55L7-60L20-32L10-37L25-8L2-12V0Z');
      c.restore();
    }
    function stars(n, bright = false) {
      for (let j = 0; j < n; j++) {
        const x = rand() * 500,
          y = rand() * 500;
        circle(paper + (bright ? 'bc' : '85'), x, y, 0.45 + rand() ** 3 * (bright ? 3.3 : 1.9));
        if (j % 16 === 0 && y < 300) {
          c.save();
          c.translate(x, y);
          path(paper, 'M0 -9L1.5 -1.5L7 0L1.5 1.5L0 9L-1.5 1.5L-7 0L-1.5 -1.5Z');
          c.restore();
        }
      }
    }
    const gradient = c.createLinearGradient(0, -70, 0, 383);
    gradient.addColorStop(0, navy);
    gradient.addColorStop(0.63, sky);
    gradient.addColorStop(1, low);
    rect(gradient, 0, 0, 500, 500);
    stars(175);
    const mx = [94, 350, 239, 125, 248][i];
    for (let j = 0; j < 4; j++) circle(paper + '18', mx, 135, 108 - j * 13);
    circle(paper, mx, 135, i === 2 ? 103 : 64);
    for (let j = 0; j < 6; j++) {
      const x = j * 114 - 64,
        y = 215 + rand() * 78;
      c.save();
      c.translate(x, y);
      c.globalAlpha = 0.45;
      path(dark, 'M-140 144L0 0L125 150Z');
      path(paper, 'M-67 69L0 0L61 72L17 38L25 61L-2 35L-28 65L-24 45Z');
      c.restore();
    }
    for (let j = 0; j < 2; j++)
      for (let x = 0; x < 540; x += 7 + rand() * 13) {
        c.globalAlpha = 0.45 + j * 0.31;
        pine(x, 405, 60 + rand() * 65 + (x - 250) ** 2 * 0.0014, dark);
      }
    c.globalAlpha = 1;
    path('#c6e1e8', 'M0 366Q123 322 274 361T500 331V500H0Z');
    path(paper, 'M0 397Q124 422 321 365T500 338V500H0Z');
    if (i === 0) {
      // 穿过山谷的缆车
      line(dark, 6, 'M-5 160L510 23M227 97V146H268V177');
      line(paper, 2, 'M-5 154L510 17');
      circle(dark, 227, 99, 13);
      path(dark, 'M181 169Q266 135 356 168L377 311Q375 360 267 356Q155 356 155 310Z');
      path('#c83c34', 'M171 204H356L371 310Q362 351 267 348Q176 348 162 310Z');
      path('#fa5843', 'M174 200L183 165Q270 153 351 166L357 200ZM168 281H368L371 315H163Z');
      path(dark, 'M187 205H347L356 274H178Z');
      path('#8ac5cc', 'M190 210H230V268H183ZM238 210H292V268H238ZM300 210H342L349 268H300Z');
      path(
        paper + 'c9',
        'M184 165Q200 144 261 147Q340 143 352 166L342 173L293 169Q245 181 184 165ZM246 210H265L238 245V221Z'
      );
      rect(paper, 165, 296, 203, 7);
      circle(paper, 266, 301, 13);
      circle('#c83c34', 266, 301, 7);
      pine(34, 518, 293, dark);
      pine(95, 525, 165, navy);
      pine(463, 510, 238, dark);
    } else if (i === 1) {
      // 暮色里亮灯的小镇
      for (let j = 0; j < 4; j++) {
        c.save();
        c.translate(15 + j * 119, 393 + Math.sin(j * 3.8) * 14);
        c.scale(0.86, 1 + rand() * 0.36);
        rect(dark, 90, -202, 19, 51);
        path([dark, '#b0372b', '#285060', '#ef8152'][j], 'M0 0V-142L58-200L117-142V0Z');
        path('#2a283b', 'M-11-139L58-231L127-139L58-195Z');
        path(paper, 'M-15-136Q8-194 59-235Q105-192 132-135L104-138L58-206L12-135Z');
        rect(dark, 46, -58, 26, 58);
        circle('#ffca68', 58, -140, 13);
        for (let x of [17, 76])
          for (let y of [-99, -51]) {
            rect('#ffbc4a', x - 2, y - 2, 26, 31);
            rect('#fff1ad', x, y, 22, 27);
            rect(dark, x + 10, y, 2, 27);
            rect(dark, x, y + 11, 22, 2);
          }
        c.restore();
      }
      path(paper, 'M0 395Q210 373 500 411V500H0Z');
      pine(157, 451, 188, dark);
      pine(428, 466, 237, dark);
      for (let j = 0; j < 18; j++) circle('#ffcf72', 421 + rand() * 22, 337 + rand() * 104, 2 + rand() * 2);
    } else if (i === 2) {
      // 雪地中的狐狸
      pine(42, 432, 340, navy);
      pine(465, 403, 288, dark);
      path('#a52f17', 'M142 385Q135 263 251 232Q337 229 350 393Q253 444 142 385Z');
      path(paper, 'M202 273Q236 253 280 269Q311 326 252 389Q195 356 202 273Z');
      path('#ea5728', 'M129 237L150 94L220 168Q250 157 281 168L357 97L375 233Q319 266 251 311Z');
      path('#6a1b1b', 'M151 190L161 125L200 175ZM305 175L349 124L353 194Z');
      path(paper, 'M126 223Q184 200 248 279Q309 199 379 223L250 312Z');
      circle(dark, 206, 224, 8);
      circle(dark, 295, 224, 8);
      path(dark, 'M230 273Q248 266 270 273L250 295Z');
      path('#ed6c27', 'M146 350Q234 397 351 322Q424 286 443 319Q388 460 183 426Q95 411 146 350Z');
      path(paper, 'M350 322Q420 290 451 313Q420 365 352 399L367 368L337 370L364 348L341 342Z');
    } else if (i === 3) {
      // 灯塔和浮冰
      rect('#294764', 0, 334, 500, 166);
      for (let j = 0; j < 98; j++) rect('#e5c9c970', rand() * 500, 335 + rand() * 165, rand() * 51, 2);
      path('#fff9a348', 'M317 146L0 108V249L317 166Z');
      path(dark, 'M0 492L117 419L236 377L316 359L404 370L500 423V500H0Z');
      path(paper, 'M237 383L287 167H351L393 381L340 372Z');
      path('#d44537', 'M242 361L252 317L380 289L388 337ZM263 274L272 231L359 210L370 253Z');
      rect(dark, 267, 164, 106, 14);
      rect(dark, 279, 108, 80, 62);
      rect('#ffbc3a', 288, 114, 62, 43);
      rect(paper, 295, 114, 16, 43);
      rect(dark, 317, 112, 5, 47);
      rect(dark, 303, 328, 26, 47);
      path(dark, 'M265 108L320 62L375 108Z');
      line(dark, 4, 'M320 89V40');
      circle('#ffe8b0', 320, 37, 6);
      path(paper, 'M0 479L141 411L304 365L415 372L500 404V424L373 407L218 420Z');
    } else {
      // 热可可
      pine(73, 432, 260, dark);
      pine(441, 417, 289, dark);
      line(paper, 23, 'M300 237L340 101Q361 52 390 79Q402 91 393 113');
      c.setLineDash([12, 14]);
      line('#db473b', 24, 'M300 237L340 101Q361 52 390 79Q402 91 393 113');
      c.setLineDash([]);
      line('#df4931', 31, 'M318 268Q454 215 411 316Q396 351 335 355');
      path('#ce382b', 'M120 223Q128 389 164 394Q239 424 328 395Q362 369 364 223Z');
      path('#fa5840', 'M120 223L161 227L199 402L160 393Z');
      c.fillStyle = paper;
      c.beginPath();
      c.ellipse(242, 224, 122, 30, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#71311f';
      c.beginPath();
      c.ellipse(242, 224, 111, 23, 0, 0, TAU);
      c.fill();
      for (let j = 0; j < 9; j++) rect(paper, 161 + rand() * 120, 197 + rand() * 24, 21, 17);
      line(paper + 'bf', 8, 'M200 182C172 148 224 147 202 111M241 161C217 132 274 119 245 77');
      c.save();
      c.translate(244, 322);
      for (let j = 0; j < 6; j++) {
        c.rotate(TAU / 6);
        line(paper, 5, 'M0 0V-54M-13-42L0-30L13-42');
      }
      c.restore();
    }
    stars(90, true);
    for (let j = 0; j < 17000; j++)
      rect(rand() > 0.5 ? '#fff7e519' : '#04152712', rand() * 500, rand() * 500, 1.35, 1.35);
    return canvas.toDataURL('image/jpeg', 0.93);
  });
};
